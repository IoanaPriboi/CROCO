"""Pydantic mirrors of contracts/types.ts.

Field names match the JSON wire format exactly. All models forbid extra
fields, reject NaN/Infinity and run in strict mode (no string->number or
bool->number coercion). Structural rules that depend on event kind live in
the canonical JSON Schema and are enforced by app.validation.
"""
from __future__ import annotations

from typing import Literal, Optional, Union

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
    StrictFloat,
    StrictInt,
    StrictStr,
    model_validator,
)

TrialId = Literal['tree1', 'tracking', 'tree2', 'text', 'loading']
ProtocolId = Literal['draw-v1', 'mvp-v1', 'full-v1', 'full-v2', 'full-v3', 'full-gaze-v1']
InputMode = Literal['mouse', 'touch', 'pen', 'keyboard', 'mixed']
GazeStatus = Literal['disabled', 'denied', 'unreliable', 'usable']
SessionStatus = Literal['running', 'complete', 'incomplete']
EventKind = Literal[
    'trialStart', 'trialEnd',
    'pointerDown', 'pointerMove', 'pointerUp', 'pointerCancel',
    'targetSample', 'targetJump', 'textEdit', 'submit',
    'loadingClose', 'loadingTimeout', 'visibility', 'resize', 'gazeSample', 'cursorSample', 'drawingReminder',
]
PointerType = Literal['mouse', 'touch', 'pen']
FeatureId = Literal['drawSpeedCV', 'treeSpeedChange', 'trackingError']
FEATURE_IDS: tuple[str, ...] = ('drawSpeedCV', 'treeSpeedChange', 'trackingError')

Number = Union[StrictInt, StrictFloat]
Scalar = Union[StrictBool, StrictInt, StrictFloat, StrictStr, None]

PROTOCOL_TRIALS: dict[str, list[str]] = {
    'draw-v1': ['tree1'],
    'mvp-v1': ['tree1', 'tracking', 'tree2'],
    'full-v1': ['tree1', 'tracking', 'tree2', 'text', 'loading'],
    'full-v2': ['tree1', 'tracking', 'tree2', 'text', 'loading'],
    'full-v3': ['tree1', 'tracking', 'tree2', 'text', 'loading'],
    'full-gaze-v1': ['tree1', 'tracking', 'tree2', 'text', 'loading'],
}


class Strict(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True, allow_inf_nan=False, frozen=True)


class TrialEvent(Strict):
    trialId: TrialId
    attempt: StrictInt = Field(ge=1)
    kind: EventKind
    tMs: Number = Field(ge=0)
    x: Optional[Number] = Field(default=None, ge=0, le=1)
    y: Optional[Number] = Field(default=None, ge=0, le=1)
    strokeId: Optional[StrictInt] = Field(default=None, ge=1)
    pointerType: Optional[PointerType] = None
    data: Optional[dict[str, Scalar]] = None


class Surface(Strict):
    width: Number = Field(gt=0)
    height: Number = Field(gt=0)


class Viewport(Surface):
    dpr: Number = Field(gt=0)


class Session(Strict):
    schemaVersion: Literal[1]
    id: StrictStr = Field(min_length=1)
    createdAt: StrictStr
    protocolId: ProtocolId
    challengeSeed: StrictInt = Field(ge=0, le=2147483647)
    inputMode: InputMode
    viewport: Viewport
    gazeStatus: GazeStatus
    events: list[TrialEvent] = Field(max_length=100000)
    status: SessionStatus


class FeatureValue(Strict):
    """Either value is a finite number and reason is None, or value is None and reason explains why."""
    value: Optional[Number]
    reason: Optional[StrictStr]

    @classmethod
    def ok(cls, value: float) -> 'FeatureValue':
        return cls(value=float(value), reason=None)

    @classmethod
    def missing(cls, reason: str) -> 'FeatureValue':
        return cls(value=None, reason=reason)

    @model_validator(mode='after')
    def _exactly_one(self) -> 'FeatureValue':
        if (self.value is None) == (self.reason is None):
            raise ValueError('FeatureValue needs exactly one of value or reason')
        if self.reason is not None and not self.reason:
            raise ValueError('FeatureValue reason must be nonempty')
        return self


class Features(Strict):
    drawSpeedCV: FeatureValue
    treeSpeedChange: FeatureValue
    trackingError: FeatureValue


class Flags(Strict):
    drawSpeedCV: Optional[StrictBool]
    treeSpeedChange: Optional[StrictBool]
    trackingError: Optional[StrictBool]


class AnalysisResult(Strict):
    sessionId: StrictStr = Field(min_length=1)
    features: Features
    configVersion: Optional[StrictStr]
    flags: Flags
    index: Optional[Number]
    message: StrictStr


class HealthResponse(Strict):
    status: Literal['ok']


class SaveResponse(Strict):
    id: StrictStr
    saved: Literal[True]


# Lab types (used from C2/C3 onward).
DatasetLabel = Literal['human', 'agentNormal', 'agentInformed']
DatasetSplit = Literal['reference', 'weighting', 'evaluation']
Phase = Literal['baseline', 'adapted']


class LabMetadata(Strict):
    participantGroupId: StrictStr = Field(min_length=1)
    label: DatasetLabel
    split: DatasetSplit
    auditedVisualOnly: Optional[StrictBool]


class DatasetEntry(LabMetadata):
    session: Session


class LabSession(Strict):
    session: Session
    metadata: Optional[LabMetadata]


class Bounds(Strict):
    lower: Number
    upper: Number


class RuleSet(Strict):
    protocolId: ProtocolId
    inputMode: InputMode
    surface: Surface
    referenceSessionIds: list[StrictStr]
    rules: dict[FeatureId, Bounds]


class FeatureCounts(Strict):
    humanFlagged: StrictInt
    humanValid: StrictInt
    normalFlagged: StrictInt
    normalValid: StrictInt
    informedFlagged: StrictInt
    informedValid: StrictInt


class WeightConfig(Strict):
    version: StrictStr
    phase: Phase
    rules: RuleSet
    weightingSessionIds: list[StrictStr]
    weights: dict[FeatureId, Number]
    counts: dict[FeatureId, FeatureCounts]


class RecalibrateRequest(Strict):
    phase: Phase
    referenceIds: list[StrictStr]
    weightingIds: list[StrictStr]


class EvaluateRequest(Strict):
    configVersion: StrictStr
    sessionIds: list[StrictStr]


class EvaluationResponse(Strict):
    configVersion: StrictStr
    results: list[AnalysisResult]


class ApiErrorDetail(Strict):
    code: StrictStr
    message: StrictStr


class ApiError(Strict):
    detail: ApiErrorDetail
