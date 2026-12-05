"""SQLite persistence for uploaded sessions and operator metadata.

Sessions are stored as canonical JSON (sorted keys, arrays in order) so a
repeated upload of the same content is idempotent and a different payload
with an existing id is a conflict. Laboratory metadata lives in a separate
table and is only written by the operator.
"""
from __future__ import annotations

import json
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator, Optional

from .http_utils import ApiException
from .models import LabMetadata, LabSession, Session, WeightConfig

API_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DB_PATH = API_ROOT / 'data' / 'croco.sqlite3'
SCHEMA_VERSION = 2

MIGRATION_1 = """
CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    canonical_json TEXT NOT NULL,
    uploaded_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS lab_metadata (
    session_id TEXT PRIMARY KEY REFERENCES sessions(id),
    participant_group_id TEXT NOT NULL,
    label TEXT NOT NULL CHECK (label IN ('human', 'agentNormal', 'agentInformed')),
    split TEXT NOT NULL CHECK (split IN ('reference', 'weighting', 'evaluation')),
    audited_visual_only INTEGER CHECK (audited_visual_only IN (0, 1)),
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS lab_metadata_group ON lab_metadata(participant_group_id);
-- Filled by calibration (C3): sessions used by a saved configuration are locked.
CREATE TABLE IF NOT EXISTS config_sources (
    config_version TEXT NOT NULL,
    session_id TEXT NOT NULL REFERENCES sessions(id),
    PRIMARY KEY (config_version, session_id)
);
"""

MIGRATION_2 = """
CREATE TABLE IF NOT EXISTS configs (
    version TEXT PRIMARY KEY,
    phase TEXT NOT NULL CHECK (phase IN ('baseline', 'adapted')),
    protocol_id TEXT NOT NULL,
    input_mode TEXT NOT NULL,
    surface_width REAL NOT NULL,
    surface_height REAL NOT NULL,
    config_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    seq INTEGER NOT NULL
);
"""


def canonical_json(session: Session) -> str:
    payload = session.model_dump(mode='json', exclude_unset=True)
    return json.dumps(payload, sort_keys=True, separators=(',', ':'), ensure_ascii=False, allow_nan=False)


def resolve_db_path() -> Path:
    configured = os.environ.get('CROCO_DB_PATH')
    if not configured:
        return DEFAULT_DB_PATH
    path = Path(configured)
    return path if path.is_absolute() else (API_ROOT / path)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z')


def _stored(canonical: str) -> Session:
    """Sessions were fully validated before they were saved; reading them back only parses the model."""
    return Session.model_validate_json(canonical, strict=True)


def _metadata_from_row(row: sqlite3.Row) -> LabMetadata:
    audited = row['audited_visual_only']
    return LabMetadata(
        participantGroupId=row['participant_group_id'],
        label=row['label'],
        split=row['split'],
        auditedVisualOnly=None if audited is None else bool(audited),
    )


class Storage:
    def __init__(self, path: Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as conn:
            version = conn.execute('PRAGMA user_version').fetchone()[0]
            if version < 1:
                conn.executescript(MIGRATION_1)
                conn.execute('PRAGMA user_version = 1')
            if version < 2:
                conn.executescript(MIGRATION_2)
                conn.execute('PRAGMA user_version = 2')

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(self.path, timeout=10, isolation_level=None)
        conn.row_factory = sqlite3.Row
        conn.execute('PRAGMA foreign_keys = ON')
        try:
            yield conn
        finally:
            conn.close()

    @contextmanager
    def _write(self) -> Iterator[sqlite3.Connection]:
        with self._connect() as conn:
            conn.execute('BEGIN IMMEDIATE')
            try:
                yield conn
            except BaseException:
                conn.execute('ROLLBACK')
                raise
            conn.execute('COMMIT')

    # ---------- sessions ----------

    def save_session(self, session: Session) -> bool:
        """Store a session. Returns True if new, False if identical content was already stored."""
        canonical = canonical_json(session)
        with self._write() as conn:
            row = conn.execute('SELECT canonical_json FROM sessions WHERE id = ?', (session.id,)).fetchone()
            if row is not None:
                if row['canonical_json'] == canonical:
                    return False
                raise ApiException(409, 'id-conflict', 'A different session with this id is already saved.')
            conn.execute('INSERT INTO sessions (id, canonical_json, uploaded_at) VALUES (?, ?, ?)',
                         (session.id, canonical, _now()))
            return True

    def get_session(self, session_id: str) -> Optional[Session]:
        with self._connect() as conn:
            row = conn.execute('SELECT canonical_json FROM sessions WHERE id = ?', (session_id,)).fetchone()
        return None if row is None else _stored(row['canonical_json'])

    def list_sessions(self) -> list[LabSession]:
        with self._connect() as conn:
            rows = conn.execute(
                'SELECT s.canonical_json, m.* FROM sessions s '
                'LEFT JOIN lab_metadata m ON m.session_id = s.id ORDER BY s.uploaded_at, s.id'
            ).fetchall()
        items = []
        for row in rows:
            metadata = None if row['session_id'] is None else _metadata_from_row(row)
            items.append(LabSession(session=_stored(row['canonical_json']), metadata=metadata))
        return items

    def get_lab_sessions(self, ids: list[str]) -> dict[str, LabSession]:
        """Sessions with metadata for the given ids. Unknown ids are absent from the result."""
        found: dict[str, LabSession] = {}
        with self._connect() as conn:
            for session_id in ids:
                row = conn.execute(
                    'SELECT s.canonical_json, m.* FROM sessions s LEFT JOIN lab_metadata m '
                    'ON m.session_id = s.id WHERE s.id = ?', (session_id,)).fetchone()
                if row is not None:
                    metadata = None if row['session_id'] is None else _metadata_from_row(row)
                    found[session_id] = LabSession(
                        session=_stored(row['canonical_json']), metadata=metadata)
        return found

    # ---------- configurations (C3) ----------

    def save_config(self, config: WeightConfig, expected_metadata: dict[str, LabMetadata]) -> None:
        """Store an immutable configuration and lock its source sessions.

        expected_metadata is what the fit used; if any of it changed meanwhile, nothing is saved.
        """
        rules = config.rules
        with self._write() as conn:
            for session_id, metadata in expected_metadata.items():
                row = conn.execute('SELECT * FROM lab_metadata WHERE session_id = ?', (session_id,)).fetchone()
                if row is None or _metadata_from_row(row) != metadata:
                    raise ApiException(409, 'metadata-changed',
                                       'Session metadata changed during recalibration. Try again.')
            seq = conn.execute('SELECT COALESCE(MAX(seq), 0) + 1 FROM configs').fetchone()[0]
            conn.execute(
                'INSERT INTO configs (version, phase, protocol_id, input_mode, surface_width, surface_height, '
                'config_json, created_at, seq) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                (config.version, config.phase, rules.protocolId, rules.inputMode, float(rules.surface.width),
                 float(rules.surface.height), config.model_dump_json(), _now(), seq),
            )
            conn.executemany('INSERT INTO config_sources (config_version, session_id) VALUES (?, ?)',
                             [(config.version, sid) for sid in expected_metadata])

    def get_config(self, version: str) -> Optional[WeightConfig]:
        with self._connect() as conn:
            row = conn.execute('SELECT config_json FROM configs WHERE version = ?', (version,)).fetchone()
        return None if row is None else WeightConfig.model_validate_json(row['config_json'])

    def list_configs(self) -> list[WeightConfig]:
        with self._connect() as conn:
            rows = conn.execute('SELECT config_json FROM configs ORDER BY seq').fetchall()
        return [WeightConfig.model_validate_json(r['config_json']) for r in rows]

    def active_config(self, protocol_id: str, input_mode: str, width: float, height: float) -> Optional[WeightConfig]:
        """Most recent configuration for exactly this cohort."""
        with self._connect() as conn:
            row = conn.execute(
                'SELECT config_json FROM configs WHERE protocol_id = ? AND input_mode = ? '
                'AND surface_width = ? AND surface_height = ? ORDER BY seq DESC LIMIT 1',
                (protocol_id, input_mode, float(width), float(height))).fetchone()
        return None if row is None else WeightConfig.model_validate_json(row['config_json'])

    # ---------- operator metadata ----------

    def set_metadata(self, session_id: str, metadata: LabMetadata) -> LabSession:
        _check_metadata_shape(metadata)
        with self._write() as conn:
            row = conn.execute('SELECT canonical_json FROM sessions WHERE id = ?', (session_id,)).fetchone()
            if row is None:
                raise ApiException(404, 'not-found', 'No saved session has this id.')
            used = conn.execute('SELECT 1 FROM config_sources WHERE session_id = ? LIMIT 1', (session_id,)).fetchone()
            if used is not None:
                current = conn.execute('SELECT * FROM lab_metadata WHERE session_id = ?', (session_id,)).fetchone()
                if current is None or _metadata_from_row(current) != metadata:
                    raise ApiException(409, 'metadata-locked',
                                       'This session is used by a saved configuration. Its metadata cannot change.')
            others = conn.execute(
                'SELECT label, split FROM lab_metadata WHERE participant_group_id = ? AND session_id != ?',
                (metadata.participantGroupId, session_id),
            ).fetchall()
            for other in others:
                if other['label'] != metadata.label:
                    raise ApiException(409, 'group-label-conflict',
                                       'This participant group already has sessions with a different label.')
                if metadata.label == 'human' and other['split'] != metadata.split:
                    raise ApiException(409, 'split-conflict',
                                       'This person already has sessions in another split. One person stays in one split.')
            audited = None if metadata.auditedVisualOnly is None else int(metadata.auditedVisualOnly)
            conn.execute(
                'INSERT INTO lab_metadata (session_id, participant_group_id, label, split, audited_visual_only, updated_at) '
                'VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(session_id) DO UPDATE SET '
                'participant_group_id = excluded.participant_group_id, label = excluded.label, '
                'split = excluded.split, audited_visual_only = excluded.audited_visual_only, '
                'updated_at = excluded.updated_at',
                (session_id, metadata.participantGroupId, metadata.label, metadata.split, audited, _now()),
            )
            canonical = row['canonical_json']
        return LabSession(session=_stored(canonical), metadata=metadata)


def _check_metadata_shape(metadata: LabMetadata) -> None:
    if metadata.label == 'human':
        if metadata.auditedVisualOnly is not None:
            raise ApiException(422, 'invalid-metadata', 'Human sessions use auditedVisualOnly null.')
    else:
        if metadata.auditedVisualOnly is not True:
            raise ApiException(422, 'invalid-metadata',
                               'Agent sessions need auditedVisualOnly true after a visual-only audit.')
        if metadata.split == 'reference':
            raise ApiException(422, 'invalid-metadata', 'Agent sessions cannot be in the reference split.')


_storages: dict[Path, Storage] = {}


def get_storage() -> Storage:
    """FastAPI dependency. The path is read from the environment on each request."""
    path = resolve_db_path().resolve()
    storage = _storages.get(path)
    if storage is None:
        storage = _storages[path] = Storage(path)
    return storage
