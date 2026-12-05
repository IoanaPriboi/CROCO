"""Shared HTTP helpers: stable API errors and size-limited Session bodies."""
from __future__ import annotations

from fastapi import Request

from .models import Session
from .validation import MAX_BODY_BYTES, PayloadTooLargeError, parse_json_bytes, validate_session


class ApiException(Exception):
    """Rendered as {"detail": {"code": ..., "message": ...}} with the given status."""

    def __init__(self, status: int, code: str, message: str, headers: dict[str, str] | None = None):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.headers = headers


async def read_session(request: Request) -> Session:
    declared = request.headers.get('content-length')
    if declared is not None and declared.isdigit() and int(declared) > MAX_BODY_BYTES:
        raise PayloadTooLargeError('payload-too-large', 'The session is larger than 5 MiB.')
    body = bytearray()
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body) > MAX_BODY_BYTES:
            raise PayloadTooLargeError('payload-too-large', 'The session is larger than 5 MiB.')
    return validate_session(parse_json_bytes(bytes(body)))
