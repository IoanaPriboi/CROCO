"""CROCO FastAPI application: health, analysis (C1), saving and lab metadata (C2), calibration (C3)."""
from __future__ import annotations

import sqlite3

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from . import lab_routes, session_routes
from .calibration import assess, cohort_of
from .features import extract_features
from .drawing_analysis import describe_drawing
from .drawing_models import DrawingAnalysis
from .fixed_index import FixedIndexResult, analyze_fixed
from starlette.concurrency import run_in_threadpool
from .http_utils import ApiException, read_session
from .models import AnalysisResult, Features, Flags, HealthResponse, Session, WeightConfig
from .storage import get_storage
from .validation import PayloadTooLargeError, SessionValidationError

app = FastAPI(title='CROCO API', version='0.1.0')


def api_error(status: int, code: str, message: str, headers: dict[str, str] | None = None) -> JSONResponse:
    return JSONResponse(status_code=status, content={'detail': {'code': code, 'message': message}}, headers=headers)


@app.exception_handler(ApiException)
async def _api_exception(_: Request, exc: ApiException) -> JSONResponse:
    return api_error(exc.status, exc.code, exc.message, exc.headers)


@app.exception_handler(PayloadTooLargeError)
async def _too_large(_: Request, exc: PayloadTooLargeError) -> JSONResponse:
    return api_error(413, exc.code, exc.message)


@app.exception_handler(SessionValidationError)
async def _invalid_session(_: Request, exc: SessionValidationError) -> JSONResponse:
    return api_error(422, exc.code, exc.message)


@app.exception_handler(RequestValidationError)
async def _invalid_request(_: Request, exc: RequestValidationError) -> JSONResponse:
    return api_error(422, 'invalid-request', 'The request is not valid.')


@app.exception_handler(Exception)
async def _unexpected(_: Request, exc: Exception) -> JSONResponse:
    return api_error(500, 'internal-error', 'The server could not process this request.')


def unconfigured_message(session: Session) -> str:
    if session.status != 'complete':
        return 'The session is not complete. Available features are shown without an index.'
    if session.protocolId == 'draw-v1':
        return 'The draw-v1 protocol has one trial, so no index is calculated.'
    return 'No compatible calibration available.'


def analyze(session: Session, config: WeightConfig | None = None) -> AnalysisResult:
    """Assess with a compatible configuration, else features with null config, flags and index."""
    if config is not None:
        return assess(session, config)
    return AnalysisResult(
        sessionId=session.id,
        features=Features(**extract_features(session)),
        configVersion=None,
        flags=Flags(drawSpeedCV=None, treeSpeedChange=None, trackingError=None),
        index=None,
        message=unconfigured_message(session),
    )


@app.get('/api/health', response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status='ok')


@app.post('/api/analyze', response_model=AnalysisResult)
async def analyze_route(request: Request) -> AnalysisResult:
    """Body: Session JSON. Nothing is stored. No human/agent label is accepted."""
    session = await read_session(request)
    cohort = cohort_of(session)
    if cohort is None:
        return analyze(session)
    try:
        config = get_storage().active_config(cohort.protocolId, cohort.inputMode, cohort.width, cohort.height)
    except sqlite3.Error:
        result = analyze(session)
        return result.model_copy(update={'message': 'Calibration storage is unavailable. Features are shown without an index.'})
    return analyze(session, config)


@app.post('/api/drawing-analysis', response_model=DrawingAnalysis)
async def drawing_analysis_route(request: Request) -> DrawingAnalysis:
    """Read-only descriptive measures. No configuration or persistence side effects."""
    return describe_drawing(await read_session(request))


@app.post('/api/analyze-v3', response_model=FixedIndexResult)
async def fixed_index_route(request: Request) -> FixedIndexResult:
    return await run_in_threadpool(analyze_fixed, await read_session(request))


app.include_router(session_routes.router)
app.include_router(lab_routes.router)
