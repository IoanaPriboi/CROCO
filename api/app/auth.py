"""Operator authentication for laboratory endpoints.

The token comes only from the CROCO_OPERATOR_TOKEN environment variable of
the server process. It is never hardcoded, logged or returned.
"""
from __future__ import annotations

import hmac
import os

from fastapi import Request

from .http_utils import ApiException


def require_operator(request: Request) -> None:
    expected = os.environ.get('CROCO_OPERATOR_TOKEN', '')
    if not expected:
        raise ApiException(503, 'lab-disabled', 'Laboratory endpoints are disabled on this server.')
    header = request.headers.get('authorization', '')
    scheme, _, supplied = header.partition(' ')
    if scheme.lower() != 'bearer' or not hmac.compare_digest(supplied.strip().encode(), expected.encode()):
        raise ApiException(401, 'unauthorized', 'Operator authorization is missing or wrong.',
                           headers={'WWW-Authenticate': 'Bearer'})
