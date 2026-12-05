"""Synthetic mathematical cases, not participant or agent evidence."""
import copy
import json
import math
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from jsonschema import Draft202012Validator

from app.drawing_analysis import describe_drawing
from app.drawing_math import quantile, mad
from app.main import app
from test_features import session, tree, stroke, tracking, mouse, end, start


def pair(first, second, w2=600, h2=360):
    t1 = tree('tree1', 0, [first])
    tr = tracking(5000, pointer_events=[mouse(5000, .5, .5)])
    t2 = tree('tree2', 26000, [second], w=w2, h=h2)
    return session('mvp-v1', t1 + tr + t2)


def line(trial='tree1', t=100, p=(.1, .2), q=(.7, .2), sid=1):
    return stroke(trial, sid, t, p, q, 20)


def value(report, name, trial='tree1'):
    return report.trees[trial].metrics[name].value


def test_quantiles_and_raw_mad_have_fixed_definitions():
    assert quantile([0, 1, 2, 100], .25) == .75
    assert quantile([0, 1, 2, 100], .75) == 26.5
    assert mad([0, 1, 2, 100]) == 1.0


def test_straight_line_has_known_length_speed_and_zero_direction_diversity():
    result = describe_drawing(session('draw-v1', tree('tree1', 0, [line()])))
    length = .6 * 600 / math.hypot(600, 360)
    assert value(result, 'pathLength') == pytest.approx(length)
    assert value(result, 'speedMedian') == pytest.approx(length)
    assert value(result, 'speedVariance') == pytest.approx(0, abs=1e-20)
    assert value(result, 'speedMAD') == pytest.approx(0, abs=1e-12)
    assert value(result, 'medianStraightness') == pytest.approx(1)
    assert value(result, 'directionEntropy') == pytest.approx(0)
    assert value(result, 'medianTurnAngleRad') == pytest.approx(0)
    assert value(result, 'initialDelayMs') == 100
    assert value(result, 'contactDurationMs') == 1000
    assert value(result, 'medianPauseMs') is None
    assert result.trees['tree1'].startPoint.x == .1
    assert result.trees['tree2'].reason == 'not-in-protocol'
    assert result.descriptiveOnly is True


def test_pauses_and_order_are_recorded_without_bridging_pen_up_space():
    a = line(q=(.3, .2))
    b = line(t=1600, p=(.8, .8), q=(.9, .8), sid=2)
    result = describe_drawing(session('draw-v1', tree('tree1', 0, [a, b])))
    assert value(result, 'strokeCount') == 2
    assert value(result, 'medianPauseMs') == 500
    assert result.trees['tree1'].metrics['pauseIqrMs'].value is None
    assert value(result, 'contactDurationMs') == 2000
    assert value(result, 'pathLength') == pytest.approx(.3 * 600 / math.hypot(600, 360))
    assert [s.strokeId for s in result.trees['tree1'].strokes] == [1, 2]
    assert result.trees['tree1'].strokes[1].startPoint.x == .8


def test_same_shape_reversed_keeps_shape_distance_zero_but_changes_order():
    result = describe_drawing(pair(line(), line('tree2', 26100, p=(.7, .2), q=(.1, .2))))
    assert result.comparison['shapeDistance'].value == pytest.approx(0, abs=1e-12)
    assert result.comparison['orderedPathDistance'].value > .4
    assert result.comparison['startPointDistance'].value > 0


def test_shape_comparison_is_centered_and_isotropic_not_placement_similarity():
    result = describe_drawing(pair(line(), line('tree2', 26100, p=(.3, .6), q=(.6, .6))))
    assert result.comparison['shapeDistance'].value == pytest.approx(0, abs=1e-12)
    assert result.comparison['orderedPathDistance'].value == pytest.approx(0, abs=1e-12)
    assert result.comparison['pathLengthRelativeChange'].value == pytest.approx(2/3)
    assert result.comparison['startPointDistance'].value > 0


def test_rotation_changes_geometry_even_when_speed_is_similar():
    result = describe_drawing(pair(line(), line('tree2', 26100, p=(.2, .1), q=(.2, .9))))
    assert result.comparison['shapeDistance'].value > .2


def test_gap_is_reported_and_shape_not_fabricated():
    a = line()
    for event in a[10:]:
        event['tMs'] += 500
    result = describe_drawing(pair(a, line('tree2', 26100)))
    assert result.trees['tree1'].quality.gapCount == 1
    assert result.trees['tree1'].quality.gapDurationMs == 550
    assert result.comparison['shapeDistance'].value is None
    assert result.comparison['shapeDistance'].reason == 'incomplete-path-observation'
    assert value(result, 'pathLength') < .6 * 600 / math.hypot(600, 360)


def test_cancellation_is_not_an_ordinary_pause():
    a = line()
    a[-1] = {'trialId':'tree1','attempt':1,'kind':'pointerCancel','tMs':1100,
             'pointerType':'mouse','strokeId':1,'data':{'reason':'pointer-cancelled'}}
    result = describe_drawing(session('draw-v1', tree('tree1', 0, [a, line(t=1600, sid=2)])))
    assert result.trees['tree1'].quality.cancelledStrokes == 1
    assert value(result, 'medianPauseMs') is None
    assert result.trees['tree1'].strokes[0].endedBy == 'pointerCancel'


def test_invalid_last_attempt_does_not_reuse_prior_complete_attempt():
    events = tree('tree1', 0, [line()])
    events += [start('tree1', 2000, attempt=2), end('tree1', 2100, attempt=2, valid=False, reason='session-stopped')]
    result = describe_drawing(session('draw-v1', events, status='incomplete'))
    assert result.trees['tree1'].attempt == 2
    assert not result.trees['tree1'].available
    assert all(v.value is None for v in result.trees['tree1'].metrics.values())


def test_zero_length_is_not_perfect_shape_or_zero_cv():
    result = describe_drawing(pair(line(p=(.4,.4), q=(.4,.4)), line('tree2',26100,p=(.4,.4),q=(.4,.4))))
    assert value(result, 'pathLength') == 0
    assert value(result, 'speedCV') is None
    assert result.comparison['shapeDistance'].value is None
    assert result.comparison['pathLengthRelativeChange'].value is None


def test_surface_mismatch_does_not_compare_even_normalized_shapes():
    result = describe_drawing(pair(line(), line('tree2',26100), w2=300, h2=180))
    assert all(m.reason == 'surface-mismatch' for m in result.comparison.values())


def test_same_timestamp_uses_last_point_for_geometry():
    a = line()
    bogus = copy.deepcopy(a[5]); bogus.update(x=.99, y=.99)
    a.insert(5, bogus)
    result = describe_drawing(session('draw-v1', tree('tree1',0,[a])))
    assert result.trees['tree1'].quality.duplicateTimestamps == 1
    assert value(result,'pathLength') == pytest.approx(.6*600/math.hypot(600,360))


def test_endpoint_is_read_only_validates_and_matches_shared_schema(tmp_path):
    s = session('draw-v1', tree('tree1',0,[line()]))
    with TestClient(app) as client:
        response = client.post('/api/drawing-analysis', json=s.model_dump(exclude_unset=True))
        assert response.status_code == 200
        schema = json.loads((Path(__file__).parents[2]/'contracts/drawing-analysis-v1.schema.json').read_text())
        Draft202012Validator(schema).validate(response.json())
        assert response.json()['sessionId'] == s.id
        assert client.post('/api/drawing-analysis',json={}).status_code == 422
        assert client.get('/api/health').status_code == 200
    assert not (tmp_path/'isolated.sqlite3').exists()


def test_sparse_and_malformed_streams_are_not_reported_as_stable_patterns():
    a = line()[:3]
    a[-1]['kind'] = 'pointerUp'
    r = describe_drawing(session('draw-v1', tree('tree1', 0, [a])))
    assert r.trees['tree1'].metrics['speedVariance'].reason == 'insufficient-speed-samples'
    a = line()
    a[0]['kind'] = 'pointerMove'
    r = describe_drawing(session('draw-v1', tree('tree1', 0, [a])))
    assert r.trees['tree1'].reason == 'invalid-stroke-sequence'
    assert all(m.value is None for m in r.trees['tree1'].metrics.values())


def test_geometry_does_not_depend_on_collinear_event_density_and_preserves_aspect():
    from app.drawing_math import directions, projected, shape_points, compare_shapes
    sparse = [[(0., 0.), (.5, .2), (.5, .7)]]
    dense = [[(0., 0.), (.25, .1), (.5, .2), (.5, .45), (.5, .7)]]
    ah, at, _ = directions(sparse)
    bh, bt, _ = directions(dense)
    assert ah == pytest.approx(bh)
    assert at == pytest.approx(bt)
    assert compare_shapes(shape_points(sparse), shape_points(dense)) == pytest.approx((0, 0), abs=1e-12)
    # Equal pixel distances on a 2:1 surface remain equal, unlike independent x/y scaling.
    a, b = projected(.5, 0, 800, 400), projected(0, 1, 800, 400)
    assert math.hypot(*a) == pytest.approx(math.hypot(*b))


def test_direction_limit_is_explicit_and_no_turn_crosses_a_stroke_boundary():
    from app.drawing_math import directions, direction_entropy
    h, turns, reason = directions([[(0, 0), (1, 0)], [(1, 1), (0, 1)]])
    assert reason is None and max(turns) == pytest.approx(0)
    assert direction_entropy(h) == pytest.approx(1/3)
    assert directions([[(i % 2, 0) for i in range(50)]]) == ([], [], 'spatial-sample-limit')


def test_cursor_samples_roundtrip_validate_and_do_not_change_drawing_or_calibration():
    from app.validation import validate_session, SessionValidationError
    from app.features import extract_features
    s = session('draw-v1', tree('tree1', 0, [line()]))
    payload = s.model_dump(exclude_unset=True)
    event = {'trialId': 'tree1', 'attempt': 1, 'kind': 'cursorSample', 'tMs': 50, 'x': .2, 'y': .3,
             'data': {'coordinateSpace': 'viewport', 'viewportWidth': 1000, 'viewportHeight': 500,
                      'known': True, 'source': 'held', 'observedAtMs': 20, 'buttons': 0, 'pointerType': 'mouse'}}
    payload['events'].insert(1, event)
    with_cursor = validate_session(payload)
    assert describe_drawing(with_cursor) == describe_drawing(s)
    assert extract_features(with_cursor) == extract_features(s)
    event['data']['observedAtMs'] = 51
    with pytest.raises(SessionValidationError, match='later than'):
        validate_session(payload)
    event['data'] = {'coordinateSpace': 'viewport', 'viewportWidth': 1000, 'viewportHeight': 500,
                     'known': False, 'source': 'unknown', 'reason': 'pointer-left'}
    with pytest.raises(SessionValidationError):
        validate_session(payload)  # Unknown positions cannot carry fake x/y.
    del event['x'], event['y']
    assert validate_session(payload).events[1].x is None
