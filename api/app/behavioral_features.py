"""Fixed factors measured from existing recordings, never from their labels."""
import statistics
from .models import FeatureValue, Session
from .drawing_analysis import describe_drawing
from .features import tracking_error, select_last_attempt, POINT_KINDS
from .drawing_math import projected, shape_points, compare_shapes

# Fixed order doubles as the redundancy-selection priority. It is not tuned on evaluation.
FACTORS = {
    'shapeDistance': ('repetition', 'Shape difference', 'drawing-size units'),
    'orderExcess': ('repetition', 'Additional ordered-path difference', 'drawing-size units'),
    'pauseFraction': ('rhythm', 'Between-stroke pause fraction', 'fraction'),
    'turnAngle': ('construction', 'Typical turn angle', 'radians'),
    'strokeCount': ('construction', 'Number of strokes', 'strokes'),
    'speedVariation': ('rhythm', 'Relative speed variation', 'CV'),
    'trackingError': ('tracking', 'Pointer-to-target distance', 'surface diagonals'),
}
FAMILIES = ('rhythm', 'construction', 'repetition', 'tracking')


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


def extract_behavioral(session: Session) -> dict[str, FeatureValue]:
    drawing = describe_drawing(session)
    trees = list(drawing.trees.values())
    result = {}
    for factor, metric in [('speedVariation', 'speedCV'), ('strokeCount', 'strokeCount'),
                           ('turnAngle', 'medianTurnAngleRad')]:
        result[factor] = _mean([tree.metrics[metric] for tree in trees])
    pauses = []
    for tree in trees:
        gap, contact = tree.metrics['betweenStrokePauseMs'], tree.metrics['contactDurationMs']
        if not tree.available or tree.quality.cancelledStrokes or tree.quality.unclosedStrokes:
            pauses.append(FeatureValue.missing(tree.reason or 'incomplete-strokes'))
        elif gap.value is None or contact.value is None or gap.value + contact.value <= 0:
            pauses.append(FeatureValue.missing('undefined-pause-fraction'))
        else:
            pauses.append(FeatureValue.ok(gap.value / (gap.value + contact.value)))
    result['pauseFraction'] = _mean(pauses)
    shape, ordered, reason = _displayed_comparison(session, trees)
    result['shapeDistance'] = FeatureValue(value=shape, reason=reason)
    result['orderExcess'] = (FeatureValue.missing(reason) if reason else FeatureValue.ok(max(0.0, ordered - shape)))
    result['trackingError'] = tracking_error(session)
    return {name: result[name] for name in FACTORS}
