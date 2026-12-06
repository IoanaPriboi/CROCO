# Unified exploratory index v3

Approved by Ioana on 2026-12-06. This replaces the active v2 expanded report and
Gabi's standalone extended.py calculation (72f2bcb), not legacy /api/analyze.
Old reports and raw recordings stay unchanged. Previously viewed evaluation
data make this exploratory reanalysis, not independent validation.

## Candidates and measurements

Eleven fixed candidates, in redundancy-selection priority order:

1. shapeDistance: v2 displayed-polyline comparison, centered and uniformly scaled,
   128 arc-length samples, symmetric nearest-point mean. Timing gaps do not erase
   geometry actually displayed by Canvas. Cancelled/unclosed paths stay missing.
2. medianPauseMs: mean of the per-tree median gaps between closed strokes.
   A tree with no between-stroke interval has no median, not a zero median.
3. medianTurnAngleRad: mean of the two per-tree typical turn angles.
4. medianStraightness: mean of the two per-tree median stroke straightness values.
5. directionEntropy: mean of the two per-tree normalized direction entropies.
6. drawSpeedCV: existing contract coefficient of variation for tree 1.
7. treeSpeedChange: existing relative change between tree median speeds.
8. initialDelayMs: mean delay from trial start to first drawing contact.
9. trackingError: existing median pointer-target distance in diagonal units.
10. jumpReacquireMs: median first OBSERVED return time after every targetJump.
    Inspect pointer events within 5000 ms, distance <= 0.05 surface diagonals,
    targetSample age <= 100 ms and target at/after the jump. Touch/pen needs
    active contact. If any jump has no observed return, the factor is missing
    with a reason (no observations, or censored/incomplete window). Never replace
    an unknown time by an exact 5000 ms. This is not physiological reaction time.
11. textKeyIntervalMs: median intervals between adjacent single-character
    insertText events, at least two intervals in the last valid attempt.
    Require length increase of one; paste, deletion, composition/unknown edit
    breaks the chain. Never inspect characters. This measures insertion events,
    not physical key presses; controller typing strategy affects it.

Drawing metrics reuse drawing-analysis.md. Both tree metrics must be available
for their mean. Missing data carries a reason. No new measurements are recorded.
The seven-factor v2 choices orderExcess, strokeCount and pauseFraction are not
additional weighted candidates. They remain descriptive in drawing analysis.
Loading and gaze are not weighted. The authorized text-weighting exception is
limited to this experimental operator report, not participant verification.

## Fitting and redundancy

Reject duplicate session IDs, synthetic input, absent metadata, unaudited agents,
agent reference records, human split overlap, conflicting group labels, mixed
protocol/input modes. Incomplete sessions stay excluded. Different surfaces
require explicit --pool-surfaces; this does not correct screen/person confounding.

Reference bounds are min/max of available human reference values, requiring at
least two distinct people PER FACTOR. Missing reference disables that candidate
with an explicit reason and weight zero; its budget is never redistributed.
If no candidates can be retained, no index is available.

Use v2 Spearman screening on reference + human weighting only: one median per
person, at least six paired people, average ranks for ties, abs(rho) >= 0.90.
Keep the first eligible candidate in the fixed order above, drop later candidates
correlated with a retained one. Report the full audit; constants/insufficient
samples yield rho=null. This pilot heuristic does not establish independence.
Evaluation never affects factor selection, bounds, weights or the fit hash.

For each retained candidate j, flag_j = 1 outside reference [min,max], otherwise 0.
F_j = mean across human weighting people of each person's mean available flag.
D_normal,j and D_informed,j are mean flags over eligible weighting agent runs.
Require >=2 humans and >=2 runs per needed strategy PER FACTOR.
Baseline D_j = D_normal,j; adapted D_j = (D_normal,j + D_informed,j)/2.
w_j = max(0, D_j - F_j) / 11. Insufficient weighting explicitly disables this candidate for that phase, with
reason and assigned weight zero. Rates stay null when unobserved, never fabricated
as zero. No budget is transferred. If no candidate has a fitted weight, the
index is unavailable. This is eligibility selection using training only.
Categories are display labels only; there are no family weights or averages.

Index = sum_j w_j * flag_j. No renormalization after exclusion or missing input.
An active missing factor gives index=null and possible bounds by replacing its
unknown flag with 0 and 1. Coverage is observed active weight / total active
weight, not the fraction of all possible behaviors observed. Disabled factors
are explicitly listed. Disabled candidates do not enter the active index; their exclusions must be shown.
Bounds are
NOT confidence intervals. Zero means no measured separating contribution in
this configuration, not proof of humanity. Scores from different versions or
available-factor sets are not directly comparable.

## One implementation

app.behavioral_features extracts values; app.behavioral fits and assesses.
POST /api/lab/behavioral-report and scripts/behavioral.py call that same code.
scripts/extended.py is a compatibility entry point, with the same CLI arguments.
The schema is behavioral-index-v3.schema.json; Lab imports/exports v3 only and
explains that archived v2 reports must be recalculated from original recordings.
No SQLite migration, configuration activation, raw data rewrite or deployment.
