"""Participant session upload. Participants cannot set labels or splits."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from .http_utils import ApiException, read_session
from .models import SaveResponse
from .storage import Storage, get_storage

router = APIRouter()


@router.put('/api/sessions/{session_id}', response_model=SaveResponse)
async def save_session(session_id: str, request: Request, storage: Storage = Depends(get_storage)) -> SaveResponse:
    session = await read_session(request)
    if session.id != session_id:
        raise ApiException(422, 'id-mismatch', 'The session id in the URL does not match the body.')
    storage.save_session(session)
    return SaveResponse(id=session.id, saved=True)
