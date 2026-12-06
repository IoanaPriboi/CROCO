/** CROCO wire contracts v1. Types only: do not add runtime code here. */
export type TrialId = 'tree1' | 'tracking' | 'tree2' | 'text' | 'loading';
export type ProtocolId = 'draw-v1' | 'mvp-v1' | 'full-v1' | 'full-v2' | 'full-v3' | 'full-gaze-v1';
export type InputMode = 'mouse' | 'touch' | 'pen' | 'keyboard' | 'mixed';
export type GazeStatus = 'disabled' | 'denied' | 'unreliable' | 'usable';
export type SessionStatus = 'running' | 'complete' | 'incomplete';
export type EventKind =
  | 'trialStart' | 'trialEnd'
  | 'pointerDown' | 'pointerMove' | 'pointerUp' | 'pointerCancel'
  | 'targetSample' | 'targetJump' | 'textEdit' | 'submit'
  | 'loadingClose' | 'loadingTimeout' | 'visibility' | 'resize' | 'gazeSample' | 'cursorSample' | 'drawingReminder';
export type Scalar = number | string | boolean | null;
export type TrialEvent = {
  trialId: TrialId;
  attempt: number;
  kind: EventKind;
  tMs: number;
  x?: number;
  y?: number;
  strokeId?: number;
  pointerType?: 'mouse' | 'touch' | 'pen';
  data?: Record<string, Scalar>;
};
export type Surface = { width: number; height: number };
export type Session = {
  schemaVersion: 1;
  id: string;
  createdAt: string;
  protocolId: ProtocolId;
  challengeSeed: number;
  inputMode: InputMode;
  viewport: Surface & { dpr: number };
  gazeStatus: GazeStatus;
  events: TrialEvent[];
  status: SessionStatus;
};

export type RecordEvent = (event: Omit<TrialEvent, 'tMs'>) => void;
export type TrialOutcome = { valid: boolean; reason: string | null };
export type TrialProps = {
  trialId: TrialId;
  attempt: number;
  challengeSeed: number;
  record: RecordEvent;
  onComplete: (outcome: TrialOutcome) => void;
};
export type DrawingCanvasProps = Omit<TrialProps, 'trialId'> & {
  trialId: 'tree1' | 'tree2';
};
export type TrackingTrialProps = Omit<TrialProps, 'trialId'> & {
  trialId: 'tracking';
  targetMode?: 'legacy-v1' | 'random-v1';
};
export type Recorder = {
  record: RecordEvent;
  nowMs: () => number;
  snapshot: (status: SessionStatus) => Session;
};

export type FeatureId = 'drawSpeedCV' | 'treeSpeedChange' | 'trackingError';
export type FeatureValue =
  | { value: number; reason: null }
  | { value: null; reason: string };
export type AnalysisResult = {
  sessionId: string;
  features: Record<FeatureId, FeatureValue>;
  configVersion: string | null;
  flags: Record<FeatureId, boolean | null>;
  index: number | null;
  message: string;
};
export type HealthResponse = { status: 'ok' };

/** Unified exploratory v3 report. Does not replace or activate a v1 WeightConfig. */
export type BehavioralFactorId = 'shapeDistance' | 'medianPauseMs' | 'medianTurnAngleRad' | 'medianStraightness' | 'directionEntropy' | 'drawSpeedCV' | 'treeSpeedChange' | 'initialDelayMs' | 'trackingError' | 'jumpReacquireMs' | 'textKeyIntervalMs';
export type BehavioralFamilyId = 'rhythm' | 'construction' | 'repetition' | 'tracking' | 'text';
export type BehavioralPhase = 'baseline' | 'adapted';
export type BehavioralRequest = { sessionIds: string[]; poolSurfaces: boolean };
export type BehavioralFactorRule = {
  family: BehavioralFamilyId; label: string; unit: string; lower: number | null; upper: number | null;
  referencePeople: number; referenceSessions: number; retained: boolean; reason: string | null; redundantWith: BehavioralFactorId | null;
};
export type BehavioralRecord = {
  sessionId: string; group: string; label: 'human' | 'agentNormal' | 'agentInformed'; split: 'reference' | 'weighting' | 'evaluation';
  protocolId: ProtocolId; inputMode: InputMode; surface: string | null;
  features: Record<BehavioralFactorId, FeatureValue>; exclusionReason: string | null;
};
export type BehavioralFactorCalibration = {
  weight: number | null; reason: string | null; humanMean: number | null; normalMean: number | null; informedMean: number | null;
  humanPeople: number; humanSessions: number; normalRuns: number; informedRuns: number; excludedIds: string[];
};
export type BehavioralContribution = {
  score: number | null; weight: number | null; contribution: number | null;
  lowerBound: number | null; upperBound: number | null; missing: BehavioralFactorId[];
};
export type BehavioralScore = {
  index: number | null; lowerBound: number | null; upperBound: number | null; coverage: number | null; message: string;
  flags: Record<BehavioralFactorId, boolean | null>; contributions: Record<BehavioralFactorId, BehavioralContribution>;
};
export type BehavioralReport = {
  analysisVersion: 'behavioral-index-v3'; exploratory: true; configVersion: string; poolSurfaces: boolean;
  protocolId: ProtocolId | null; inputMode: InputMode | null; surfaces: string[]; notes: string[];
  factors: Record<BehavioralFactorId, BehavioralFactorRule>;
  correlations: { left: BehavioralFactorId; right: BehavioralFactorId; rho: number | null; people: number }[];
  phases: Record<BehavioralPhase, Record<BehavioralFactorId, BehavioralFactorCalibration>>;
  records: BehavioralRecord[];
  evaluation: { sessionId: string; results: Record<BehavioralPhase, BehavioralScore> }[];
};

/** Fixed adapted v3 configuration; no fitting or saving on this endpoint. */
export type FixedIndexResult = {
  analysisVersion: 'behavioral-index-v3'; sessionId: string; configVersion: string;
  phase: 'adapted'; pooledSurfaces: boolean; maximumIndex: number; score: BehavioralScore;
};

/** Descriptive drawing metrics. Not calibrated FeatureId entries. */
export type DrawingMetricId =
  | 'strokeCount' | 'taskDurationMs' | 'initialDelayMs' | 'contactDurationMs'
  | 'betweenStrokePauseMs' | 'medianPauseMs' | 'pauseIqrMs' | 'pathLength'
  | 'medianStrokeDurationMs' | 'strokeDurationIqrMs' | 'medianStrokeLength'
  | 'strokeLengthIqr' | 'medianStraightness' | 'bboxWidth' | 'bboxHeight'
  | 'speedMean' | 'speedMedian' | 'speedVariance' | 'speedStdDev' | 'speedCV'
  | 'speedMAD' | 'speedIQR' | 'medianTurnAngleRad' | 'turnAngleIqrRad' | 'directionEntropy';
export type DrawingComparisonId =
  | 'startPointDistance' | 'endPointDistance' | 'strokeCountDifference'
  | 'pathLengthRelativeChange' | 'contactTimeRelativeChange' | 'pauseMedianDifferenceMs'
  | 'shapeDistance' | 'orderedPathDistance';
export type DrawingMeasure = FeatureValue & { sampleCount: number };
export type DrawingPoint = { x: number; y: number };
export type StrokeSummary = {
  strokeId: number; startMs: number; endMs: number | null; durationMs: number | null;
  startPoint: DrawingPoint; endPoint: DrawingPoint; pointCount: number;
  observedLength: number; gapCount: number;
  endedBy: 'pointerUp' | 'pointerCancel' | 'unfinished';
};
export type DrawingTreeReport = {
  trialId: 'tree1' | 'tree2'; attempt: number | null; available: boolean; reason: string | null;
  surface: Surface | null; startPoint: DrawingPoint | null; endPoint: DrawingPoint | null;
  metrics: Record<DrawingMetricId, DrawingMeasure>; strokes: StrokeSummary[];
  quality: {
    pointCount: number; duplicateTimestamps: number; gapCount: number; gapDurationMs: number;
    cancelledStrokes: number; unclosedStrokes: number; speedSamples: number; directionSamples: number;
  };
  warnings: string[];
};
export type DrawingAnalysis = {
  analysisVersion: 'drawing-details-v1'; descriptiveOnly: true;
  sessionId: string; protocolId: ProtocolId; sessionStatus: SessionStatus;
  trees: Record<'tree1' | 'tree2', DrawingTreeReport>;
  comparison: Record<DrawingComparisonId, DrawingMeasure>;
};
export type SaveResponse = { id: string; saved: true };

export type DatasetLabel = 'human' | 'agentNormal' | 'agentInformed';
export type DatasetSplit = 'reference' | 'weighting' | 'evaluation';
export type LabMetadata = {
  participantGroupId: string;
  label: DatasetLabel;
  split: DatasetSplit;
  auditedVisualOnly: boolean | null;
};
export type DatasetEntry = LabMetadata & { session: Session };
export type LabSession = { session: Session; metadata: LabMetadata | null };
export type RuleSet = {
  protocolId: ProtocolId;
  inputMode: InputMode;
  surface: Surface;
  referenceSessionIds: string[];
  rules: Record<FeatureId, { lower: number; upper: number }>;
};
export type FeatureCounts = {
  humanFlagged: number; humanValid: number;
  normalFlagged: number; normalValid: number;
  informedFlagged: number; informedValid: number;
};
export type WeightConfig = {
  version: string;
  phase: 'baseline' | 'adapted';
  rules: RuleSet;
  weightingSessionIds: string[];
  weights: Record<FeatureId, number>;
  counts: Record<FeatureId, FeatureCounts>;
};
export type RecalibrateRequest = {
  phase: 'baseline' | 'adapted';
  referenceIds: string[];
  weightingIds: string[];
};
export type EvaluateRequest = { configVersion: string; sessionIds: string[] };
export type EvaluationResponse = { configVersion: string; results: AnalysisResult[] };
/** Custom API errors; FastAPI's standard validation errors may use detail[]. */
export type ApiError = { detail: { code: string; message: string } };

/** Optional extension; all x/y here are viewport-normalized. */
export type GazeSample = { x: number | null; y: number | null };
export type GazeCalibrationResult = {
  status: GazeStatus;
  medianError: number | null;
  validFraction: number;
};
