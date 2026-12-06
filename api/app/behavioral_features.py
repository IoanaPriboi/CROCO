"""Fixed factors measured from existing recordings, never from their labels."""
import statistics
from .models import FeatureValue, Session
from .drawing_analysis import describe_drawing
from .features import extract_features, select_last_attempt, POINT_KINDS, TARGET_MAX_AGE_MS
import math
from .drawing_math import projected, shape_points, compare_shapes

# Fixed order doubles as the redundancy-selection priority. It is not tuned on evaluation.
FACTORS = {
    'shapeDistance': ('repetition', 'Shape difference', 'drawing-size units'),
    'medianPauseMs': ('rhythm', 'Median between-stroke pause', 'ms'),
    'medianTurnAngleRad': ('construction', 'Typical turn angle', 'radians'),
    'medianStraightness': ('construction', 'Stroke straightness', 'ratio'),
    'directionEntropy': ('construction', 'Direction entropy', 'normalized entropy'),
    'drawSpeedCV': ('rhythm', 'Drawing speed variation', 'CV'),
    'treeSpeedChange': ('rhythm', 'Change in drawing speed', 'ratio'),
    'initialDelayMs': ('rhythm', 'Delay before drawing', 'ms'),
    'trackingError': ('tracking', 'Pointer-to-target distance', 'surface diagonals'),
    'jumpReacquireMs': ('tracking', 'Observed return after target jumps', 'ms'),
    'textKeyIntervalMs': ('text', 'Single-character insertion interval', 'ms'),
}
# Categories organize the display only. Each candidate has the same 1/11 budget.
FAMILIES = ('rhythm', 'construction', 'repetition', 'tracking', 'text')



def _mean(values):
    missing = [v.reason for v in values if v.value is None]
    return FeatureValue.missing('; '.join(missing)) if missing else FeatureValue.ok(statistics.fmean(v.value for v in values))


def _displayed_paths(session, trial):
    """The same polylines the canvas paints, not inferred physical motion in time gaps."""
    attempt, _ = select_last_attempt(session, trial)
    strokes = {}
    for event in attempt.events:
        if event.kind in POINT_KINDS and event.strokeId is not None:
            strokes.setdefault(event.strokeId, []).append(projected(event.x, event.y, attempt.width, attempt.height))
    return list(strokes.values())


def _displayed_comparison(session, trees):
    if not all(t.available for t in trees):
        return None, None, 'unavailable-drawing'
    if trees[0].surface != trees[1].surface:
        return None, None, 'surface-mismatch'
    if any(t.quality.cancelledStrokes or t.quality.unclosedStrokes for t in trees):
        return None, None, 'cancelled-or-unclosed-drawing'
    a, b = [shape_points(_displayed_paths(session, trial)) for trial in ('tree1', 'tree2')]
    if not a or not b:
        return None, None, 'zero-path-length'
    shape, ordered = compare_shapes(a, b)
    return shape, ordered, None


def _panel_events(session, trial):
    events = [e for e in session.events if e.trialId == trial]
    if not events: return []
    attempt = max(e.attempt for e in events)
    events = [e for e in events if e.attempt == attempt]
    end = next((e for e in events if e.kind == 'trialEnd'), None)
    return events if end and (end.data or {}).get('valid') is True else []


def text_key_interval(session):
    events = _panel_events(session, 'text')
    times, intervals, previous_length = [], [], 0
    for e in events:
        if e.kind != 'textEdit': continue
        data = e.data or {}
        length = data.get('length')
        single = (data.get('inputType') == 'insertText' and not data.get('isDeletion')
                  and isinstance(length, (int, float)) and length == previous_length + 1)
        if single:
            if times: intervals.append(e.tMs - times[-1])
            times.append(e.tMs)
        else:
            times = []  # Never bridge a paste, deletion or unknown edit.
        previous_length = length if isinstance(length, (int, float)) else 0
    return (FeatureValue.ok(statistics.median(intervals)) if len(intervals) >= 2 else
            FeatureValue.missing('insufficient-single-character-insertions'))


def jump_reacquire(session):
    attempt, reason = select_last_attempt(session, 'tracking')
    if attempt is None: return FeatureValue.missing(reason)
    events = attempt.events
    jumps = [e.tMs for e in events if e.kind == 'targetJump']
    if not jumps: return FeatureValue.missing('no-target-jumps')
    result = []
    for t0 in jumps:
        target, contact, found, observed = None, False, None, False
        for e in events:
            if e.tMs > t0 + 5000: break
            if e.kind == 'targetSample': target = e
            if e.kind == 'pointerDown': contact = True
            if e.kind == 'pointerCancel': contact = False
            if e.kind == 'pointerUp' and e.pointerType != 'mouse': contact = False
            if e.tMs < t0 or e.kind not in POINT_KINDS: continue
            if e.pointerType != 'mouse' and not contact: continue
            if target is None or target.tMs < t0 or e.tMs-target.tMs > TARGET_MAX_AGE_MS: continue
            observed = True
            d = math.hypot((e.x-target.x)*attempt.width, (e.y-target.y)*attempt.height) / math.hypot(attempt.width,attempt.height)
            if d <= .05:
                found = e.tMs-t0
                break
        if found is None:
            # No invented exact 5000 ms latency. The return is unobserved, even
            # when the full window elapsed; do not score a censored value.
            return FeatureValue.missing('return-not-observed-censored-or-incomplete-window' if observed else 'no-post-jump-observation')
        result.append(found)
    return FeatureValue.ok(statistics.median(result))


def extract_behavioral(session: Session) -> dict[str, FeatureValue]:
    drawing = describe_drawing(session)
    trees = list(drawing.trees.values())
    result = extract_features(session)
    for metric in ('medianStraightness', 'directionEntropy', 'medianTurnAngleRad', 'medianPauseMs', 'initialDelayMs'):
        result[metric] = _mean([tree.metrics[metric] for tree in trees])
    shape, _, reason = _displayed_comparison(session, trees)
    result['shapeDistance'] = FeatureValue(value=shape, reason=reason)
    result['textKeyIntervalMs'] = text_key_interval(session)
    result['jumpReacquireMs'] = jump_reacquire(session)
    return {name: result[name] for name in FACTORS}
