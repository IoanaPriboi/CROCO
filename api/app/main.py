"""CROCO FastAPI application: health and stateless analysis (C1)."""
from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .features import extract_features
from .models import AnalysisResult, Features, Flags, HealthResponse, Session
from .validation import (
    MAX_BODY_BYTES,
    PayloadTooLargeError,
    SessionValidationError,
    parse_json_bytes,
    validate_session,
)

app = FastAPI(title='CROCO API', version='0.1.0')


def api_error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={'detail': {'code': code, 'message': message}})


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


async def read_session(request: Request) -> Session:
    declared = request.headers.get('content-length')
    if declared is not None and declared.isdigit() and int(declared) > MAX_BODY_BYTES:
        raise PayloadTooLargeError('payload-too-large', 'The session is larger than 5 MiB.')
    body = bytearray()
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body) > MAX_BODY_BYTES:
            raise PayloadTooLargeError('payload-too-large', 'The session is larger than 5 MiB.')
    return validate_session(parse_json_bytes(bytes(body)))


def unconfigured_message(session: Session) -> str:
    if session.status != 'complete':
        return 'The session is not complete. Available features are shown without an index.'
    if session.protocolId == 'draw-v1':
        return 'The draw-v1 protocol has one trial, so no index is calculated.'
    return 'No compatible calibration available.'


def analyze(session: Session) -> AnalysisResult:
    """Features plus null config/flags/index until calibration (C3) exists."""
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
    return analyze(await read_session(request))
