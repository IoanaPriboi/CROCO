"""Numerical checks from contracts/features.md.

Sessions built here are synthetic unit-test inputs, not recordings.
"""
import math

import pytest

from app.features import extract_features, tree_velocities, select_last_attempt
from app.main import analyze
from app.validation import validate_session
from conftest import EXAMPLES, load_example

TOL = 1e-9
W, H = 600, 360


def close(a, b):
    return math.isclose(a, b, rel_tol=TOL, abs_tol=TOL)


# ---------- builders ----------

def start(trial, t, attempt=1, w=W, h=H):
    return {'trialId': trial, 'attempt': attempt, 'kind': 'trialStart', 'tMs': t, 'data': {'width': w, 'height': h}}


def end(trial, t, attempt=1, valid=True, reason=None):
    return {'trialId': trial, 'attempt': attempt, 'kind': 'trialEnd', 'tMs': t,
            'data': {'valid': valid, 'reason': None if valid else (reason or 'test-invalid')}}


def stroke(trial, stroke_id, t0, p0, p1, steps, attempt=1, step_ms=50, pointer='mouse'):
    """Straight stroke from p0 to p1 with `steps` equal intervals."""
    events = []
    for i in range(steps + 1):
        a = i / steps
        kind = 'pointerDown' if i == 0 else ('pointerUp' if i == steps else 'pointerMove')
        events.append({'trialId': trial, 'attempt': attempt, 'kind': kind, 'tMs': t0 + i * step_ms,
                       'x': p0[0] + a * (p1[0] - p0[0]), 'y': p0[1] + a * (p1[1] - p0[1]),
                       'pointerType': pointer, 'strokeId': stroke_id})
    return events


def session(protocol, events, status='complete'):
    return validate_session({
        'schemaVersion': 1, 'id': 'synthetic-unit-test', 'createdAt': '2026-12-05T12:00:00Z',
        'protocolId': protocol, 'challengeSeed': 1, 'inputMode': 'mouse',
        'viewport': {'width': 1280, 'height': 800, 'dpr': 1}, 'gazeStatus': 'disabled',
        'events': events, 'status': status,
    })


def tree(trial, t0, strokes_events, attempt=1, w=W, h=H):
    body = [e for s in strokes_events for e in s]
    last = max(e['tMs'] for e in body) if body else t0
    return [start(trial, t0, attempt, w, h)] + body + [end(trial, last + 10, attempt)]


def tracking(t0, duration=20000, target=(0.5, 0.5), pointer_events=(), target_every=50, target_until=None):
    events = [start('tracking', t0)]
    samples = []
    stop = t0 + (duration if target_until is None else target_until)
    t = t0
    while t < stop:
        samples.append({'trialId': 'tracking', 'attempt': 1, 'kind': 'targetSample', 'tMs': t,
                        'x': target[0], 'y': target[1], 'data': {'elapsedMs': t - t0}})
        t += target_every
    merged = sorted(samples + list(pointer_events), key=lambda e: e['tMs'])
    return events + merged + [end('tracking', t0 + duration)]


def mouse(t, x, y, kind='pointerMove'):
    return {'trialId': 'tracking', 'attempt': 1, 'kind': kind, 'tMs': t, 'x': x, 'y': y, 'pointerType': 'mouse'}


# ---------- drawing ----------

def test_constant_speed_gives_cv_zero():
    s = session('draw-v1', tree('tree1', 0, [stroke('tree1', 1, 10, (0.1, 0.2), (0.6, 0.2), 12)]))
    assert close(extract_features(s)['drawSpeedCV'].value, 0.0)


def test_medians_one_and_two_give_two_thirds():
    t1 = tree('tree1', 0, [stroke('tree1', 1, 10, (0.0, 0.0), (0.5, 0.5), 10)])
    tr = tracking(1000, pointer_events=[mouse(1000, 0.5, 0.5)])
    t2 = tree('tree2', 22000, [stroke('tree2', 1, 22010, (0.0, 0.0), (1.0, 1.0), 10)])
    s = session('mvp-v1', t1 + tr + t2)
    a1, _ = select_last_attempt(s, 'tree1')
    a2, _ = select_last_attempt(s, 'tree2')
    assert all(close(v, 1.0) for v in tree_velocities(a1))
    assert all(close(v, 2.0) for v in tree_velocities(a2))
    assert close(extract_features(s)['treeSpeedChange'].value, 2 / 3)


def test_same_median_speeds_give_zero():
    t1 = tree('tree1', 0, [stroke('tree1', 1, 10, (0.1, 0.1), (0.5, 0.5), 10)])
    tr = tracking(1000, pointer_events=[mouse(1000, 0.5, 0.5)])
    t2 = tree('tree2', 22000, [stroke('tree2', 1, 22010, (0.2, 0.2), (0.6, 0.6), 10)])
    assert close(extract_features(session('mvp-v1', t1 + tr + t2))['treeSpeedChange'].value, 0.0)


def test_both_zero_speeds_are_unavailable_not_zero():
    t1 = tree('tree1', 0, [stroke('tree1', 1, 10, (0.3, 0.3), (0.3, 0.3), 12)])
    tr = tracking(1000, pointer_events=[mouse(1000, 0.5, 0.5)])
    t2 = tree('tree2', 22000, [stroke('tree2', 1, 22010, (0.3, 0.3), (0.3, 0.3), 12)])
    f = extract_features(session('mvp-v1', t1 + tr + t2))
    assert f['treeSpeedChange'].value is None and f['treeSpeedChange'].reason == 'zero-median-speed'
    assert f['drawSpeedCV'].value is None and f['drawSpeedCV'].reason == 'zero-mean-speed'


def test_stationary_segments_count_as_zero_speed():
    moving = stroke('tree1', 1, 10, (0.1, 0.2), (0.6, 0.2), 10)
    still = stroke('tree1', 2, 600, (0.6, 0.6), (0.6, 0.6), 10)
    s = session('draw-v1', tree('tree1', 0, [moving, still]))
    a, _ = select_last_attempt(s, 'tree1')
    v = tree_velocities(a)
    assert len(v) == 20 and sum(1 for x in v if x == 0) == 10
    assert close(extract_features(s)['drawSpeedCV'].value, 1.0)  # half v, half 0: std/mean = 1


def test_no_bridge_between_strokes():
    s1 = stroke('tree1', 1, 10, (0.1, 0.2), (0.3, 0.2), 10)
    s2 = stroke('tree1', 2, 560, (0.7, 0.8), (0.9, 0.8), 10)  # 50 ms after s1, far away
    s = session('draw-v1', tree('tree1', 0, [s1, s2]))
    a, _ = select_last_attempt(s, 'tree1')
    assert len(tree_velocities(a)) == 20
    assert close(extract_features(s)['drawSpeedCV'].value, 0.0)


def test_no_bridge_across_gap_over_200ms():
    first = stroke('tree1', 1, 10, (0.1, 0.2), (0.3, 0.2), 10)
    second = stroke('tree1', 1, 760, (0.5, 0.5), (0.7, 0.5), 10)  # same stroke id, 250 ms gap
    second[0]['kind'] = 'pointerMove'
    first[-1]['kind'] = 'pointerMove'
    s = session('draw-v1', tree('tree1', 0, [first, second]))
    a, _ = select_last_attempt(s, 'tree1')
    assert len(tree_velocities(a)) == 20
    assert close(extract_features(s)['drawSpeedCV'].value, 0.0)


def test_gap_of_exactly_200ms_is_bridged():
    pts = stroke('tree1', 1, 10, (0.1, 0.2), (0.3, 0.2), 10)
    pts[-1]['kind'] = 'pointerMove'
    tail = {**pts[-1], 'kind': 'pointerUp', 'tMs': pts[-1]['tMs'] + 200, 'x': 0.3}
    s = session('draw-v1', tree('tree1', 0, [pts + [tail]]))
    a, _ = select_last_attempt(s, 'tree1')
    assert len(tree_velocities(a)) == 14  # 10 + 4 stationary grid steps


def test_no_bridge_across_cancel():
    s1 = stroke('tree1', 1, 10, (0.1, 0.2), (0.3, 0.2), 10)
    s1[-1] = {'trialId': 'tree1', 'attempt': 1, 'kind': 'pointerCancel', 'tMs': s1[-1]['tMs'],
              'pointerType': 'mouse', 'strokeId': 1, 'data': {'reason': 'pointer-cancelled'}}
    s2 = stroke('tree1', 2, 520, (0.8, 0.9), (1.0, 0.9), 11)
    s = session('draw-v1', tree('tree1', 0, [s1, s2]))
    a, _ = select_last_attempt(s, 'tree1')
    # stroke 1 has 10 points (9 velocities) before the cancel, stroke 2 has 11
    assert len(tree_velocities(a)) == 9 + 11
    assert extract_features(s)['drawSpeedCV'].value is not None


def test_duplicate_timestamp_keeps_last_point():
    pts = stroke('tree1', 1, 10, (0.1, 0.2), (0.6, 0.2), 10)
    dup = {**pts[3], 'x': 0.9}
    corrected = {**pts[3]}
    s = session('draw-v1', tree('tree1', 0, [pts[:4] + [dup, corrected] + pts[4:]]))
    assert close(extract_features(s)['drawSpeedCV'].value, 0.0)


def test_insufficient_samples():
    s = session('draw-v1', tree('tree1', 0, [stroke('tree1', 1, 10, (0.1, 0.2), (0.6, 0.2), 9)]))
    f = extract_features(s)['drawSpeedCV']
    assert f.value is None and f.reason == 'insufficient-tree1-samples'


def test_last_attempt_invalid_does_not_reuse_earlier_valid():
    s = validate_session(load_example('session-last-invalid.synthetic.json'))
    f = extract_features(s)['drawSpeedCV']
    assert f.value is None and f.reason == 'invalid-tree1-attempt'


def test_retry_uses_last_valid_attempt():
    s = validate_session(load_example('session-retry.synthetic.json'))
    assert close(extract_features(s)['drawSpeedCV'].value, 0.0)


def test_geometry_mismatch_between_trees():
    t1 = tree('tree1', 0, [stroke('tree1', 1, 10, (0.1, 0.1), (0.5, 0.5), 10)])
    tr = tracking(1000, pointer_events=[mouse(1000, 0.5, 0.5)])
    t2 = tree('tree2', 22000, [stroke('tree2', 1, 22010, (0.1, 0.1), (0.5, 0.5), 10)], w=500, h=300)
    f = extract_features(session('mvp-v1', t1 + tr + t2))['treeSpeedChange']
    assert f.value is None and f.reason == 'surface-mismatch'


def test_draw_protocol_has_no_cross_trial_features():
    f = extract_features(validate_session(load_example('session-draw.synthetic.json')))
    assert f['drawSpeedCV'].value is not None
    assert f['treeSpeedChange'].reason == 'not-in-protocol'
    assert f['trackingError'].reason == 'not-in-protocol'


# ---------- tracking ----------

def tracking_session(tr_events, status='incomplete'):
    t1 = tree('tree1', 0, [stroke('tree1', 1, 10, (0.1, 0.1), (0.5, 0.5), 10)])
    return session('mvp-v1', t1 + tr_events, status=status)


def test_pointer_on_target_gives_zero():
    s = tracking_session(tracking(1000, pointer_events=[mouse(1000, 0.5, 0.5)]))
    assert close(extract_features(s)['trackingError'].value, 0.0)


def test_tracking_error_in_diagonal_units():
    # pointer 0.1 to the right of the target: 60 px on a 600x360 surface
    s = tracking_session(tracking(1000, pointer_events=[mouse(1000, 0.6, 0.5)]))
    assert close(extract_features(s)['trackingError'].value, 60 / math.hypot(W, H))


@pytest.mark.parametrize('valid_ticks, defined', [(200, True), (196, False)])
def test_coverage_boundary(valid_ticks, defined):
    first_tick = 400 - valid_ticks
    s = tracking_session(tracking(1000, pointer_events=[mouse(1000 + first_tick * 50, 0.5, 0.5)]))
    f = extract_features(s)['trackingError']
    if defined:
        assert close(f.value, 0.0)
    else:
        assert f.value is None and f.reason == 'insufficient-tracking-coverage'


def test_short_tracking_trial():
    s = tracking_session(tracking(1000, duration=19000, pointer_events=[mouse(1000, 0.5, 0.5)]))
    f = extract_features(s)['trackingError']
    assert f.value is None and f.reason == 'short-tracking-trial'


def test_stale_target_samples_are_not_used():
    # target only rendered during the first second; older than 100 ms afterwards
    s = tracking_session(tracking(1000, pointer_events=[mouse(1000, 0.5, 0.5)], target_until=1000))
    assert extract_features(s)['trackingError'].reason == 'insufficient-tracking-coverage'


def test_pointer_cancel_clears_mouse_position():
    cancel = {'trialId': 'tracking', 'attempt': 1, 'kind': 'pointerCancel', 'tMs': 10000,
              'pointerType': 'mouse', 'data': {'reason': 'pointer-left'}}
    s = tracking_session(tracking(1000, pointer_events=[mouse(1000, 0.5, 0.5), cancel]))
    # valid from 1000 to <10000 = 180 of 400 ticks
    assert extract_features(s)['trackingError'].reason == 'insufficient-tracking-coverage'


def test_touch_counts_only_in_contact():
    def touch(t, kind):
        return {'trialId': 'tracking', 'attempt': 1, 'kind': kind, 'tMs': t, 'x': 0.5, 'y': 0.5, 'pointerType': 'touch'}
    # hover-like touch move without contact, then contact for 9 s only (45% coverage)
    events = [touch(1000, 'pointerMove'), touch(2000, 'pointerDown'), touch(11000, 'pointerUp')]
    s = tracking_session(tracking(1000, pointer_events=events))
    assert extract_features(s)['trackingError'].reason == 'insufficient-tracking-coverage'
    events = [touch(1000, 'pointerDown'), touch(15000, 'pointerUp')]
    s = tracking_session(tracking(1000, pointer_events=events))
    assert close(extract_features(s)['trackingError'].value, 0.0)


def test_uses_recorded_target_not_theoretical_path():
    # A pointer at the theoretical targetAt start (0.25, 0.35) must not count as on target
    # when the recorded target was at (0.5, 0.5).
    s = tracking_session(tracking(1000, pointer_events=[mouse(1000, 0.25, 0.35)]))
    assert extract_features(s)['trackingError'].value > 0


# ---------- fixtures and result shape ----------

def test_complete_fixture_matches_expected_analysis():
    expected = load_example('analysis-unconfigured.synthetic.json')
    result = analyze(validate_session(load_example('session-complete.synthetic.json'))).model_dump(mode='json')
    assert result['sessionId'] == expected['sessionId']
    for name, value in expected['features'].items():
        got = result['features'][name]
        assert got['reason'] == value['reason']
        assert close(got['value'], value['value']), name
    assert result['configVersion'] is None and result['index'] is None
    assert result['flags'] == expected['flags']


def test_incomplete_fixture_returns_available_values_only():
    result = analyze(validate_session(load_example('session-incomplete.synthetic.json')))
    f = result.features
    assert close(f.drawSpeedCV.value, 0.0)
    assert f.treeSpeedChange.value is None and f.treeSpeedChange.reason == 'missing-tree2'
    assert f.trackingError.value is None and f.trackingError.reason == 'missing-tracking'
    assert result.index is None and result.configVersion is None


@pytest.mark.parametrize('name', sorted(p.name for p in EXAMPLES.glob('session-*.synthetic.json')))
def test_every_valid_fixture_analyzes_without_score(name):
    result = analyze(validate_session(load_example(name)))
    assert result.index is None and result.configVersion is None
    assert all(v is None for v in result.flags.model_dump().values())
    for fv in result.features.model_dump().values():
        assert (fv['value'] is None) != (fv['reason'] is None)
