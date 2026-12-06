"""Exploratory analysis with more features than the contract's three.

Run from api/:
    .venv/Scripts/python.exe scripts/extended.py --agents ../demo/private/agent-plan-v3-all.csv

Hackathon extension requested by Gabi after the frozen three-feature analysis
(pooled.py). The candidate list below was fixed from the reason each feature
could differ for a screenshot-driven agent, before any of their values were
computed. It was chosen after the three-feature results were seen, so it is
exploratory and is reported next to them, never in place of them.

Same method as pooled.py: human reference range [min, max] per feature, flag
outside it, weight = max(0, D - F) / K with K the number of candidates, index =
sum of weights of flagged features. Weights come from the weighting split only.
A missing feature is never flagged and adds nothing to the index; it never
counts as evidence of an agent. Not a probability, no human/bot threshold.
"""
from __future__ import annotations

import argparse
import csv
import json
import math
import statistics
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.calibration import MIN_AGENT_RUNS, MIN_GROUPS, session_surfaces  # noqa: E402
from app.drawing_analysis import describe_drawing  # noqa: E402
from app.features import extract_features, select_last_attempt  # noqa: E402
from app.validation import validate_session_bytes  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
PRIVATE = ROOT / 'demo' / 'private'
NOTE = ('Exploratory extension: features beyond the contract were chosen after the three-feature results '
        'were seen. Surface sizes are pooled. A missing feature is never flagged. '
        'The index is not a probability and does not decide who is human.')

# name -> (source, reason it may differ for a screenshot agent). Fixed before computing values.
CANDIDATES = {
    'drawSpeedCV': ('contract', 'pointer speed variation while drawing'),
    'treeSpeedChange': ('contract', 'speed difference between the two trees'),
    'trackingError': ('contract', 'distance from the moving dot'),
    'medianStraightness': ('drawing, mean of both trees', 'harness moves the pointer in linear steps'),
    'directionEntropy': ('drawing, mean of both trees', 'few distinct headings with linear segments'),
    'medianTurnAngleRad': ('drawing, mean of both trees', 'sharp corners between linear segments'),
    'medianPauseMs': ('drawing, mean of both trees', 'model latency between strokes'),
    'initialDelayMs': ('drawing, mean of both trees', 'model latency before the first stroke'),
    'shapeDistance': ('drawing comparison', 'how different the two trees are'),
    'textKeyIntervalMs': ('text events', 'synthetic typing delivers keys milliseconds apart'),
    'jumpReacquireMs': ('tracking events', 'time to come back near the dot after it jumps'),
}
K = len(CANDIDATES)
TREE_METRICS = ('medianStraightness', 'directionEntropy', 'medianTurnAngleRad', 'medianPauseMs', 'initialDelayMs')
REACQUIRE_DIAG = 0.05     # back within 5% of the surface diagonal
REACQUIRE_WINDOW_MS = 5000.0  # not back within 5 s is recorded as 5000 (observed, right-censored)


def text_key_interval(session) -> Optional[float]:
    """Median ms between consecutive insertions in the last text attempt; None with fewer than 3 insertions."""
    events = [e for e in session.events if e.trialId == 'text']
    if not events:
        return None
    last = max(e.attempt for e in events)
    times = [e.tMs for e in events if e.attempt == last and e.kind == 'textEdit'
             and not (e.data or {}).get('isDeletion')]
    if len(times) < 3:
        return None
    return statistics.median(b - a for a, b in zip(times, times[1:]))


def jump_reacquire(session) -> Optional[float]:
    """Median ms after each target jump until the pointer is within REACQUIRE_DIAG of the shown target."""
    attempt, _ = select_last_attempt(session, 'tracking')
    if attempt is None:
        return None
    w, h = attempt.width, attempt.height
    diag = math.hypot(w, h)
    events = attempt.events
    targets = [(e.tMs, e.x, e.y) for e in events if e.kind == 'targetSample' and e.x is not None]
    pointers = [(e.tMs, e.x, e.y) for e in events if e.kind == 'pointerMove' and e.x is not None]
    jumps = [e.tMs for e in events if e.kind == 'targetJump']
    if not jumps or not targets or not pointers:
        return None
    out = []
    for t0 in jumps:
        found = None
        ti = 0
        for (tp, px, py) in pointers:
            if tp < t0:
                continue
            if tp - t0 > REACQUIRE_WINDOW_MS:
                break
            while ti + 1 < len(targets) and targets[ti + 1][0] <= tp:
                ti += 1
            tt, tx, ty = targets[ti]
            if tt < t0:
                continue
            d = math.hypot((px - tx) * w, (py - ty) * h) / diag
            if d <= REACQUIRE_DIAG:
                found = tp - t0
                break
        out.append(found if found is not None else REACQUIRE_WINDOW_MS)
    return statistics.median(out)


def features_of(session) -> dict[str, Optional[float]]:
    base = extract_features(session)
    out = {n: base[n].value for n in ('drawSpeedCV', 'treeSpeedChange', 'trackingError')}
    report = describe_drawing(session)
    for m in TREE_METRICS:
        vals = [report.trees[t].metrics[m].value for t in ('tree1', 'tree2')]
        out[m] = None if any(v is None for v in vals) else (vals[0] + vals[1]) / 2
    out['shapeDistance'] = report.comparison['shapeDistance'].value
    out['textKeyIntervalMs'] = text_key_interval(session)
    out['jumpReacquireMs'] = jump_reacquire(session)
    return out


def load(plan_humans: Path, human_folder: Path, plan_agents: Optional[Path], agent_folder: Path) -> list[dict]:
    rows = []
    with plan_humans.open(encoding='utf-8', newline='') as fh:
        for rec in csv.DictReader(fh):
            for name in filter(None, (rec.get('files') or '').split(';')):
                rows.append({'file': name.strip(), 'path': human_folder / name.strip(), 'group': rec['code'],
                             'label': 'human', 'split': rec['split']})
    if plan_agents:
        with plan_agents.open(encoding='utf-8', newline='') as fh:
            for rec in csv.DictReader(fh):
                if (rec.get('auditedVisualOnly') or '').strip().lower() != 'true' or rec['split'] == 'reference':
                    continue
                name = rec['sessionFile'].strip()
                rows.append({'file': Path(name).name, 'path': agent_folder / name, 'group': rec['groupId'],
                             'label': rec['label'], 'split': rec['split']})
    for r in rows:
        session = validate_session_bytes(r.pop('path').read_bytes())
        r['sessionId'] = session.id
        r['protocol'] = session.protocolId
        r['complete'] = session.status == 'complete'
        r['surface'] = ', '.join(f'{w:g}x{h:g}' for w, h in sorted(set(session_surfaces(session))))
        r['features'] = features_of(session)
    return rows


def flagged(v: Optional[float], bounds: tuple[float, float]) -> Optional[bool]:
    return None if v is None else (v < bounds[0] or v > bounds[1])


def run(rows: list[dict]) -> dict:
    rows = [r for r in rows if r['complete']]
    report = {'note': NOTE, 'candidates': {n: {'source': s, 'reason': why} for n, (s, why) in CANDIDATES.items()},
              'sessions': rows, 'errors': []}
    ref = [r for r in rows if r['split'] == 'reference' and r['label'] == 'human']
    if len({r['group'] for r in ref}) < MIN_GROUPS:
        report['errors'].append('Reference needs sessions from at least two different people.')
        return report
    bounds = {}
    for n in CANDIDATES:
        vals = [r['features'][n] for r in ref if r['features'][n] is not None]
        bounds[n] = (min(vals), max(vals)) if len(vals) >= 2 else None
    report['rules'] = {n: (None if b is None else {'lower': b[0], 'upper': b[1]}) for n, b in bounds.items()}
    weighting = [r for r in rows if r['split'] == 'weighting']
    evaluation = [r for r in rows if r['split'] == 'evaluation']
    report['configs'] = {}
    for phase in ('baseline', 'adapted'):
        use = [r for r in weighting if not (phase == 'baseline' and r['label'] == 'agentInformed')]
        if len({r['group'] for r in use if r['label'] == 'human'}) < MIN_GROUPS or \
                sum(r['label'] == 'agentNormal' for r in use) < MIN_AGENT_RUNS or \
                (phase == 'adapted' and sum(r['label'] == 'agentInformed' for r in use) < MIN_AGENT_RUNS):
            report['errors'].append(f'{phase}: not enough weighting data.')
            continue
        weights, rates = {}, {}
        for n, b in bounds.items():
            def rate(label):
                fl = [flagged(r['features'][n], b) for r in use if r['label'] == label]
                fl = [f for f in fl if f is not None]
                return (sum(fl) / len(fl)) if fl else None
            f, nd = rate('human'), rate('agentNormal')
            idd = rate('agentInformed') if phase == 'adapted' else None
            if b is None or f is None or nd is None or (phase == 'adapted' and idd is None):
                weights[n], rates[n] = 0.0, {'note': 'not enough valid values'}
                continue
            d = nd if idd is None else (nd + idd) / 2
            weights[n] = max(0.0, d - f) / K
            rates[n] = {'humanFlagRate': f, 'normalFlagRate': nd, 'informedFlagRate': idd}
        evals = []
        for r in evaluation:
            flags = {n: (flagged(r['features'][n], bounds[n]) if bounds[n] else None) for n in CANDIDATES}
            evals.append({'file': r['file'], 'label': r['label'], 'surface': r['surface'], 'flags': flags,
                          'missing': [n for n, v in flags.items() if v is None],
                          'index': sum(weights[n] for n, v in flags.items() if v)})
        report['configs'][phase] = {'weights': weights, 'rates': rates, 'maximum': sum(weights.values()),
                                    'evaluation': evals}
    return report


def print_report(report: dict) -> None:
    print(report['note'])
    for e in report['errors']:
        print('Not computed:', e)
    if 'rules' not in report:
        return
    print('\nHuman reference range:')
    for n, b in report['rules'].items():
        print(f'  {n:<20} ' + ('not enough values' if b is None else f"[{b['lower']:.4g}, {b['upper']:.4g}]"))
    for phase, cfg in report['configs'].items():
        print(f"\n{phase}: maximum {cfg['maximum']:.3f}")
        for n, w in cfg['weights'].items():
            if w:
                print(f'  weight {n:<20} {w:.3f}')
        for e in sorted(cfg['evaluation'], key=lambda e: -e['index']):
            miss = f"  missing: {', '.join(e['missing'])}" if e['missing'] else ''
            print(f"  {e['file']:<26} {e['label']:<14} index {e['index']:.3f}{miss}")


def main(argv: Optional[list[str]] = None) -> int:
    p = argparse.ArgumentParser(description='Exploratory analysis with extended features.')
    p.add_argument('--humans', type=Path, default=PRIVATE / 'participants-plan.csv')
    p.add_argument('--human-folder', type=Path, default=PRIVATE / 'exports' / 'humans')
    p.add_argument('--agents', type=Path)
    p.add_argument('--agent-folder', type=Path, default=PRIVATE / 'exports' / 'agent')
    p.add_argument('--out', type=Path, default=PRIVATE / 'reports' / 'extended')
    args = p.parse_args(argv)
    report = run(load(args.humans, args.human_folder, args.agents, args.agent_folder))
    print_report(report)
    args.out.mkdir(parents=True, exist_ok=True)
    dest = args.out / f"extended-{datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')}.json"
    dest.write_text(json.dumps(report, indent=2, default=str), encoding='utf-8')
    print(f'\nSaved {dest}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
