"""Operator-only laboratory endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Depends

from .auth import require_operator
from .models import LabMetadata, LabSession
from .storage import Storage, get_storage

router = APIRouter(prefix='/api/lab', dependencies=[Depends(require_operator)])


@router.get('/sessions')
def list_sessions(storage: Storage = Depends(get_storage)) -> dict:
    return {'items': [item.model_dump(mode='json', exclude_unset=True) for item in storage.list_sessions()]}


@router.patch('/sessions/{session_id}')
def update_metadata(session_id: str, metadata: LabMetadata, storage: Storage = Depends(get_storage)) -> dict:
    return storage.set_metadata(session_id, metadata).model_dump(mode='json', exclude_unset=True)
