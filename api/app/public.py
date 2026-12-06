"""Public scoring only. No storage, Lab, fitting or session cache."""
import os
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

from .behavioral_models import BehavioralReport
from .fixed_index import FixedIndexResult, analyze_fixed
from .http_utils import ApiException, read_session
from .validation import SessionValidationError, PayloadTooLargeError

app = FastAPI(title='CROCO public scoring', docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(CORSMiddleware,
    allow_origins=os.environ.get('CROCO_ALLOWED_ORIGINS', 'https://croco-aingels.netlify.app').split(','),
    allow_methods=['GET', 'POST'], allow_headers=['Content-Type'])


def load_public_report() -> BehavioralReport:
    default = Path(__file__).resolve().parents[1] / 'config' / 'behavioral-v3.public.json'
    path = Path(os.environ.get('CROCO_V3_REPORT_PATH') or default)
    try:
        if path.stat().st_size > 5 * 1024 * 1024:
            raise ValueError('oversize')
        report = BehavioralReport.model_validate_json(path.read_bytes())
        if report.records or report.evaluation or any(c.excludedIds for p in report.phases.values() for c in p.values()):
            raise ValueError('Use the aggregate-only export for public hosting.')
        return report
    except (OSError, ValueError):
        raise ApiException(503, 'v3-config-unavailable',
            'The fixed configuration is unavailable. You can still export your session.') from None


@app.middleware('http')
async def no_cache(request: Request, call_next):
    response = await call_next(request)
    response.headers['Cache-Control'] = 'no-store'
    return response


@app.exception_handler(ApiException)
async def api_error(_: Request, exc: ApiException):
    return JSONResponse(status_code=exc.status, content={'detail': {'code': exc.code, 'message': exc.message}})


@app.exception_handler(SessionValidationError)
async def invalid_session(_: Request, exc: SessionValidationError):
    return JSONResponse(status_code=413 if isinstance(exc, PayloadTooLargeError) else 422,
        content={'detail': {'code': exc.code, 'message': str(exc)}})


@app.exception_handler(Exception)
async def unexpected(_: Request, exc: Exception):
    return JSONResponse(status_code=500, content={'detail': {
        'code': 'internal-error', 'message': 'The score could not be calculated. You can still export your session.'}})


@app.get('/api/health')
def health():
    report = load_public_report()
    return {'status': 'ok', 'configVersion': report.configVersion}


@app.post('/api/analyze-v3', response_model=FixedIndexResult)
async def score(request: Request):
    report = load_public_report()
    session = await read_session(request, cache=False)
    return await run_in_threadpool(analyze_fixed, session, report)
