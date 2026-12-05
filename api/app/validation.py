"""Session validation shared by every endpoint.

Three layers, all required:
1. The canonical JSON Schema in contracts/session-v1.schema.json (per-kind rules).
2. Strict Pydantic models (extra fields, finite numbers, no type coercion).
3. Lifecycle rules from contracts/README.md (order, attempts, protocol, status).
"""
from __future__ import annotations

import hashlib
import json
import math
import os
import threading
from collections import OrderedDict
from functools import lru_cache
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator, FormatChecker
from jsonschema.exceptions import best_match
from pydantic import ValidationError

from .models import PROTOCOL_TRIALS, Session

MAX_BODY_BYTES = 5 * 1024 * 1024
MAX_EVENTS = 100000


class SessionValidationError(ValueError):
    """Invalid session input. `code` is stable; `message` is plain English for users."""

    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


class PayloadTooLargeError(SessionValidationError):
    pass


def contracts_dir() -> Path:
    override = os.environ.get('CROCO_CONTRACTS_DIR')
    if override:
        return Path(override)
    return Path(__file__).resolve().parents[2] / 'contracts'


@lru_cache(maxsize=1)
def _session_validator() -> Draft202012Validator:
    schema = json.loads((contracts_dir() / 'session-v1.schema.json').read_text(encoding='utf-8'))
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator(schema, format_checker=FormatChecker())


def _reject_constant(token: str) -> Any:
    raise SessionValidationError('non-finite-number', f'The session contains a non-finite number ({token}).')


def _check_finite(item: Any) -> None:
    if isinstance(item, float) and not math.isfinite(item):
        raise SessionValidationError('non-finite-number', 'The session contains a non-finite number.')
    if isinstance(item, dict):
        for child in item.values():
            _check_finite(child)
    elif isinstance(item, list):
        for child in item:
            _check_finite(child)


def parse_json_bytes(raw: bytes) -> Any:
    """Parse a request body with the 5 MiB limit and NaN/Infinity rejection."""
    if len(raw) > MAX_BODY_BYTES:
        raise PayloadTooLargeError('payload-too-large', 'The session is larger than 5 MiB.')
    try:
        value = json.loads(raw.decode('utf-8'), parse_constant=_reject_constant)
    except SessionValidationError:
        raise
    except (UnicodeDecodeError, json.JSONDecodeError):
        raise SessionValidationError('invalid-json', 'The request body is not valid JSON.') from None
    _check_finite(value)
    return value


def _check_lifecycle(session: Session) -> None:
    required = PROTOCOL_TRIALS[session.protocolId]
    last_time = -1.0
    open_attempt: tuple[str, int] | None = None
    last_attempt: dict[str, int] = {}
    last_end_valid: dict[str, bool] = {}
    last_index = -1
    started_at, reminder_seen = 0, False

    def fail(code: str, message: str, position: int) -> None:
        raise SessionValidationError(code, f'{message} (event {position}).')

    for position, event in enumerate(session.events):
        if event.tMs < last_time:
            fail('non-monotonic-time', 'Event timestamps go backwards', position)
        last_time = event.tMs
        if event.kind == 'cursorSample' and event.data.get('known') is True and event.data['observedAtMs'] > event.tMs:
            fail('future-cursor-observation', 'Cursor observation is later than its sample', position)
        trial = event.trialId
        if trial not in required:
            fail('trial-outside-protocol', f'Trial {trial} is not part of protocol {session.protocolId}', position)
        key = (trial, event.attempt)
        if event.kind == 'trialStart':
            index = required.index(trial)
            if open_attempt is not None:
                fail('overlapping-attempts', 'A trial started before the previous one ended', position)
            if event.attempt != last_attempt.get(trial, 0) + 1:
                fail('attempt-numbering', 'Attempt numbers must start at 1 and increase by 1', position)
            if index < last_index or index > last_index + 1:
                fail('trial-order', 'Trials are not in protocol order', position)
            if index > last_index and index > 0 and not last_end_valid.get(required[index - 1], False):
                fail('trial-order', 'A trial started before the previous trial ended validly', position)
            open_attempt = key
            started_at, reminder_seen = event.tMs, False
            last_attempt[trial] = event.attempt
            last_end_valid[trial] = False
            last_index = index
        elif open_attempt != key:
            fail('event-outside-attempt', 'Event does not belong to the active trial attempt', position)
        elif event.kind == 'drawingReminder':
            if reminder_seen or event.tMs - started_at < 30000 or event.data['elapsedMs'] > event.tMs - started_at:
                fail('invalid-drawing-reminder', 'Drawing reminder is premature, duplicated or inconsistent', position)
            reminder_seen = True
        elif event.kind == 'trialEnd':
            last_end_valid[trial] = bool(event.data and event.data.get('valid') is True)
            open_attempt = None

    if session.status != 'running' and open_attempt is not None:
        raise SessionValidationError('open-attempt', 'A finished session still has an open trial attempt.')
    if session.status == 'complete' and not all(last_end_valid.get(t, False) for t in required):
        raise SessionValidationError('false-complete', 'The session is marked complete but required trials did not end validly.')


def validate_session(value: Any) -> Session:
    """Validate a decoded JSON value and return a Session, or raise SessionValidationError."""
    if not isinstance(value, dict):
        raise SessionValidationError('invalid-session', 'A session must be a JSON object.')
    _check_finite(value)
    events = value.get('events')
    if isinstance(events, list) and len(events) > MAX_EVENTS:
        raise PayloadTooLargeError('too-many-events', 'The session has more than 100000 events.')
    error = best_match(_session_validator().iter_errors(value))
    if error is not None:
        where = '/'.join(str(p) for p in error.absolute_path) or 'session'
        raise SessionValidationError('schema', f'Invalid session at {where}: {error.message}')
    try:
        session = Session.model_validate(value, strict=True)
    except ValidationError as exc:
        first = exc.errors()[0]
        where = '/'.join(str(p) for p in first['loc']) or 'session'
        raise SessionValidationError('schema', f'Invalid session at {where}: {first["msg"]}') from None
    _check_lifecycle(session)
    return session


# The app sends the same session body to /api/analyze, /api/drawing-analysis
# and PUT /api/sessions. JSON Schema validation dominates their cost (about
# 1.5 s for 3400 events), so a byte-identical body is validated once.
# Session models are frozen; only successful results are kept.
VALIDATED_CACHE_SIZE = 16
_validated: 'OrderedDict[str, Session]' = OrderedDict()
_validated_guard = threading.Lock()
_in_progress: dict[str, threading.Lock] = {}


def validate_session_bytes(raw: bytes) -> Session:
    """parse_json_bytes + validate_session, reusing the result for identical bytes."""
    key = hashlib.sha256(raw).hexdigest()
    with _validated_guard:
        cached = _validated.get(key)
        if cached is not None:
            _validated.move_to_end(key)
            return cached
        lock = _in_progress.setdefault(key, threading.Lock())
    with lock:  # concurrent requests with the same body wait for one validation
        with _validated_guard:
            cached = _validated.get(key)
        if cached is not None:
            return cached
        try:
            session = validate_session(parse_json_bytes(raw))
        except BaseException:
            with _validated_guard:
                _in_progress.pop(key, None)
            raise
        with _validated_guard:
            _validated[key] = session
            while len(_validated) > VALIDATED_CACHE_SIZE:
                _validated.popitem(last=False)
            _in_progress.pop(key, None)
        return session


def clear_validated_cache() -> None:
    with _validated_guard:
        _validated.clear()
