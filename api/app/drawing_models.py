"""Strict wire models for the separately versioned descriptive drawing report."""
from typing import Literal
from pydantic import Field, StrictBool, StrictInt, StrictStr, model_validator
from .models import Strict, Number, FeatureValue, Surface, SessionStatus, ProtocolId

DrawingMetricId = Literal[
    'strokeCount', 'taskDurationMs', 'initialDelayMs', 'contactDurationMs',
    'betweenStrokePauseMs', 'medianPauseMs', 'pauseIqrMs', 'pathLength',
    'medianStrokeDurationMs', 'strokeDurationIqrMs', 'medianStrokeLength',
    'strokeLengthIqr', 'medianStraightness', 'bboxWidth', 'bboxHeight',
    'speedMean', 'speedMedian', 'speedVariance', 'speedStdDev', 'speedCV',
    'speedMAD', 'speedIQR', 'medianTurnAngleRad', 'turnAngleIqrRad', 'directionEntropy',
]
ComparisonMetricId = Literal[
    'startPointDistance', 'endPointDistance', 'strokeCountDifference',
    'pathLengthRelativeChange', 'contactTimeRelativeChange', 'pauseMedianDifferenceMs',
    'shapeDistance', 'orderedPathDistance',
]
DRAWING_METRICS = DrawingMetricId.__args__
COMPARISON_METRICS = ComparisonMetricId.__args__


class DrawingMeasure(FeatureValue):
    sampleCount: StrictInt = Field(ge=0)


class DrawingPoint(Strict):
    x: Number = Field(ge=0, le=1)
    y: Number = Field(ge=0, le=1)


class StrokeSummary(Strict):
    strokeId: StrictInt = Field(ge=1)
    startMs: Number = Field(ge=0)
    endMs: Number | None
    durationMs: Number | None
    startPoint: DrawingPoint
    endPoint: DrawingPoint
    pointCount: StrictInt = Field(ge=1)
    observedLength: Number = Field(ge=0)
    gapCount: StrictInt = Field(ge=0)
    endedBy: Literal['pointerUp', 'pointerCancel', 'unfinished']


class DrawingQuality(Strict):
    pointCount: StrictInt = Field(ge=0)
    duplicateTimestamps: StrictInt = Field(ge=0)
    gapCount: StrictInt = Field(ge=0)
    gapDurationMs: Number = Field(ge=0)
    cancelledStrokes: StrictInt = Field(ge=0)
    unclosedStrokes: StrictInt = Field(ge=0)
    speedSamples: StrictInt = Field(ge=0)
    directionSamples: StrictInt = Field(ge=0)


class DrawingTreeReport(Strict):
    trialId: Literal['tree1', 'tree2']
    attempt: StrictInt | None
    available: StrictBool
    reason: StrictStr | None
    surface: Surface | None
    startPoint: DrawingPoint | None
    endPoint: DrawingPoint | None
    metrics: dict[DrawingMetricId, DrawingMeasure]
    strokes: list[StrokeSummary]
    quality: DrawingQuality
    warnings: list[StrictStr]

    @model_validator(mode='after')
    def complete_metrics(self):
        if set(self.metrics) != set(DRAWING_METRICS):
            raise ValueError('All drawing metrics are required')
        if self.available == (self.reason is not None):
            raise ValueError('Available trees have no failure reason')
        return self


class DrawingAnalysis(Strict):
    analysisVersion: Literal['drawing-details-v1'] = 'drawing-details-v1'
    descriptiveOnly: Literal[True] = True
    sessionId: StrictStr
    protocolId: ProtocolId
    sessionStatus: SessionStatus
    trees: dict[Literal['tree1', 'tree2'], DrawingTreeReport]
    comparison: dict[ComparisonMetricId, DrawingMeasure]

    @model_validator(mode='after')
    def complete_sections(self):
        if set(self.trees) != {'tree1', 'tree2'} or set(self.comparison) != set(COMPARISON_METRICS):
            raise ValueError('All report sections are required')
        return self
