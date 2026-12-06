"""Wire models for the separate exploratory behavioral-index-v3 report."""
from typing import Annotated, Literal
from pydantic import Field, StrictBool, StrictInt, StrictStr
from .models import Strict, Number, FeatureValue, ProtocolId, InputMode

FactorId = Literal['shapeDistance', 'medianPauseMs', 'medianTurnAngleRad', 'medianStraightness', 'directionEntropy', 'drawSpeedCV', 'treeSpeedChange', 'initialDelayMs', 'trackingError', 'jumpReacquireMs', 'textKeyIntervalMs']
FamilyId = Literal['rhythm', 'construction', 'repetition', 'tracking', 'text']
Phase = Literal['baseline', 'adapted']
Fraction = Annotated[Number, Field(ge=0, le=1)]
Count = Annotated[StrictInt, Field(ge=0)]


class BehavioralRequest(Strict):
    sessionIds: list[StrictStr] = Field(min_length=1, max_length=200)
    poolSurfaces: StrictBool = False


class BehavioralRecord(Strict):
    sessionId: StrictStr
    group: StrictStr
    label: Literal['human', 'agentNormal', 'agentInformed']
    split: Literal['reference', 'weighting', 'evaluation']
    protocolId: ProtocolId
    inputMode: InputMode
    surface: StrictStr | None
    features: dict[FactorId, FeatureValue] = Field(min_length=11, max_length=11)
    exclusionReason: StrictStr | None


class FactorRule(Strict):
    family: FamilyId
    label: StrictStr
    unit: StrictStr
    lower: Number | None
    upper: Number | None
    referencePeople: Count
    referenceSessions: Count
    retained: StrictBool
    reason: StrictStr | None
    redundantWith: FactorId | None


class FactorCorrelation(Strict):
    left: FactorId
    right: FactorId
    rho: Number | None = Field(ge=-1, le=1)
    people: Count


class FactorCalibration(Strict):
    weight: Number | None = Field(ge=0, le=1/11)
    reason: StrictStr | None
    humanMean: Fraction | None
    normalMean: Fraction | None
    informedMean: Fraction | None
    humanPeople: Count
    humanSessions: Count
    normalRuns: Count
    informedRuns: Count
    excludedIds: list[StrictStr]


class FactorContribution(Strict):
    score: Fraction | None
    weight: Number | None = Field(ge=0, le=1/11)
    contribution: Number | None = Field(ge=0, le=1/11)
    lowerBound: Number | None = Field(ge=0, le=1/11)
    upperBound: Number | None = Field(ge=0, le=1/11)
    missing: list[FactorId]


class BehavioralScore(Strict):
    index: Fraction | None
    lowerBound: Fraction | None
    upperBound: Fraction | None
    coverage: Fraction | None
    message: StrictStr
    flags: dict[FactorId, StrictBool | None] = Field(min_length=11, max_length=11)
    contributions: dict[FactorId, FactorContribution] = Field(min_length=11, max_length=11)


class BehavioralEvaluation(Strict):
    sessionId: StrictStr
    results: dict[Phase, BehavioralScore] = Field(min_length=2, max_length=2)


class BehavioralReport(Strict):
    analysisVersion: Literal['behavioral-index-v3'] = 'behavioral-index-v3'
    exploratory: Literal[True] = True
    configVersion: StrictStr
    poolSurfaces: StrictBool
    protocolId: ProtocolId | None
    inputMode: InputMode | None
    surfaces: list[StrictStr]
    notes: list[StrictStr]
    factors: dict[FactorId, FactorRule] = Field(min_length=11, max_length=11)
    correlations: list[FactorCorrelation]
    phases: dict[Phase, Annotated[dict[FactorId, FactorCalibration], Field(min_length=11, max_length=11)]] = Field(min_length=2, max_length=2)
    records: list[BehavioralRecord]
    evaluation: list[BehavioralEvaluation]
