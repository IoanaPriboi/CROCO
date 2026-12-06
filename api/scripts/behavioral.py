"""Read existing CSV plans or a local Lab database; write a NEW private v3 report."""
from __future__ import annotations
import argparse
import csv
from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3
import sys
import uuid

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.behavioral import build_report
from app.behavioral_features import extract_behavioral
from app.models import LabMetadata, LabSession
from app.validation import validate_session_bytes

PRIVATE = Path(__file__).resolve().parents[2] / 'demo' / 'private'


def read_database(path: Path) -> list[LabSession]:
    """Read-only connection, no migration, write, token or server request."""
    with sqlite3.connect(path.resolve().as_uri() + '?mode=ro', uri=True) as db:
        db.row_factory = sqlite3.Row
        records = db.execute('SELECT s.canonical_json, m.* FROM sessions s JOIN lab_metadata m '
                             'ON m.session_id=s.id ORDER BY s.id').fetchall()
    return [LabSession(session=validate_session_bytes(r['canonical_json'].encode('utf-8')),
        metadata=LabMetadata(participantGroupId=r['participant_group_id'], label=r['label'], split=r['split'],
            auditedVisualOnly=None if r['audited_visual_only'] is None else bool(r['audited_visual_only'])))
            for r in records]


def read_plans(humans: Path, human_folder: Path, agents: Path, agent_folder: Path) -> list[LabSession]:
    result = []
    for path, folder, human in [(humans, human_folder, True), (agents, agent_folder, False)]:
        with path.open(encoding='utf-8-sig', newline='') as stream:
            for rec in csv.DictReader(stream):
                names = rec['files'].split(';') if human else [rec['sessionFile']]
                for name in filter(None, (n.strip() for n in names)):
                    meta = LabMetadata(participantGroupId=rec['code'] if human else rec['groupId'],
                        label='human' if human else rec['label'], split=rec['split'],
                        auditedVisualOnly=None if human else rec.get('auditedVisualOnly', '').strip().lower() == 'true')
                    result.append(LabSession(session=validate_session_bytes((folder / name).read_bytes()), metadata=meta))
    return result


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description='Exploratory behavioral index v3; never changes the legacy calibration.')
    inputs = parser.add_mutually_exclusive_group()
    inputs.add_argument('--database', type=Path, help='Read existing Lab labels and splits from SQLite without modifying it.')
    inputs.add_argument('--describe-only', type=Path, nargs='+', help='Extract factors only, without labels or fitted scores.')
    inputs.add_argument('--humans', type=Path, help='Existing human plan CSV; use with --agents.')
    parser.add_argument('--human-folder', type=Path, default=PRIVATE / 'exports' / 'humans')
    parser.add_argument('--agents', type=Path)
    parser.add_argument('--agent-folder', type=Path, default=PRIVATE / 'exports' / 'agent')
    parser.add_argument('--pool-surfaces', action='store_true', help='Explicitly pool surface sizes for exploratory analysis.')
    parser.add_argument('--out', type=Path, default=PRIVATE / 'reports' / 'behavioral-v3')
    args = parser.parse_args(argv)
    if args.describe_only:
        sessions = []
        for path in args.describe_only:
            session = validate_session_bytes(path.read_bytes())
            sessions.append({'file': path.name, 'sessionId': session.id,
                'protocolId': session.protocolId, 'status': session.status,
                'features': {n: v.model_dump(mode='json') for n, v in extract_behavioral(session).items()}})
        data = {'analysisVersion': 'behavioral-index-v3', 'descriptiveOnly': True, 'sessions': sessions}
        print(f'Extracted factors from {len(sessions)} exports. No labels, splits or scores were invented.')
    else:
        if args.database:
            items = read_database(args.database)
        elif args.humans and args.agents:
            items = read_plans(args.humans, args.human_folder, args.agents, args.agent_folder)
        else:
            parser.error('Choose --database, --describe-only, or both --humans and --agents.')
        if not items:
            parser.error('No labeled sessions found. Assign operator metadata before fitting.')
        report = build_report(items, pool_surfaces=args.pool_surfaces)
        data = report.model_dump(mode='json')
        for note in report.notes: print(note)
        print(f'Sessions: {len(items)}; evaluation sessions: {len(report.evaluation)}.')
        for name, rule in report.factors.items():
            print(f'{name}: retained={rule.retained}, reason={rule.reason}, redundantWith={rule.redundantWith}')
        for phase, families in report.phases.items():
            print(phase + ': ' + ', '.join(f'{name}={cal.weight}' for name, cal in families.items()))
        for result in report.evaluation:
            print(result.sessionId + ': ' + ', '.join(f'{phase}={score.index} [{score.lowerBound}, {score.upperBound}]'
                                                     for phase, score in result.results.items()))
    args.out.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    dest = args.out / f'behavioral-v3-{stamp}-{uuid.uuid4().hex[:8]}.json'
    with dest.open('x', encoding='utf-8') as stream:
        json.dump(data, stream, indent=2, allow_nan=False)
    print(f'Saved new report: {dest}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
