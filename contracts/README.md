# CROCO shared contract v1

This folder is the integration authority for A, B and C. **It already exists: do not independently recreate it.** `types.ts` is the canonical TypeScript declaration; the JSON schemas validate wire payloads. Runtime code belongs to its owner, not here. Changes require coordination through A and compatible updates to types, schemas, fixtures and documentation.

Read in order: this document -> `types.ts` -> `features.md` for C -> `examples/README.md`. The role START files explain the implementation steps. All interface names and UI strings are English.

## Files and imports

- `types.ts`: Session, events, component props, analysis and lab API types.
- `session-v1.schema.json`: JSON Schema 2020-12 for Session (including event shapes).
- `analysis-v1.schema.json`: JSON Schema 2020-12 for AnalysisResult.
- `drawing-analysis-v1.schema.json` and `drawing-analysis.md`: descriptive drawing report and exact mathematical definitions, separate from calibrated features.
- `behavioral-index-v3.schema.json` and `behavioral-index-v3.md`: current unified eleven-candidate, per-factor report; one Python engine serves Lab and both CLI entry points.
- `fixed-index-v3.schema.json`: participant result from POST /api/analyze-v3 using a private frozen report, adapted phase, without fitting or saving. Setup: docs/echipa/DEMO-SCOR-V3.md.
- Archived `behavioral-index-v2.schema.json` and `behavioral-index-v2.md`: separate exploratory grouped index using drawing shape, ordered paths, pauses, construction and tracking. It reuses existing recordings and does not activate a legacy WeightConfig.
- `cursor-capture.md`: viewport sampling, held/unknown positions, timestamps and compatibility rules.
- `text-display.md`: text presentation versions and raw display observations, without inferred human/AI labels.
- `data-inventory.md`: why each field is collected, intentional overlap, correlated summaries and collection limits.
- `drawing-guide.md`: full-v2, a nonblocking 30-second guide and the single recorded reminder per tree attempt.
- `random-tracking.md`: full-v3, bounded per-attempt variable target paths; retains the drawing guide.
- `examples/`: synthetic development inputs and expected outputs, never experimental evidence.
- `check_contracts.py`: fixture/schema consistency checks. Setup/run instructions in the examples README.

A creates `web/src/contracts.ts` with **only** `export type * from '../../contracts/types';`. B imports types from `../contracts`; A uses the appropriate relative path. A configures the frontend typecheck to include the root contracts folder. C mirrors the wire fields in Pydantic with strict scalar handling, finite numbers and `extra='forbid'`; it checks the exact same fixtures. Do not copy a second TypeScript Session declaration into web.

## Protocol and lifecycle

| protocolId | Required trials, in order |
|---|---|
| `draw-v1` | tree1 (early mentor demo) |
| `mvp-v1` | tree1, tracking, tree2 |
| `full-v1` | tree1, tracking, tree2, text, loading |
| `full-v2` | same sequence, with the optional 30-second drawing guide and legacy target path |
| `full-v3` | same guided sequence with randomized tracking; current live default |
| `full-gaze-v1` | same as full-v1, with optional camera setup before the trials |

`schemaVersion` describes payload shape; `protocolId` describes the experiment. Changed instructions, geometry or target trajectory require a new protocol, not silently replacing an existing experiment. Do not pool protocols for fitting/evaluation.

- Session id: `crypto.randomUUID()` for live sessions. Fixture ids start with `synthetic-`.
- `createdAt`: UTC ISO 8601. `challengeSeed`: integer 0..2147483647, generated once and retained.
- `tMs`: finite nonnegative milliseconds from one session clock (`performance.now()` minus the recorder's start), nondecreasing in array order. Never use wall-clock time for intervals. Simultaneous events may share a timestamp; array order breaks ties.
- `attempt`: starts at 1 independently for each trial, increments only on retry. One active trial attempt at a time; each has exactly one trialStart and at most one trialEnd, with no later events for that attempt.
- B starts drawing/tracking on their own Start buttons (not on React mount). B records trialEnd before invoking onComplete, exactly once. A owns text/loading lifecycle. React StrictMode must not duplicate attempts.
- `complete`: all trials required by protocol ended validly. `running`: current session may have an open attempt. `incomplete`: stopped/abandoned session, no claim of completion. A can export incomplete sessions.
- A's Stop action closes any open attempt with trialEnd `{valid:false,reason:'session-stopped'}`, unmounts the trial and takes the incomplete snapshot. Component cleanup cancels timers/listeners and must not emit a second trialEnd.
- Retry creates a fresh component keyed by trialId/attempt; old events remain. Only the **last attempt of a trial** is eligible for analysis, and only if it ended validly. Do not fall back to an earlier valid attempt after an invalid final attempt.
- Import enforces both schemas and lifecycle rules. Invalid data produces an English error, never a partial cast to Session. Complete does not imply enough samples for numerical analysis.

## Geometry, input and events

The probe surface has a maximum 840×504 CSS-pixel desktop frame and a 5:3 aspect ratio. It shrinks to fit the screen; the desktop layout may also reduce it to keep controls visible on shorter screens. Record the actual drawable bounding-box dimensions at trialStart (excluding the frame border); do not use canvas backing-store dimensions. DPR only affects rendering. Both trees and tracking use the same surface dimensions within a session. A controls the surrounding layout; B controls the actual probe surface.

Pre-release layout revision requested and approved by Ioana: A1 increases the original 600×360 frame to the maximum above. Automated runs made in this checkout are private engineering QA, not participant study data. Existing 600×360 synthetic fixtures remain valid development inputs; they do not establish the live surface size. Compare only sessions with matching actual dimensions, as specified in features.md; do not pool earlier exports with the resized surface. A2 applies the approved maximum consistently to both trees and tracking: an external outline avoids the drawing canvas interior and tracking frame having different measured sizes. The first trialStart fixes the session's surface width. If the window becomes too narrow, restore it before starting or retrying another attempt; Stop remains available. This implements the shared geometry requirement without changing B's component interfaces or the wire schema.

`x/y` are finite numbers in [0,1] relative to the probe bounding box; gaze and loading pointer events use viewport-normalized coordinates instead. Loading records `data.coordinateSpace='viewport'` and the current `data.viewportWidth/viewportHeight` on every pointer event. No raw clientX/clientY in exports. Pointer positions outside a captured drawing are clamped at the edge. For comparison/calibration, match protocol, inputMode and actual surface dimensions; mixed input is not eligible for a full index. InputMode is derived from actual pointer events; switch to mixed if more than one pointer type occurs. No pointer data -> keyboard. UI selection is not ground truth.

| kind | Required fields/data and meaning |
|---|---|
| trialStart | data.width, data.height > 0, actual surface in CSS pixels. Text/loading use their panel dimensions. |
| trialEnd | data.valid boolean; data.reason null when valid, nonempty string otherwise. |
| pointerDown / pointerMove / pointerUp | x, y, pointerType. Tree events also require strokeId (integer ≥1). Tracking mouse hover has no strokeId and needs no button press. Loading uses viewport coordinates and the metadata below; no strokeId. |
| pointerCancel | pointerType; tree cancellation includes strokeId. data.reason e.g. `pointer-cancelled` or `pointer-left`. Ends the stroke / clears the tracking pointer, not evidence of bot behavior. |
| targetSample | tracking only; x/y for the position **actually rendered**, data.elapsedMs since tracking Start. Emit once per rendered animation frame, not hypothetical intermediate frames. |
| targetJump | tracking only; x/y of first rendered target after crossing 7000 or 14000 ms; data.elapsedMs and data.jumpIndex (1 or 2). |
| textEdit | text only; data.inputType, data.length, data.isDeletion. Never store typed characters. |
| submit | text only; data.length ≥1. Wrong text is still a valid submission. |
| loadingClose / loadingTimeout | loading only; data.elapsedMs. Exactly one of these before trialEnd. |
| visibility | data.hidden boolean, only while a trial is active. |
| resize | data.width, data.height of current surface. |
| gazeSample | data.coordinateSpace='viewport', data.valid boolean; valid sample has x/y, invalid prediction omits both and has data.valid=false. |

`data` contains scalar values only; extra event data is allowed, but do not use it to bypass the schema with raw text/video/secrets. Reject unknown top-level fields, unknown event kinds, unpaired x/y, nonfinite/out-of-range coordinates and events referencing trials outside the protocol. Limit import/API body to 5 MiB and 100000 events; larger input gets an explanatory error (API 413).

Drawing uses Pointer Events and pointer capture; only one active pointer. Each stroke has a new strokeId within its attempt. pointercancel ends that stroke without joining the next one. Done requires at least one nonzero-length segment. No Clear/Undo in v1. Resize or hidden tab while drawing/tracking ends the attempt invalidly; A shows Retry, never auto-advances. Tracking pointerleave clears the last pointer until another pointer event inside the surface. Touch/pen contributes only while in contact.

Text/loading log visibility/resize for context without inferring impatience. Text is six static characters derived from `challengeSeed` (see [text-display.md](text-display.md)), character fonts of 6-8px, fixed character transforms and two crossing curves, no flicker; Submit accepts any nonempty trimmed attempt. Text starts now carry `data.presentation='static-distorted-v5-6to8px-seeded'`. Earlier versions: `static-distorted-v4-5px-seeded` (seeded code, 5px), `static-distorted-v3-20px` (fixed `CROCO8`, 20px), `static-distorted-v2` (fixed `CROCO8`, 32px); older recordings have no presentation marker. Do not pool these as the same text stimulus when comparing reactions. This text-only version does not change the three scored geometric probes. Text viewport observations are documented in [text-display.md](text-display.md). Loading has a circle, immediately visible X, and one finish guard shared by click/timeout. Timeout is 12000ms wall time, not paused on hidden tabs; on resume, close if elapsed >=12000. Browser throttling can delay rendering while hidden, so record actual elapsed time honestly. Reduced-motion disables decorative spinner rotation.

Loading pointer extension requested by Ioana: capture pointerDown, pointerUp and pointerCancel throughout the app document while loading is active; sample pointerMove at most once every 34ms. The browser chrome, other tabs and other applications are outside the capture area. No pointer capture or preventDefault: touch scrolling remains native and may emit pointerCancel. Keyboard activation of X produces loadingClose without inventing a pointer press. A pointerDown is a press, not proof that a click action completed.

New loading trialStart carries `data.pointerCapture='viewport-v1'` and `data.moveSampleMinMs=34`. Its width/height remain the loading panel dimensions. Every loading pointer event requires `data.coordinateSpace='viewport'`, positive `data.viewportWidth/viewportHeight`, and `data.region` in `panel`, `page`, `close`, `stop`. Additional scalar data records button, buttons and pointerId, never DOM text or element identifiers. Coordinates are normalized and clamped to [0,1]. Capture stops at completion/unmount and ignores hidden-document input. Missing pointer events in an older export mean unmeasured, not inactivity. Text/loading remain observational with zero score weight; this extension adds no classifier or backend feature.

Integration: this is a backward-compatible expansion of the shared v1 schema, not a new event kind or Python model. B/C must pull the updated contracts together with the UI; an older schema rejects loading pointer events. Restart the backend after updating contracts because its validator is cached. Existing exports remain valid and are not rewritten.

## Exact A ↔ B exports

| File owned by B | Export |
|---|---|
| `web/src/capture/recorder.ts` | `createRecorder(meta: Omit<Session,'events'|'status'>, clock?: () => number): Recorder` |
| `web/src/capture/io.ts` | `serializeSession(session: Session): string`; `exportSession(session: Session): void`; `parseSession(json: string): Session` |
| `web/src/capture/validation.ts` | `validateSession(value: unknown): Session` (throws Error on invalid input) |
| `web/src/probes/DrawingCanvas.tsx` | named export `DrawingCanvas(props: DrawingCanvasProps)` returning a React element |
| `web/src/probes/TrackingTrial.tsx` | named export `TrackingTrial(props: TrackingTrialProps)` returning a React element |
| `web/src/probes/target.ts` | `targetAt(activeMs: number, seed: number): {x:number;y:number}` |

Default clock is performance.now. Recorder owns timestamps and defensive copies; caller cannot mutate history through a snapshot or a previously recorded data object. nowMs never decreases (clamp against the last returned time). Snapshot does not stop recording and does not invent events. Initial meta.inputMode is keyboard; snapshots derive it from actual recorded pointer types. `serializeSession` is a pure JSON serializer with validation; `exportSession` downloads `croco-<id>.json` and revokes its object URL. Both use the same payload. Export supports incomplete sessions.

DrawingCanvas contains surface + `Start drawing` + `Done` controls. TrackingTrial contains surface + `Start tracking`; it completes at elapsed 20000ms. Neither contains global navigation, app title or results. A owns the shared instruction text (`Draw a tree.` for both trees; `Keep your pointer on the moving dot.`), progress, Stop, Retry and transitions. Probe component props come from types.ts; do not add required props without coordination.

Legacy target algorithm v1 (through full-v2): clamp activeMs to [0,20000]; phase=0 before 7000, 1 before 14000, otherwise 2. Phase centers: (0.25,0.35), (0.70,0.65), (0.35,0.70). Let u=(activeMs−phase×7000)/1000 and direction=+1 for even seed, −1 for odd seed. x=centerX+direction×0.08×sin(2πu/6); y=centerY+0.06×sin(2πu/4). Target diameter=20 CSS pixels. Render via requestAnimationFrame; seed determines only direction. Never feed unrendered theoretical target points into analysis.

full-v3 uses [random-waypoints-v1](random-tracking.md). TrackingTrialProps adds
optional targetMode ('legacy-v1' by default, 'random-v1' for full-v3). The target
generator and jump schedule vary by seed and attempt. Canonical full-v3 markers
are required on tracking starts, and the drawing guide applies as in full-v2.
The recorded target samples remain the numerical source of truth.

## Exact A ↔ C API

Frontend uses relative `/api` URLs. A configures Vite dev proxy `/api` -> `http://127.0.0.1:8000`; dev port 5173 with strictPort=true. Local demo uses this proxy. Production routing is a later deployment concern, not a second API design.

| Method/path | Request | Response |
|---|---|---|
| GET /api/health | none | HealthResponse |
| POST /api/analyze | Session | AnalysisResult, no persistence |
| POST /api/drawing-analysis | Session | DrawingAnalysis (`drawing-details-v1`), descriptive only, no persistence |
| PUT /api/sessions/{id} | Session, URL id must equal body id | SaveResponse; 409 for same id with different content; 422 for id mismatch |
| GET /api/lab/sessions | operator header | `{items: LabSession[]}` including metadata=null for unlabeled uploads |
| PATCH /api/lab/sessions/{id} | LabMetadata | LabSession |
| POST /api/lab/recalibrate | RecalibrateRequest | WeightConfig |
| POST /api/lab/evaluate | EvaluateRequest | EvaluationResponse |
| POST /api/lab/behavioral-report | BehavioralRequest | BehavioralReport, exploratory v2, no persistence or legacy activation |

Lab endpoints require `Authorization: Bearer <operator token>`. C reads `CROCO_OPERATOR_TOKEN` from the process environment; absent token disables lab endpoints (503), wrong/missing authorization gives 401. Token is entered in A's lab screen, kept only in memory and never exported or bundled. Participant uploads cannot assign labels or splits. Server verifies metadata constraints; human/agent labels are operator-supplied provenance, not biometric truth.

Custom errors use ApiError: 404 not found, 409 identity/split conflict, 422 invalid cohort or incomparable protocol/data. Structural request validation may return FastAPI's standard detail array. A handles both shapes and network errors without losing the session. No endpoint returns fabricated fallback values.

Unconfigured analyze returns computed features, all flags=null, configVersion=null, index=null. If an active compatible WeightConfig exists, assess with it; incompatible/missing data keeps index=null and explains why. `evaluate` uses exactly the requested configVersion and held-out sessions, never the active-config shortcut. Save compares canonical JSON (object keys sorted, arrays ordered); identical repeat upload succeeds, different data cannot overwrite a session. Store SQLite under `api/data/` (ignored).

## Optional gaze interface (not MVP)

B owns `web/src/gaze/adapter.ts`: `startGaze(onSample: (sample: GazeSample) => void): Promise<void>` and `stopGaze(): void`. B's `Calibration` named component takes `{onComplete: (result: GazeCalibrationResult) => void}`; it owns calibration startup and cleanup. A supplies a separate consent step, skips on refusal and starts the measurement adapter only during tracking. Adapter never retrains on the measured pointer trajectory. Denied/unreliable camera leaves behavioral trials usable. Keep callbacks/streams stopped after unmount, results, errors and late permission resolution. No video is persisted. See B4 for the time gate and quality pilot; weights stay zero.
