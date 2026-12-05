/** CROCO wire contracts v1. Types only: do not add runtime code here. */
export type TrialId = 'tree1' | 'tracking' | 'tree2' | 'text' | 'loading';
export type ProtocolId = 'draw-v1' | 'mvp-v1' | 'full-v1' | 'full-gaze-v1';
export type InputMode = 'mouse' | 'touch' | 'pen' | 'keyboard' | 'mixed';
export type GazeStatus = 'disabled' | 'denied' | 'unreliable' | 'usable';
export type SessionStatus = 'running' | 'complete' | 'incomplete';
export type EventKind =
  | 'trialStart' | 'trialEnd'
  | 'pointerDown' | 'pointerMove' | 'pointerUp' | 'pointerCancel'
  | 'targetSample' | 'targetJump' | 'textEdit' | 'submit'
  | 'loadingClose' | 'loadingTimeout' | 'visibility' | 'resize' | 'gazeSample';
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
