"""Builds complete mvp-v1 sessions with chosen feature values.

Unit-test inputs only. IDs never start with 'synthetic-' because the lab
endpoints reject that prefix; these sessions still are not recordings and
never leave the test suite.
"""
import math

from app.validation import validate_session

W, H = 600, 360
DIAG = math.hypot(W, H)
STEP_MS = 50
VELOCITIES = 12  # even, so the median of an alternating sequence equals its mean


def _tree(trial, t0, speeds, sid=1):
    """Horizontal stroke whose 50 ms grid velocities are `speeds` (diagonals per second)."""
    events = [{'trialId': trial, 'attempt': 1, 'kind': 'trialStart', 'tMs': t0, 'data': {'width': W, 'height': H}}]
    x, t = 0.02, t0 + 10
    points = [(t, x)]
    for v in speeds:
        x += v * (STEP_MS / 1000) * DIAG / W
        t += STEP_MS
        points.append((t, x))
    assert x <= 1, 'stroke leaves the surface; use smaller speeds'
    for i, (pt, px) in enumerate(points):
        kind = 'pointerDown' if i == 0 else ('pointerUp' if i == len(points) - 1 else 'pointerMove')
        events.append({'trialId': trial, 'attempt': 1, 'kind': kind, 'tMs': pt, 'x': px, 'y': 0.5,
                       'pointerType': 'mouse', 'strokeId': sid})
    events.append({'trialId': trial, 'attempt': 1, 'kind': 'trialEnd', 'tMs': points[-1][0] + 10,
                   'data': {'valid': True, 'reason': None}})
    return events


def _tracking(t0, error):
    dx = error * DIAG / W
    events = [{'trialId': 'tracking', 'attempt': 1, 'kind': 'trialStart', 'tMs': t0, 'data': {'width': W, 'height': H}},
              {'trialId': 'tracking', 'attempt': 1, 'kind': 'pointerMove', 'tMs': t0, 'x': 0.5 + dx, 'y': 0.5,
               'pointerType': 'mouse'}]
    for k in range(400):
        events.append({'trialId': 'tracking', 'attempt': 1, 'kind': 'targetSample', 'tMs': t0 + k * 50,
                       'x': 0.5, 'y': 0.5, 'data': {'elapsedMs': k * 50}})
    events.append({'trialId': 'tracking', 'attempt': 1, 'kind': 'trialEnd', 'tMs': t0 + 20000,
                   'data': {'valid': True, 'reason': None}})
    return events


def make_session(session_id, cv, change, error, mean_speed=0.5, short_tree1=False, as_dict=False):
    """Session with drawSpeedCV=cv, treeSpeedChange=change, trackingError=error (within float tolerance)."""
    a, b = mean_speed * (1 + cv), mean_speed * (1 - cv)
    tree1_speeds = [a, b] * (VELOCITIES // 2)
    if short_tree1:
        tree1_speeds = tree1_speeds[:4]  # too few velocities: drawSpeedCV becomes unavailable
    m2 = mean_speed * (2 + change) / (2 - change)  # tree2 faster by the requested relative change
    events = _tree('tree1', 0, tree1_speeds) + _tracking(2000, error) + _tree('tree2', 23000, [m2] * VELOCITIES)
    payload = {
        'schemaVersion': 1, 'id': session_id, 'createdAt': '2026-12-05T12:00:00Z', 'protocolId': 'mvp-v1',
        'challengeSeed': 3, 'inputMode': 'mouse', 'viewport': {'width': 1280, 'height': 800, 'dpr': 1},
        'gazeStatus': 'disabled', 'events': events, 'status': 'complete',
    }
    return payload if as_dict else validate_session(payload)
