"""Descriptive drawing report. Does not read labels, store data or change weights."""
import math
import statistics

from .features import select_last_attempt, tree_velocities, MAX_GAP_MS, POINT_KINDS
from .models import Session, Surface, PROTOCOL_TRIALS
from .drawing_models import (DrawingAnalysis, DrawingTreeReport, DrawingQuality, DrawingPoint,
                             StrokeSummary, DrawingMeasure, DRAWING_METRICS, COMPARISON_METRICS)
from .drawing_math import (quantile, mad, projected, distance, segments, directions,
                           direction_entropy, shape_points, compare_shapes, SHAPE_SAMPLES)


def measure(value=None, count=0, reason='insufficient-data'):
    if value is not None and math.isfinite(value):
        return DrawingMeasure(value=float(value), reason=None, sampleCount=count)
    return DrawingMeasure(value=None, reason=reason, sampleCount=count)


def summary(values, kind, minimum=1, reason='insufficient-values'):
    if len(values) < minimum:
        return measure(count=len(values), reason=reason)
    result = statistics.median(values) if kind == 'median' else quantile(values, .75) - quantile(values, .25)
    return measure(result, len(values))


def point(event):
    return DrawingPoint(x=event.x, y=event.y)


def empty_quality():
    return DrawingQuality(pointCount=0, duplicateTimestamps=0, gapCount=0, gapDurationMs=0,
                          cancelledStrokes=0, unclosedStrokes=0, speedSamples=0, directionSamples=0)


def valid_stroke_order(events):
    """Malformed imported stroke streams are missing data, not a behavioural pattern."""
    active, seen = None, set()
    for event in events:
        if event.kind not in POINT_KINDS + ('pointerCancel',):
            continue
        if event.kind == 'pointerDown':
            if active is not None or event.strokeId in seen:
                return False
            active = event.strokeId
            seen.add(active)
        elif active is None or event.strokeId != active:
            return False
        elif event.kind in ('pointerUp', 'pointerCancel'):
            active = None
    return True  # Unclosed final strokes have their own quality flag.


def describe_tree(session, trial):
    attempts = [e.attempt for e in session.events if e.trialId == trial]
    selected = max(attempts) if attempts else None
    attempt, reason = select_last_attempt(session, trial)
    if trial not in PROTOCOL_TRIALS[session.protocolId]:
        reason = 'not-in-protocol'
    if not reason and not valid_stroke_order(attempt.events):
        reason = 'invalid-stroke-sequence'
    if reason:
        return DrawingTreeReport(trialId=trial, attempt=selected, available=False, reason=reason,
            surface=None, startPoint=None, endPoint=None, metrics={k:measure(reason=reason) for k in DRAWING_METRICS},
            strokes=[], quality=empty_quality(), warnings=[]), []

    metrics = {k:measure() for k in DRAWING_METRICS}
    quality = empty_quality().model_dump()
    by_stroke = {}
    for event in attempt.events:
        if event.strokeId is not None and event.kind in POINT_KINDS + ('pointerCancel',):
            by_stroke.setdefault(event.strokeId, []).append(event)
    strokes, all_runs, all_points, pauses, straightness = [], [], [], [], []
    previous_end = None
    for sid, events in by_stroke.items():
        raw_points = [e for e in events if e.kind in POINT_KINDS]
        down = next((e for e in events if e.kind == 'pointerDown'), None)
        if down is None or not raw_points:
            continue
        ending = next((e for e in events if e.kind in ('pointerUp', 'pointerCancel')), None)
        ended_by = ending.kind if ending else 'unfinished'
        quality['pointCount'] += len(raw_points)
        quality['cancelledStrokes'] += int(ended_by == 'pointerCancel')
        quality['unclosedStrokes'] += int(ending is None)
        if previous_end is not None and previous_end.kind == 'pointerUp':
            pauses.append(float(down.tMs - previous_end.tMs))
        previous_end = ending

        # Collapse tied times before splitting runs; retain the final delivered point.
        deduplicated = []
        for e in raw_points:
            if deduplicated and e.tMs == deduplicated[-1].tMs:
                deduplicated[-1] = e
                quality['duplicateTimestamps'] += 1
            else:
                deduplicated.append(e)
        runs, current, previous, gaps = [], [], None, 0
        for e in deduplicated:
            if previous is not None and e.tMs - previous.tMs > MAX_GAP_MS:
                runs.append(current); current = []
                gaps += 1; quality['gapCount'] += 1
                quality['gapDurationMs'] += float(e.tMs - previous.tMs)
            current.append(projected(e.x, e.y, attempt.width, attempt.height))
            previous = e
        if current:
            runs.append(current)
        all_runs.extend(runs)
        all_points.extend(deduplicated)
        length = sum(s[2] for s in segments(runs))
        if length > 0 and not gaps and ended_by == 'pointerUp':
            chord = distance(runs[0][0], runs[-1][-1])
            straightness.append(min(1.0, chord / length))
        strokes.append(StrokeSummary(strokeId=sid, startMs=float(down.tMs-attempt.start.tMs),
            endMs=float(ending.tMs-attempt.start.tMs) if ending else None,
            durationMs=float(ending.tMs-down.tMs) if ending else None,
            startPoint=point(down), endPoint=point(raw_points[-1]), pointCount=len(raw_points),
            observedLength=length, gapCount=gaps, endedBy=ended_by))

    metrics['strokeCount'] = measure(len(strokes), len(strokes))
    metrics['taskDurationMs'] = measure(attempt.end.tMs-attempt.start.tMs, 1)
    metrics['initialDelayMs'] = measure(strokes[0].startMs, 1) if strokes else measure(reason='no-strokes')
    durations = [s.durationMs for s in strokes if s.durationMs is not None]
    metrics['contactDurationMs'] = (measure(sum(durations), len(durations)) if not quality['unclosedStrokes']
                                    else measure(reason='unclosed-stroke'))
    metrics['betweenStrokePauseMs'] = measure(sum(pauses), len(pauses))
    metrics['medianPauseMs'] = summary(pauses, 'median', reason='no-between-stroke-pauses')
    metrics['pauseIqrMs'] = summary(pauses, 'iqr', 2, 'insufficient-pauses')
    lengths = [s.observedLength for s in strokes]
    metrics['pathLength'] = measure(sum(lengths), len(lengths))
    metrics['medianStrokeDurationMs'] = summary(durations, 'median')
    metrics['strokeDurationIqrMs'] = summary(durations, 'iqr', 2)
    metrics['medianStrokeLength'] = summary(lengths, 'median')
    metrics['strokeLengthIqr'] = summary(lengths, 'iqr', 2)
    metrics['medianStraightness'] = summary(straightness, 'median', reason='no-eligible-straightness')
    if all_points:
        metrics['bboxWidth'] = measure(max(e.x for e in all_points)-min(e.x for e in all_points), len(all_points))
        metrics['bboxHeight'] = measure(max(e.y for e in all_points)-min(e.y for e in all_points), len(all_points))

    speeds = tree_velocities(attempt)
    quality['speedSamples'] = len(speeds)
    speed_ids = ['speedMean','speedMedian','speedVariance','speedStdDev','speedCV','speedMAD','speedIQR']
    if len(speeds) >= 10 and all(math.isfinite(v) for v in speeds):
        mean = statistics.fmean(speeds)
        variance = statistics.pvariance(speeds)
        sd = math.sqrt(variance)
        for key, val in zip(speed_ids, [mean, statistics.median(speeds), variance, sd,
                                       sd/mean if mean else None, mad(speeds), quantile(speeds,.75)-quantile(speeds,.25)]):
            metrics[key] = measure(val, len(speeds), 'zero-mean-speed')
    else:
        for key in speed_ids:
            metrics[key] = measure(count=len(speeds), reason='insufficient-speed-samples' if len(speeds)<10 else 'non-finite-speed')

    headings, turns, spatial_reason = directions(all_runs)
    quality['directionSamples'] = len(headings)
    metrics['medianTurnAngleRad'] = summary(turns, 'median', 3, spatial_reason or 'insufficient-turn-samples')
    metrics['turnAngleIqrRad'] = summary(turns, 'iqr', 3, spatial_reason or 'insufficient-turn-samples')
    metrics['directionEntropy'] = (measure(direction_entropy(headings), len(headings)) if len(headings)>=8
                                    else measure(count=len(headings), reason=spatial_reason or 'insufficient-direction-samples'))
    warnings = []
    if quality['gapCount']: warnings.append('Long event gaps: observed path length excludes the gaps.')
    if quality['cancelledStrokes']: warnings.append('Cancelled strokes are reported separately from normal releases.')
    if quality['unclosedStrokes']: warnings.append('Some strokes have no recorded ending.')
    if quality['duplicateTimestamps']: warnings.append('Geometry and speed retain the last point at each tied timestamp.')
    if spatial_reason: warnings.append('Direction analysis reached its fixed spatial sample limit.')
    return DrawingTreeReport(trialId=trial, attempt=selected, available=True, reason=None,
        surface=Surface(width=attempt.width,height=attempt.height),
        startPoint=strokes[0].startPoint if strokes else None, endPoint=strokes[-1].endPoint if strokes else None,
        metrics=metrics, strokes=strokes, quality=DrawingQuality(**quality), warnings=warnings), all_runs


def compare_trees(a, b, aruns, bruns):
    reason = a.reason or b.reason
    if not reason and a.surface != b.surface:
        reason = 'surface-mismatch'
    if reason:
        return {k:measure(reason=reason) for k in COMPARISON_METRICS}
    result = {k:measure() for k in COMPARISON_METRICS}
    for name, first, second in [('startPointDistance',a.startPoint,b.startPoint),('endPointDistance',a.endPoint,b.endPoint)]:
        if first and second:
            result[name] = measure(distance(projected(first.x,first.y,a.surface.width,a.surface.height),
                                            projected(second.x,second.y,b.surface.width,b.surface.height)),2)
    result['strokeCountDifference'] = measure(abs(len(a.strokes)-len(b.strokes)),2)
    for target, source in [('pathLengthRelativeChange','pathLength'),('contactTimeRelativeChange','contactDurationMs')]:
        x,y = a.metrics[source].value,b.metrics[source].value
        result[target] = measure(2*abs(x-y)/(x+y),2) if x is not None and y is not None and x+y>0 else measure(reason='undefined-relative-change')
    x,y = a.metrics['medianPauseMs'].value,b.metrics['medianPauseMs'].value
    result['pauseMedianDifferenceMs'] = measure(abs(x-y),2) if x is not None and y is not None else measure(reason='missing-pause-summary')
    problem = any(t.quality.gapCount or t.quality.cancelledStrokes or t.quality.unclosedStrokes for t in (a,b))
    aa,bb = (None,None) if problem else (shape_points(aruns),shape_points(bruns))
    if aa and bb:
        shape,ordered = compare_shapes(aa,bb)
        result['shapeDistance'] = measure(shape,SHAPE_SAMPLES)
        result['orderedPathDistance'] = measure(ordered,SHAPE_SAMPLES)
    else:
        why = 'incomplete-path-observation' if problem else 'zero-path-length'
        result['shapeDistance'] = result['orderedPathDistance'] = measure(reason=why)
    return result


def describe_drawing(session: Session) -> DrawingAnalysis:
    first, aruns = describe_tree(session,'tree1')
    second, bruns = describe_tree(session,'tree2')
    return DrawingAnalysis(sessionId=session.id, protocolId=session.protocolId, sessionStatus=session.status,
        trees={'tree1':first,'tree2':second}, comparison=compare_trees(first,second,aruns,bruns))
