"""Deterministic pilot features from contracts/features.md.

This is the only implementation of the numerical rules. It never reads a
human/agent label, never turns missing data into a value and never produces
a probability.
"""
from __future__ import annotations

import math
import statistics
from dataclasses import dataclass
from typing import Optional

from .models import PROTOCOL_TRIALS, FeatureValue, Session, TrialEvent

GRID_MS = 50.0
MAX_GAP_MS = 200.0
MIN_VELOCITIES = 10
TARGET_MAX_AGE_MS = 100.0
MIN_TRACKING_MS = 20000.0
MIN_COVERAGE = 0.5
POINT_KINDS = ('pointerDown', 'pointerMove', 'pointerUp')


@dataclass(frozen=True)
class Attempt:
    events: list[TrialEvent]
    start: TrialEvent
    end: TrialEvent

    @property
    def width(self) -> float:
        return float(self.start.data['width'])

    @property
    def height(self) -> float:
        return float(self.start.data['height'])


def select_last_attempt(session: Session, trial: str) -> tuple[Optional[Attempt], Optional[str]]:
    """Return the last attempt of a trial if it ended validly, else (None, reason).

    An invalid last attempt never falls back to an earlier valid attempt.
    """
    trial_events = [e for e in session.events if e.trialId == trial]
    if not trial_events:
        return None, f'missing-{trial}'
    last = max(e.attempt for e in trial_events)
    events = [e for e in trial_events if e.attempt == last]
    start = next((e for e in events if e.kind == 'trialStart'), None)
    end = next((e for e in events if e.kind == 'trialEnd'), None)
    if start is None or end is None:
        return None, f'unfinished-{trial}-attempt'
    if not (end.data and end.data.get('valid') is True):
        return None, f'invalid-{trial}-attempt'
    return Attempt(events=events, start=start, end=end), None


def _diag_distance(x0: float, y0: float, x1: float, y1: float, w: float, h: float) -> float:
    return math.hypot((x1 - x0) * w, (y1 - y0) * h) / math.hypot(w, h)


def _runs_for_attempt(attempt: Attempt) -> list[list[tuple[float, float, float]]]:
    """Split pointer points into interpolation runs.

    Runs never join different strokes, never cross a pointerCancel and break
    at gaps larger than 200 ms. Duplicate timestamps keep the last point.
    """
    by_stroke: dict[int, list[TrialEvent]] = {}
    order: list[int] = []
    for event in attempt.events:
        if event.strokeId is None or event.kind not in POINT_KINDS + ('pointerCancel',):
            continue
        if event.strokeId not in by_stroke:
            by_stroke[event.strokeId] = []
            order.append(event.strokeId)
        by_stroke[event.strokeId].append(event)

    runs: list[list[tuple[float, float, float]]] = []
    for stroke_id in order:
        current: list[tuple[float, float, float]] = []
        for event in by_stroke[stroke_id]:
            if event.kind == 'pointerCancel':
                if current:
                    runs.append(current)
                current = []
                continue
            point = (float(event.tMs), float(event.x), float(event.y))
            if current and point[0] == current[-1][0]:
                current[-1] = point
            elif current and point[0] - current[-1][0] > MAX_GAP_MS:
                runs.append(current)
                current = [point]
            else:
                current.append(point)
        if current:
            runs.append(current)
    return runs


def _interpolate(run: list[tuple[float, float, float]], t: float, hint: int) -> tuple[float, float, int]:
    i = hint
    while i + 1 < len(run) and run[i + 1][0] < t:
        i += 1
    if i + 1 >= len(run):
        return run[-1][1], run[-1][2], i
    t0, x0, y0 = run[i]
    t1, x1, y1 = run[i + 1]
    if t1 == t0:
        return x1, y1, i
    a = (t - t0) / (t1 - t0)
    a = min(1.0, max(0.0, a))
    return x0 + a * (x1 - x0), y0 + a * (y1 - y0), i


def tree_velocities(attempt: Attempt) -> list[float]:
    """Velocities in surface diagonals per second on a 50 ms grid within each run."""
    w, h = attempt.width, attempt.height
    velocities: list[float] = []
    for run in _runs_for_attempt(attempt):
        t_start, t_end = run[0][0], run[-1][0]
        steps = int(math.floor((t_end - t_start) / GRID_MS + 1e-9))
        if steps < 1:
            continue
        hint = 0
        prev = None
        for k in range(steps + 1):
            x, y, hint = _interpolate(run, t_start + k * GRID_MS, hint)
            if prev is not None:
                velocities.append(_diag_distance(prev[0], prev[1], x, y, w, h) / (GRID_MS / 1000.0))
            prev = (x, y)
    return velocities


def _tree_speeds(session: Session, trial: str) -> tuple[Optional[Attempt], Optional[list[float]], Optional[str]]:
    attempt, reason = select_last_attempt(session, trial)
    if attempt is None:
        return None, None, reason
    velocities = tree_velocities(attempt)
    if len(velocities) < MIN_VELOCITIES:
        return attempt, None, f'insufficient-{trial}-samples'
    return attempt, velocities, None


def draw_speed_cv(session: Session) -> FeatureValue:
    _, velocities, reason = _tree_speeds(session, 'tree1')
    if velocities is None:
        return FeatureValue.missing(reason)
    mean = statistics.fmean(velocities)
    if mean == 0:
        return FeatureValue.missing('zero-mean-speed')
    return FeatureValue.ok(statistics.pstdev(velocities) / mean)


def tree_speed_change(session: Session) -> FeatureValue:
    if 'tree2' not in PROTOCOL_TRIALS[session.protocolId]:
        return FeatureValue.missing('not-in-protocol')
    a1, v1, r1 = _tree_speeds(session, 'tree1')
    if v1 is None:
        return FeatureValue.missing(r1)
    a2, v2, r2 = _tree_speeds(session, 'tree2')
    if v2 is None:
        return FeatureValue.missing(r2)
    if (a1.width, a1.height) != (a2.width, a2.height):
        return FeatureValue.missing('surface-mismatch')
    m1, m2 = statistics.median(v1), statistics.median(v2)
    denominator = (m1 + m2) / 2
    if denominator == 0:
        return FeatureValue.missing('zero-median-speed')
    return FeatureValue.ok(abs(m1 - m2) / denominator)


def tracking_error(session: Session) -> FeatureValue:
    if 'tracking' not in PROTOCOL_TRIALS[session.protocolId]:
        return FeatureValue.missing('not-in-protocol')
    attempt, reason = select_last_attempt(session, 'tracking')
    if attempt is None:
        return FeatureValue.missing(reason)
    start, end = float(attempt.start.tMs), float(attempt.end.tMs)
    if end - start < MIN_TRACKING_MS:
        return FeatureValue.missing('short-tracking-trial')
    w, h = attempt.width, attempt.height

    events = attempt.events
    position = 0
    target: Optional[tuple[float, float, float]] = None
    pointer: Optional[tuple[float, float]] = None
    in_contact = False
    distances: list[float] = []
    ticks = 0
    k = 0
    while True:
        tick = start + k * GRID_MS
        if tick >= end:
            break
        k += 1
        ticks += 1
        while position < len(events) and events[position].tMs <= tick:
            event = events[position]
            position += 1
            if event.kind == 'targetSample':
                target = (float(event.tMs), float(event.x), float(event.y))
            elif event.kind == 'pointerCancel':
                pointer, in_contact = None, False
            elif event.kind in POINT_KINDS:
                xy = (float(event.x), float(event.y))
                if event.pointerType == 'mouse':
                    pointer = xy
                elif event.kind == 'pointerDown':
                    pointer, in_contact = xy, True
                elif event.kind == 'pointerMove':
                    if in_contact:
                        pointer = xy
                else:  # touch/pen pointerUp ends contact
                    pointer, in_contact = None, False
        if target is None or pointer is None or tick - target[0] > TARGET_MAX_AGE_MS:
            continue
        distances.append(_diag_distance(pointer[0], pointer[1], target[1], target[2], w, h))

    if ticks == 0 or len(distances) / ticks < MIN_COVERAGE:
        return FeatureValue.missing('insufficient-tracking-coverage')
    return FeatureValue.ok(statistics.median(distances))


def extract_features(session: Session) -> dict[str, FeatureValue]:
    return {
        'drawSpeedCV': draw_speed_cv(session),
        'treeSpeedChange': tree_speed_change(session),
        'trackingError': tracking_error(session),
    }
