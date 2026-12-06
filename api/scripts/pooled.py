"""Exploratory analysis that pools sessions across surface sizes.

Run from api/:
    .venv/Scripts/python.exe scripts/pooled.py
    .venv/Scripts/python.exe scripts/pooled.py --agents ../demo/private/agent-plan.csv

This is NOT the contract calibration. contracts/features.md compares only
sessions with the same protocol, input mode and exact surface size. Here only
protocol and input mode must match; surface size is ignored. The three
features are already normalized by the surface diagonal (or are scale-free),
so no recorded data is rescaled or changed. The pooling is the limitation and
every report says so.

It uses the same feature code, flag rule and weight formula as app/calibration.py,
never stores anything on the server and never writes a WeightConfig. The index
is not a probability and there is no human/bot threshold.
"""
from __future__ import annotations

import argparse
import csv
import json
import statistics
import sys
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.calibration import (  # noqa: E402
    MIN_AGENT_RUNS, MIN_GROUPS, flag, ineligibility, session_surfaces, weight_from_rates,
)
from app.features import extract_features  # noqa: E402
from app.models import FEATURE_IDS  # noqa: E402
from app.validation import SessionValidationError, validate_session_bytes  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
PRIVATE = ROOT / 'demo' / 'private'
SPLITS = ('reference', 'weighting', 'evaluation')
LABELS = ('human', 'agentNormal', 'agentInformed')
POOLED_NOTE = ('Exploratory: sessions with different surface sizes are pooled. '
               'The contract cohort rule requires an exact surface match; this report does not follow it. '
               'Recorded data is not rescaled; features are diagonal-normalized. '
               'Lab evaluation sample minimums are not enforced; evaluation results are descriptive. '
               'The index is not a probability and does not decide who is human.')


@dataclass
class Row:
    file: str
    group: str
    label: str
    split: str
    session_id: Optional[str] = None
    protocol: Optional[str] = None
    input_mode: Optional[str] = None
    surface: Optional[str] = None
    features: dict = field(default_factory=dict)
    problem: Optional[str] = None


def load_row(path: Path, group: str, label: str, split: str, audited: Optional[bool]) -> Row:
    row = Row(file=path.name, group=group, label=label, split=split)
    if label not in LABELS:
        row.problem = f'Unknown label {label}.'
        return row
    if split not in SPLITS:
        row.problem = f'Unknown split {split}.'
        return row
    if label != 'human' and split == 'reference':
        row.problem = 'Agent sessions never enter the reference split.'
        return row
    if label != 'human' and audited is not True:
        row.problem = 'Agent run has no visual-only audit.'
        return row
    try:
        session = validate_session_bytes(path.read_bytes())
    except OSError as exc:
        row.problem = f'Cannot read file: {exc.strerror}.'
        return row
    except SessionValidationError as exc:
        row.problem = f'Invalid session: {exc}'
        return row
    row.session_id, row.protocol, row.input_mode = session.id, session.protocolId, session.inputMode
    if session.id.startswith('synthetic-'):
        row.problem = 'Synthetic development fixture.'
        return row
    surfaces = sorted(set(session_surfaces(session)))
    row.surface = ', '.join(f'{w:g}x{h:g}' for w, h in surfaces) or None
    features = extract_features(session)
    row.features = {name: features[name].value for name in FEATURE_IDS}
    row.problem = ineligibility(session, features)
    return row


def human_rows(plan: Path, folder: Path) -> list[Row]:
    rows = []
    with plan.open(encoding='utf-8', newline='') as fh:
        for rec in csv.DictReader(fh):
            for name in filter(None, (rec.get('files') or '').split(';')):
                rows.append(load_row(folder / name.strip(), rec['code'], 'human', rec['split'], None))
    return rows


def agent_rows(plan: Path, folder: Path) -> list[Row]:
    rows = []
    with plan.open(encoding='utf-8', newline='') as fh:
        for rec in csv.DictReader(fh):
            name = (rec.get('sessionFile') or '').strip()
            if not name:
                continue
            audited = (rec.get('auditedVisualOnly') or '').strip().lower() == 'true'
            rows.append(load_row(folder / name, rec['groupId'], rec['label'], rec['split'], audited))
    return rows


def input_errors(rows: list[Row]) -> list[str]:
    """Reject duplicate exports and human split leakage before fitting any rules."""
    errors = []
    seen: dict[str, str] = {}
    human_splits: dict[str, set[str]] = {}
    for row in rows:
        if row.session_id is not None:
            if row.session_id in seen:
                errors.append(f'Duplicate session ID {row.session_id}: '
                              f'{seen[row.session_id]} and {row.file}. Each session must appear once.')
            else:
                seen[row.session_id] = row.file
        if row.label == 'human' and row.split in SPLITS:
            human_splits.setdefault(row.group, set()).add(row.split)
    for group, splits in sorted(human_splits.items()):
        if len(splits) > 1:
            errors.append(f'Human group {group} appears in multiple splits: '
                          f'{", ".join(split for split in SPLITS if split in splits)}. '
                          'Each person must remain in one split.')
    return errors


def run(rows: list[Row]) -> dict:
    report: dict = {'note': POOLED_NOTE, 'sessions': [r.__dict__ for r in rows],
                    'errors': input_errors(rows), 'protocol': None, 'inputMode': None,
                    'surfaces': [], 'screenCheck': {}}
    if report['errors']:
        return report
    usable = [r for r in rows if r.problem is None]
    combos = {(r.protocol, r.input_mode) for r in usable}
    # Protocols and input modes are never mixed; only the most common combination is pooled.
    main = max(sorted(combos), key=lambda c: sum((r.protocol, r.input_mode) == c for r in usable)) if combos else (None, None)
    for r in usable:
        if (r.protocol, r.input_mode) != main:
            r.problem = f'Different protocol or input mode ({r.protocol}, {r.input_mode}); not pooled.'
    usable = [r for r in usable if r.problem is None]
    report['protocol'], report['inputMode'] = main
    report['surfaces'] = sorted({r.surface for r in usable if r.surface})
    report['screenCheck'] = screen_check(usable)

    ref = [r for r in usable if r.split == 'reference' and r.label == 'human']
    if len({r.group for r in ref}) < MIN_GROUPS:
        report['errors'].append('Reference needs sessions from at least two different people.')
        return report
    rules = {n: (min(r.features[n] for r in ref), max(r.features[n] for r in ref)) for n in FEATURE_IDS}
    report['rules'] = {n: {'lower': lo, 'upper': hi} for n, (lo, hi) in rules.items()}

    weighting = [r for r in usable if r.split == 'weighting']
    evaluation = [r for r in usable if r.split == 'evaluation']
    report['configs'] = {}
    for phase in ('baseline', 'adapted'):
        weights, counts, problem = fit(weighting, rules, phase)
        if problem:
            report['errors'].append(f'{phase}: {problem}')
            continue
        report['configs'][phase] = {
            'weights': weights, 'counts': counts,
            'evaluation': [assess(r, rules, weights) for r in evaluation],
        }
    return report


def fit(weighting: list[Row], rules: dict, phase: str) -> tuple[dict, dict, Optional[str]]:
    rows = [r for r in weighting if not (phase == 'baseline' and r.label == 'agentInformed')]
    humans = {r.group for r in rows if r.label == 'human'}
    normal = [r for r in rows if r.label == 'agentNormal']
    informed = [r for r in rows if r.label == 'agentInformed']
    if len(humans) < MIN_GROUPS:
        return {}, {}, 'Weighting needs sessions from at least two different people.'
    if len(normal) < MIN_AGENT_RUNS:
        return {}, {}, 'Weighting needs at least two agentNormal sessions.'
    if phase == 'adapted' and len(informed) < MIN_AGENT_RUNS:
        return {}, {}, 'Adapted weighting needs at least two agentInformed sessions.'
    weights, counts = {}, {}
    for n in FEATURE_IDS:
        lo, hi = rules[n]

        def rate(group: list[Row]) -> float:
            return sum(flag(r.features[n], _bounds(lo, hi)) for r in group) / len(group)

        hum = [r for r in rows if r.label == 'human']
        f, nd = rate(hum), rate(normal)
        idd = rate(informed) if phase == 'adapted' else None
        weights[n] = weight_from_rates(nd, f, idd)
        counts[n] = {'humanFlagRate': f, 'normalFlagRate': nd, 'informedFlagRate': idd}
    return weights, counts, None


def assess(r: Row, rules: dict, weights: dict) -> dict:
    flags = {n: flag(r.features[n], _bounds(*rules[n])) for n in FEATURE_IDS}
    return {'file': r.file, 'group': r.group, 'label': r.label, 'surface': r.surface,
            'flags': flags, 'index': float(sum(weights[n] for n in FEATURE_IDS if flags[n]))}


class _bounds:
    """Duck-typed stand-in for models.Bounds so the shared flag() rule is reused."""

    def __init__(self, lower: float, upper: float):
        self.lower, self.upper = lower, upper


def screen_check(usable: list[Row]) -> dict:
    """Human feature medians per surface size, all splits. Descriptive only."""
    out: dict = {}
    for surface in sorted({r.surface for r in usable if r.label == 'human'}):
        group = [r for r in usable if r.label == 'human' and r.surface == surface]
        out[surface] = {'sessions': len(group), 'people': len({r.group for r in group}),
                        **{n: statistics.median(r.features[n] for r in group) for n in FEATURE_IDS}}
    return out


def print_report(report: dict) -> None:
    print(report['note'])
    print(f"Protocol {report['protocol']}, input {report['inputMode']}, surfaces: {', '.join(report['surfaces'])}")
    skipped = [s for s in report['sessions'] if s['problem']]
    print(f"Sessions: {len(report['sessions'])}, not used: {len(skipped)}")
    for s in skipped:
        print(f"  {s['file']} ({s['group']}, {s['label']}): {s['problem']}")
    print('\nHuman medians per surface (descriptive):')
    for surface, m in report['screenCheck'].items():
        vals = '  '.join(f'{n}={m[n]:.4f}' for n in FEATURE_IDS)
        print(f"  {surface}: {m['people']} people, {m['sessions']} sessions  {vals}")
    if 'rules' in report:
        print('\nReference bounds:')
        for n, b in report['rules'].items():
            print(f"  {n}: [{b['lower']:.4f}, {b['upper']:.4f}]")
    for phase, cfg in report.get('configs', {}).items():
        print(f'\n{phase} weights: ' + ', '.join(f'{n}={w:.3f}' for n, w in cfg['weights'].items()))
        for e in cfg['evaluation']:
            print(f"  {e['file']:<28} {e['label']:<14} {e['surface']:<20} index {e['index']:.3f}")
    for err in report['errors']:
        print(f'Not computed: {err}')


def main(argv: Optional[list[str]] = None) -> int:
    p = argparse.ArgumentParser(description='Exploratory analysis pooled across surface sizes.')
    p.add_argument('--humans', type=Path, default=PRIVATE / 'participants-plan.csv')
    p.add_argument('--human-folder', type=Path, default=PRIVATE / 'exports' / 'humans')
    p.add_argument('--agents', type=Path, help='CSV with groupId,label,split,sessionFile,auditedVisualOnly')
    p.add_argument('--agent-folder', type=Path, default=PRIVATE / 'exports' / 'agent')
    p.add_argument('--out', type=Path, default=PRIVATE / 'reports')
    args = p.parse_args(argv)
    rows = human_rows(args.humans, args.human_folder)
    if args.agents:
        rows += agent_rows(args.agents, args.agent_folder)
    report = run(rows)
    print_report(report)
    args.out.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    dest = args.out / f'pooled-{stamp}.json'
    dest.write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(f'\nSaved {dest}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
