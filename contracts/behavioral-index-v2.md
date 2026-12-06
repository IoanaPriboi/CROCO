# CROCO behavioral index v2

Historical version, superseded for new calculations by behavioral-index-v3.md.
Old reports retain their original meaning.

Status: exploratory extension authorized by Ioana on 2026-12-06. It is separate
from the frozen three-feature calibration. Previously inspected evaluation data
is reused descriptively, not presented as independent validation. No trial or
raw recording changes. No human probability or human/bot threshold.

## Fixed factors and family budgets

Each family has a maximum contribution of 1/4. Both drawings are used once by
averaging their defined summaries; a missing tree never becomes zero.

| Family | Factor | Exact value |
| --- | --- | --- |
| rhythm | speedVariation | Mean of the two drawing speedCV values |
| rhythm | pauseFraction | Mean of betweenStrokePauseMs / (betweenStrokePauseMs + contactDurationMs) for each tree |
| construction | strokeCount | Mean of the two stroke counts |
| construction | turnAngle | Mean of the two medianTurnAngleRad values |
| repetition | shapeDistance | Centered, size-normalized symmetric nearest-point distance of the displayed polylines |
| repetition | orderExcess | max(0, orderedPathDistance - shapeDistance) |
| tracking | trackingError | Existing median distance in surface-diagonal units |

pauseFraction is zero for a correctly closed single stroke with positive contact
duration. It measures gaps between strokes, not thinking or pauses inside a
stroke. orderExcess removes the nearest-point distance baseline from ordered
distance; it is still affected by geometry and is not a pure strategy measure.
Turn angles use fixed arc-length sampling, not event counts. Speed retains the
200 ms gap rule. V2 shape/order compare the displayed polylines: DrawingCanvas
and replay connect consecutive recorded points within a stroke even when their
timestamps are far apart. These segments are known rendered geometry, not an
estimate of unobserved physical hand motion. Preserve all points in array order,
including tied timestamps; never join separate strokes. Reuse the 128-point
arc-length sampling, centering, uniform scale and distance formulas from the
drawing contract. Invalid attempts, surface mismatch, cancelled/unclosed strokes
and zero-length paths still make the comparison unavailable. The older
descriptive endpoint keeps its original stricter observation-gap rule.

This quality correction was made after inspecting availability counts (eight
of sixteen local drawings were excluded solely by the old gap rule), before
fitting or viewing any v2 evaluation scores. It is justified by the renderer,
not by desired separation of human and agent scores.

Variance, SD, MAD, IQR, mean speed, treeSpeedChange and raw ordered distance remain
available descriptively but do not receive additional index weights. Text,
loading, gaze, fine tremor, emotion and unknown hover motion are not scored.

## Fit without evaluation leakage

Reject duplicate session IDs, human groups spanning splits, inconsistent group
labels, agents in reference, unaudited agents, synthetic fixtures and unlabeled
input. Incomplete sessions and inconsistent within-session surfaces are excluded
with reasons. One protocol and one actual input mode are required. Different
surfaces are rejected unless explicit exploratory pooling is selected. Pooling
does not correct device/person confounding and is printed on every report.

For each factor, reference bounds are the minimum and maximum of available
human reference session values, with at least two distinct people. These are
observed ranges, not population tolerance intervals or false-positive limits.

Before weighting, audit redundancy using only reference and human weighting
data. Reduce repeated sessions to a median per person per factor. Calculate
Spearman correlation as Pearson correlation of average ranks, with at least six
paired people. Constant/insufficient columns have no correlation estimate.
Keep factors in this fixed priority order: shapeDistance, orderExcess,
pauseFraction, turnAngle, strokeCount, speedVariation, trackingError. A factor
with abs(rho) >= 0.90 against an already retained factor is omitted from scoring
and reports redundantWith. These are engineering choices fixed before this v2
evaluation, not statistically proven independence. Report all correlations,
including those below the cutoff. Never tune this selection using evaluation.

Flag retained factor j when x_j is outside its reference [min,max]. Family score
s_g is the mean of its retained factor flags, between 0 and 1. No sum of related
flags: adding duplicate summaries cannot increase a family's 1/4 budget.

For each family, compute F as the mean of per-person mean family scores over
human weighting sessions; each person has equal influence. D_normal is the mean
family score of normal weighting runs; D_informed is the equivalent informed
mean. Baseline D=D_normal; adapted D=(D_normal+D_informed)/2.
w_g=max(0,D-F)/4. At least two human weighting people and two eligible runs per
required agent strategy are needed per family. Missing factors exclude that
session only from that family's fit; counts and exclusions are reported.
No retained factor means a disabled family with weight zero and an explanation.
Insufficient weighting data means an unavailable weight, not zero.

## Assessment and uncertainty from missing observations

Index=sum_g(w_g*s_g). Weights are not renormalized. Explain each factor's value,
bounds, flag, selection and each family's rate, weight and contribution. A zero
weight is learned lack of separation, not proof of humanity.

If an active family's factors are missing, do not impute or renormalize. Return
index=null and lower/upper possible contributions using each missing flag in
[0,1]. These are missing-data bounds, NOT confidence intervals. Coverage is the
observed fraction of configured weight. Unavailable weights make the overall
index and bounds unavailable. Incomplete/excluded sessions never get an index.

## Delivery and compatibility

The operator-only POST /api/lab/behavioral-report accepts sessionIds and an
explicit poolSurfaces boolean. It calculates both phases from the same reference
and weighting selection, then assesses the selected evaluation sessions. It
does not activate or overwrite legacy configurations. Lab shows an Expanded
index tab with contributions, exclusions and JSON export. The report's fitting
version hashes training inputs/settings only, never evaluation data.

api/scripts/behavioral.py accepts the existing human and agent CSV plans and
stores a new versioned JSON report in a new private directory. --describe-only
extracts factors from existing exports without inventing labels or splits.
The full private dataset remains at Gabi; local unlabeled files cannot establish
new calibrated scores. No private inputs or reports enter Git.

Mathematical references: [NIST measures of scale](https://www.itl.nist.gov/div898/handbook/eda/section3/eda356.htm)
defines dispersion summaries; [SciPy Spearman definition](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.spearmanr.html)
describes rank correlation. CROCO's factor choices, cutoffs, intervals and budgets
are explicit pilot design decisions, not thresholds validated by those sources.
