"""Read a frozen private v3 report and score one session. Never fit or persist."""
import math
import os
from pathlib import Path
from types import SimpleNamespace
from typing import Literal
from pydantic import Field, StrictBool, StrictStr

from .behavioral import score_record
from .behavioral_features import extract_behavioral
from .behavioral_models import BehavioralReport, BehavioralScore
from .calibration import session_surfaces
from .http_utils import ApiException
from .models import Strict, Number, Session


class FixedIndexResult(Strict):
    analysisVersion: Literal['behavioral-index-v3'] = 'behavioral-index-v3'
    sessionId: StrictStr
    configVersion: StrictStr
    phase: Literal['adapted'] = 'adapted'
    pooledSurfaces: StrictBool
    maximumIndex: Number = Field(ge=0, le=1)
    score: BehavioralScore


def load_fixed_report() -> BehavioralReport:
    default = Path(__file__).resolve().parents[1] / 'data' / 'behavioral-v3.json'
    path = Path(os.environ.get('CROCO_V3_REPORT_PATH') or default)
    try:
        if path.stat().st_size > 5 * 1024 * 1024: raise ValueError('oversize')
        return BehavioralReport.model_validate_json(path.read_bytes())
    except (OSError, ValueError):
        raise ApiException(503, 'v3-config-unavailable',
            'The fixed v3 configuration is unavailable. You can still export your session.') from None


def analyze_fixed(session: Session, report: BehavioralReport | None = None) -> FixedIndexResult:
    report = load_fixed_report() if report is None else report
    if (session.protocolId, session.inputMode) != (report.protocolId, report.inputMode):
        raise ApiException(422, 'v3-incompatible-cohort',
            'This fixed configuration requires the same protocol and input type as its reference sessions.')
    surfaces = set(session_surfaces(session))
    reason = 'incomplete-session' if session.status != 'complete' else None
    if len(surfaces) != 1:
        reason = reason or 'within-session-surface-mismatch'
    elif not report.poolSurfaces:
        surface = ', '.join(f'{w:.17g}x{h:.17g}' for w, h in sorted(surfaces))
        if surface not in report.surfaces: reason = reason or 'incompatible-surface'
    # A new observation has no known human/agent label and no training split.
    observation = SimpleNamespace(features=extract_behavioral(session), exclusionReason=reason)
    result = score_record(observation, report, 'adapted')
    return FixedIndexResult(sessionId=session.id, configVersion=report.configVersion,
        pooledSurfaces=report.poolSurfaces,
        maximumIndex=min(1.0, math.fsum(c.weight or 0 for c in report.phases['adapted'].values())),
        score=result)
