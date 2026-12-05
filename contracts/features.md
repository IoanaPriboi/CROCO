# CROCO numerical rules v1 - implemented only by C

These are deterministic pilot rules, not validated biometric classifiers. Do not infer identity, emotion or human probability. Computation lives in Python; A only renders API results and raw drawings.

## Inputs and selection

Validate Session structure/lifecycle first. For each trial select its last attempt; require a valid trialEnd. Earlier invalid attempts stay in the log but never enter features. A running/incomplete session can return available features but its index is always null. A draw-v1 session cannot have a complete index. No valid values become zero merely because data is missing.

For geometric probes, read w/h from trialStart. Convert normalized deltas into diagonal units: distance=sqrt((dx*w)^2+(dy*h)^2)/sqrt(w*w+h*h). Velocity units are diagonals/second. Compare sessions only with matching protocol, non-mixed inputMode and actual w/h of all three geometric probes. RuleSet.surface records these dimensions. Within a session, unequal tree/tracking surface dimensions make the corresponding cross-trial features unavailable.

## Drawing speeds

For each tree, group points by attempt and strokeId; include pointerDown/Move/Up coordinates in timestamp order. Do not use hover points or join strokes. At duplicate timestamps keep the last point. Break interpolation runs at gaps >200ms and pointerCancel. For each run, interpolate linearly on a 50ms grid starting at that run's first point, ending at its last point without extrapolation. Each adjacent grid pair yields one velocity. Require at least 10 velocities per tree for its speed statistics. A stationary segment has speed zero (do not discard it).

- `drawSpeedCV`: population standard deviation of tree1 velocities divided by their mean. Mean zero -> null with reason `zero-mean-speed`.
- `treeSpeedChange`: abs(median(v1)−median(v2))/((median(v1)+median(v2))/2). Denominator zero -> null with reason `zero-median-speed`. Both trees need >=10 velocity segments. Range [0,2].
- Empty/short/unclosed/cancelled data with insufficient segments -> null with a specific reason (e.g. `insufficient-tree1-samples`). Never interpolate across a cancelled stroke into the next stroke.

## Tracking error

Use the valid tracking attempt's [start,end) timestamps. Sample at start+50k ms before end. Use the most recent **recorded** targetSample at or before each grid tick, only if no older than 100ms. This is a sample-and-hold reconstruction of displayed positions, not targetAt recomputation.

Mouse pointer uses the most recent pointer position until pointerCancel/leave. A stationary mouse remains valid; do not impose an arbitrary maximum age. Touch/pen is valid only between pointerDown and pointerUp/Cancel. Never use future pointer/target samples. Without any pointer yet, that tick is missing.

Coverage = ticks with both target and pointer / all ticks in the attempt. Require coverage >=0.5 and duration >=20000ms, otherwise null (`insufficient-tracking-coverage` or `short-tracking-trial`). `trackingError` is the median diagonal-normalized distance at valid ticks. At exactly 50% coverage it is defined; 49% is unavailable. The trial normally ends at the first frame after 20000ms; use actual timestamps. A gap >250ms between displayed target samples invalidates the tracking attempt in B (reason `tracking-interrupted`) so a stalled browser is not scored as behavior.

## Reference rules, weights and index

Only complete, comparable sessions with all three feature values may enter fitting/evaluation. Exclude synthetic fixtures and unaudited agent runs. Fit within one protocol/inputMode/surface cohort. Laboratory metadata lives outside Session.

1. Reference consists of at least two distinct human participant groups. For each feature fix [min,max] over their valid reference values. No fitting on agent/reference-mixed or evaluation data.
2. Weighting needs at least two distinct human groups and two agentNormal sessions. Adapted weighting also needs at least two agentInformed sessions. These minimums allow a small demo, not an accuracy claim.
3. Flag a feature if value < lower OR value > upper (boundaries are not flagged).
4. For feature j: F=humanFlagged/humanValid; normalD=normalFlagged/normalValid. Baseline D=normalD. Adapted D=(normalD+informedFlagged/informedValid)/2. Weight[j]=max(0,D−F)/3. Missing required denominator blocks fitting; zero is not a replacement for a missing group.
5. Index=sum(weight[j] for flagged features). No normalization of weights, no conversion to probability, no automatic human/bot verdict or threshold. All weights zero -> index=0 and message `No separating evidence in this configuration.`
6. Missing feature, incomplete session or incompatible cohort -> index=null, English explanation. Return available raw features; never infer bot from missing input/camera. For no compatible config all flags remain null. With a compatible config flags can be computed for valid features, but an incomplete index stays null.

Baseline and adapted configurations used for a before/after comparison MUST use the same reference IDs, same human/normal weighting IDs and same evaluation IDs; adapted adds informed weighting IDs. Do not refit rules when adding an informed strategy. Store configs immutably with unique versions, source IDs, counts and weights. The latest config per compatible cohort may become active for /analyze; /evaluate takes an explicit version.

Reject duplicate IDs in a request, overlap of reference/weighting/evaluation, human participantGroupId shared across splits, mismatched labels for one human group, unknown IDs, an agent in reference, and agent entries without auditedVisualOnly=true. Human entries use auditedVisualOnly=null. Agent participantGroupId identifies a run/context batch; human group-separation rules do not falsely require a new model for every split. Do not move used sessions between splits or overwrite metadata used by a saved config. Evaluation uses only split=evaluation, with at least two humans and two runs per strategy being compared. If there are insufficient people, show a descriptive pilot comparison and leave calibration unavailable rather than putting the same person in multiple splits.

## Python public function signatures

All types below are Pydantic models from `api/app/models.py` with the JSON fields in types.ts.

```python
extract_features(session: Session) -> dict[str, FeatureValue]
fit_rules(reference: list[Session]) -> RuleSet
fit_weights(rules: RuleSet, dataset: list[DatasetEntry], phase: str) -> WeightConfig
assess(session: Session, config: WeightConfig) -> AnalysisResult
```

fit_rules checks numerical/protocol compatibility; lab orchestration checks human labels, split and participant metadata before calling it. fit_weights receives only weighting entries and repeats its own label/count/cohort checks. assess derives its own features; it never consumes the session's human/agent label. C's routes/storage handle provenance, config persistence and held-out restrictions.

## Required numerical checks

- Constant nonzero tree1 speed -> drawSpeedCV=0; medians 1 and 2 -> treeSpeedChange=2/3 (relative/absolute tolerance 1e-9).
- Same median speeds -> 0; both zero -> unavailable treeSpeedChange, not 0.
- Pointer always at recorded target -> trackingError=0; 49% coverage -> unavailable; 50% coverage -> defined.
- Invalid last attempt must not reuse a prior valid attempt; no interpolation across stroke/gap/cancel boundaries.
- D=.8,F=.2 -> weight=.2; D=.4,F=.2 -> weight=1/15; D<F -> 0.
- Adapted normalD=.8,informedD=.2,F=.2 -> weight=.1.
- All weights zero -> no human verdict; missing cohort blocks calibration; exact rule boundary -> false flag.
