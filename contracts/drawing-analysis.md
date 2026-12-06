# Drawing details v1

Status: implementation contract for the descriptive extension requested by Ioana. The original calibrated FeatureId and formulas in features.md are unchanged.

The separately versioned [behavioral index v2](behavioral-index-v2.md) now reuses selected summaries in a grouped experimental index. Its shape comparison follows displayed polylines, including segments rendered across timing gaps; this descriptive v1 endpoint keeps its original stricter observation-gap rule. Neither endpoint infers physical movement during unobserved intervals.

POST /api/drawing-analysis accepts the same validated Session as /api/analyze and returns DrawingAnalysis, analysisVersion=drawing-details-v1, descriptiveOnly=true. It never writes to SQLite, reads labels, fits rules or changes configuration. The report can be recalculated from existing exports. Wire definitions: types.ts and drawing-analysis-v1.schema.json.

## Selection, time and quality

Select only the last attempt per tree. A missing, unfinished or invalid last attempt produces null measures with reasons, never fallback to an earlier attempt. A valid tree in an incomplete overall session may be described, with overall status retained.

Use recorded array order (including ties), strokeId and relative tMs. Count all initiated strokes; separately report cancellations and unclosed strokes. Stroke timing is from pointerDown to pointerUp/pointerCancel. Pauses are only from a normal pointerUp to the next pointerDown; cancellation gaps are not ordinary pen-up pauses. Initial delay is first down minus trialStart; task duration is trialEnd minus trialStart. Contact time sums closed stroke intervals. None of these intervals is interpreted as hesitation, patience or thought.

For geometry/speed, consecutive same-timestamp points retain the last point, matching features.md. Break runs at every stroke boundary, cancellation and gap strictly greater than 200 ms. Do not join these breaks. Report point count, duplicate times, gap count/duration, cancelled/unclosed strokes and speed/heading sample counts. An event gap can mean an unmoving pointer or missing delivery; it is not proof of data loss or a psychological pause.

## Coordinates and geometry

Convert surface-normalized x,y to q=(x*w/D,y*h/D), D=sqrt(w*w+h*h). Distances are surface diagonals. Start/end positions and stroke endpoints remain x,y in [0,1] for interpretable location. Ordered stroke summaries expose ID, start/end time, start/end position, duration, observed path length, gap count and ending type. They do not label trunk/leaves or infer a drawing strategy.

Observed path length is the sum of Euclidean segment distances inside valid runs. Gaps contribute no invented segment. Bounding width/height are max(x)-min(x), max(y)-min(y). Stroke straightness is endpoint distance/path length for nonzero, normally closed strokes with no long gap; otherwise unavailable. A curve can legitimately have straightness near zero.

Direction analysis resamples each run at fixed arc length 0.005 surface diagonals, without crossing gaps. Discard zero-length segments; no random smoothing/jitter. Maximum 4096 spatial intervals per tree: beyond that, direction statistics are unavailable (spatial-sample-limit), not silently thinned. Heading uses atan2 with eight fixed bins over [0,2*pi). Normalized direction entropy is -sum(p*ln(p))/ln(8), minimum eight headings. It measures direction diversity, not stochastic randomness or humanness. Absolute turning angles use abs(atan2(cross(u,v),dot(u,v))) within each run; minimum three angles for their median/IQR.

## Dispersion

Velocity extraction reuses the 50 ms grid, run boundaries and diagonal units in features.md. For each tree report mean, median, population variance (sum((v-mean)^2)/n), population SD, CV=SD/mean, raw MAD=median(abs(v-median(v))), and IQR=Q(.75)-Q(.25). At least ten velocity intervals; a zero mean makes CV unavailable. Do not silently use sample variance or multiply MAD by 1.4826.

All quantiles use linear interpolation at index (n-1)*p (type 7). Median needs one value, IQR at least two; empty or insufficient data yields null with a reason. Every scalar includes sampleCount so a single interval is not represented as evidence of stable behavior. Pause duration, stroke duration and observed stroke length have median/IQR summaries.

## Comparing the two drawings

Both last attempts must be valid and have identical actual surfaces. Return separate measures, never a combined similarity percentage:

- Start/end point distance in surface diagonals.
- Absolute difference in stroke counts.
- Relative path-length and contact-time change: abs(a-b)/((a+b)/2), null when both zero.
- Absolute difference in median between-stroke pause, null if either has no eligible pause.
- Centered shape distance and ordered-path distance, below.

For shape comparison require nonzero paths with no long gaps, cancellations or unclosed strokes. Sample 128 points uniformly along the cumulative observed arc length in stroke order. Interpolate only inside individual segments, never across pen-up gaps. For each drawing center by its bounding-box midpoint and divide both coordinates by the same max(width,height), preserving aspect ratio. Do not rotate or reflect.

For sampled point sets A and B, centered shape distance is 0.5*(mean_a min_b ||a-b|| + mean_b min_a ||b-a||). It ignores traversal order. Ordered-path distance is mean_i ||a_i-b_i|| and is affected by shape, direction, starting point and stroke order; it is not a pure strategy detector. Both use normalized drawing-size units and are approximate at 128 samples. Position/scale differences intentionally disappear from these two measures, while absolute endpoints and path length remain separately reported. Poor geometry makes comparison unavailable, not zero similarity. Computational cost of nearest-point comparison is bounded at 128 squared.

## Scientific use and exclusions

The report is descriptive, not a validated classifier. A population variance describes this trace, not population-level uncertainty: pointer samples are correlated and are not independent participants. More randomness or more dispersion never automatically means human. Hardware, event delivery, task choices and the agent's movement executor influence measurements.

Use reference/weighting participants to investigate utility and redundancy. Freeze selected features, preprocessing and weights before using held-out evaluation. New classifier features would require a separately versioned calibration contract; do not silently add them to the existing sum divided by three. Report exclusions and failures rather than selecting only successful runs. The current six-person minimum supports a demo, not a false-positive guarantee.

The descriptive report deliberately exposes related summaries: speedVariance is speedStdDev squared; speedCV is speedStdDev/speedMean when the mean is positive. They are alternative descriptions of the same velocities, not three independent signals. MAD/IQR describe robust dispersion but can still be correlated with these measures. Derived summaries are calculated on demand in Python, not appended to the raw Session or added to the classifier weights. Do not select or weight every displayed metric as independent evidence.

New sessions also record viewport cursor samples, including hover, under the separately documented [cursor capture contract](cursor-capture.md). Existing drawing metrics use stroke events; held cursor samples are not substituted for observed motion. Old recordings cannot recover missing hover trajectories. A missing capture marker means unmeasured.

Deferred because the recordings do not support a defensible estimate: pressure, gaze, recognition of tree parts, intention/emotion, fine tremor, jerk, physiological randomness, and cognitive reaction time inferred from pauses. Text/loading remain descriptive with zero score weight; this report concerns the drawing process.

Sources: [NIST measures of scale](https://www.itl.nist.gov/div898/handbook/eda/section3/eda356.htm) for SD/MAD/IQR definitions; [robust relative dispersion](https://arxiv.org/abs/1907.01110) for limits of CV; [BeCAPTCHA-Mouse](https://arxiv.org/abs/2005.00890) for mouse-dynamics research; [DMTG](https://arxiv.org/abs/2410.18233) for realistic artificial trajectories. The exact preprocessing, minimums and 128-point comparison are CROCO engineering choices, not validated thresholds from these papers.
