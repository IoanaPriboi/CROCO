"""Operator tools for data collection: check exports, upload them, back up SQLite.

Run from api/ with the project venv:

    .venv/Scripts/python.exe scripts/collect.py check ../demo/private/exports
    .venv/Scripts/python.exe scripts/collect.py upload ../demo/private/exports
    .venv/Scripts/python.exe scripts/collect.py backup

check and backup never change data. upload sends each valid export with
PUT /api/sessions/{id}, the same request the app makes, so a repeated file is
accepted again and a different file with the same id is reported as a conflict.
Lab metadata (person code, label, split) is still set by the operator in Lab.
Nothing here labels sessions or reads labels.
"""
from __future__ import annotations

import argparse
import sqlite3
import sys
import urllib.error
import urllib.request
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

API_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(API_ROOT))

from app.calibration import cohort_of, ineligibility  # noqa: E402
from app.features import extract_features  # noqa: E402
from app.models import FEATURE_IDS  # noqa: E402
from app.storage import resolve_db_path  # noqa: E402
from app.validation import SessionValidationError, parse_json_bytes, validate_session  # noqa: E402

DEFAULT_URL = 'http://127.0.0.1:8000'
DEFAULT_BACKUP_DIR = API_ROOT.parent / 'demo' / 'private' / 'backups'


@dataclass
class Report:
    path: Path
    session_id: Optional[str] = None
    protocol: Optional[str] = None
    input_mode: Optional[str] = None
    status: Optional[str] = None
    cohort: Optional[str] = None
    features: Optional[dict] = None
    problem: Optional[str] = None  # why the session cannot enter fitting; None means eligible
    error: Optional[str] = None  # the file is not a valid session
    raw: Optional[bytes] = None

    @property
    def valid(self) -> bool:
        return self.error is None


def check_file(path: Path) -> Report:
    report = Report(path=path)
    try:
        report.raw = path.read_bytes()
        session = validate_session(parse_json_bytes(report.raw))
    except SessionValidationError as exc:
        report.error = f'{exc.code}: {exc}'
        return report
    except (OSError, ValueError) as exc:
        report.error = f'unreadable: {exc}'
        return report
    features = extract_features(session)
    cohort = cohort_of(session)
    report.session_id = session.id
    report.protocol = session.protocolId
    report.input_mode = session.inputMode
    report.status = session.status
    report.cohort = cohort.describe() if cohort else None
    report.features = {name: features[name].value for name in FEATURE_IDS}
    report.problem = ineligibility(session, features)
    if session.id.startswith('synthetic-'):
        report.problem = 'Synthetic development fixture, never experiment data.'
    return report


def check_folder(folder: Path) -> list[Report]:
    return [check_file(p) for p in sorted(folder.rglob('*.json'))]


def _fmt(value: Optional[float]) -> str:
    return 'missing' if value is None else f'{value:.4f}'


def print_reports(reports: list[Report]) -> None:
    if not reports:
        print('No .json files found.')
        return
    for r in reports:
        print(f'{r.path.name}')
        if not r.valid:
            print(f'  INVALID  {r.error}')
            continue
        values = ', '.join(f'{name}={_fmt(v)}' for name, v in r.features.items())
        print(f'  id {r.session_id}  status {r.status}  cohort {r.cohort or "mixed surface sizes"}')
        print(f'  {values}')
        print(f'  {"usable for calibration" if r.problem is None else "not usable: " + r.problem}')

    ids = Counter(r.session_id for r in reports if r.valid)
    cohorts = Counter(r.cohort for r in reports if r.valid and r.problem is None)
    print()
    print(f'{len(reports)} files, {sum(r.valid for r in reports)} valid, '
          f'{sum(r.valid and r.problem is None for r in reports)} usable for calibration.')
    for session_id, n in ids.items():
        if n > 1:
            print(f'Warning: session {session_id} appears in {n} files.')
    if len(cohorts) > 1:
        print('Warning: usable sessions belong to different cohorts and cannot be calibrated together:')
    for cohort, n in cohorts.most_common():
        print(f'  {n} usable in cohort {cohort}')


def upload(reports: list[Report], base_url: str) -> int:
    """PUT every valid export. Returns the number of failures."""
    failures = 0
    for r in reports:
        if not r.valid:
            print(f'{r.path.name}: skipped, {r.error}')
            failures += 1
            continue
        request = urllib.request.Request(
            f'{base_url.rstrip("/")}/api/sessions/{r.session_id}', data=r.raw, method='PUT',
            headers={'Content-Type': 'application/json'})
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                print(f'{r.path.name}: saved ({response.status})')
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode('utf-8', 'replace')[:300]
            print(f'{r.path.name}: HTTP {exc.code} {detail}')
            failures += 1
        except urllib.error.URLError as exc:
            print(f'{r.path.name}: server not reachable at {base_url} ({exc.reason})')
            return failures + 1
    return failures


def backup(db_path: Path, dest_dir: Path) -> Path:
    """Consistent copy through the SQLite backup API; safe while the server runs."""
    if not db_path.exists():
        raise FileNotFoundError(f'Database not found: {db_path}')
    dest_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    target = dest_dir / f'{db_path.stem}-{stamp}.sqlite3'
    source = sqlite3.connect(f'file:{db_path}?mode=ro', uri=True)
    try:
        copy = sqlite3.connect(target)
        try:
            source.backup(copy)
        finally:
            copy.close()
    finally:
        source.close()
    return target


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = parser.add_subparsers(dest='command', required=True)
    check_cmd = sub.add_parser('check', help='validate exports and show features, eligibility and cohort')
    check_cmd.add_argument('folder', type=Path)
    upload_cmd = sub.add_parser('upload', help='check, then PUT valid exports to the server')
    upload_cmd.add_argument('folder', type=Path)
    upload_cmd.add_argument('--url', default=DEFAULT_URL)
    backup_cmd = sub.add_parser('backup', help='copy the SQLite database')
    backup_cmd.add_argument('--db', type=Path, default=None, help='default: CROCO_DB_PATH or api/data/croco.sqlite3')
    backup_cmd.add_argument('--dest', type=Path, default=DEFAULT_BACKUP_DIR)
    args = parser.parse_args(argv)

    if args.command == 'backup':
        target = backup(args.db or resolve_db_path(), args.dest)
        print(f'Backup written to {target}')
        return 0
    if not args.folder.is_dir():
        print(f'Folder not found: {args.folder}')
        return 2
    reports = check_folder(args.folder)
    print_reports(reports)
    if args.command == 'upload':
        print()
        return 1 if upload(reports, args.url) else 0
    return 0 if all(r.valid for r in reports) else 1


if __name__ == '__main__':
    sys.exit(main())
