import json
from pathlib import Path
from fastapi.testclient import TestClient
from jsonschema import Draft202012Validator
from app.main import app
from app.models import LabMetadata
from app.storage import get_storage
from factory import make_session


def test_report_requires_operator_and_preserves_legacy_analysis(monkeypatch):
    monkeypatch.setenv('CROCO_OPERATOR_TOKEN', 'unit-test-token')
    client = TestClient(app)
    body = {'sessionIds': ['x'], 'poolSurfaces': False}
    assert client.post('/api/lab/behavioral-report', json=body).status_code == 401
    stored = get_storage()
    session = make_session('unit-human', .4, .2, .03)
    stored.save_session(session)
    stored.set_metadata(session.id, LabMetadata(participantGroupId='h1', label='human',
                                               split='evaluation', auditedVisualOnly=None))
    body['sessionIds'] = [session.id]
    legacy_before = client.post('/api/analyze', json=session.model_dump(mode='json', exclude_unset=True)).json()
    response = client.post('/api/lab/behavioral-report', json=body, headers={'Authorization': 'Bearer unit-test-token'})
    assert response.status_code == 200
    data = response.json()
    assert data['analysisVersion'] == 'behavioral-index-v3'
    assert data['evaluation'][0]['results']['baseline']['index'] is None
    assert data['records'][0]['features']['shapeDistance']['value'] is not None
    schema = json.loads((Path(__file__).parents[2] / 'contracts/behavioral-index-v3.schema.json').read_text())
    Draft202012Validator(schema).validate(data)
    assert stored.list_configs() == []
    assert client.post('/api/analyze', json=session.model_dump(mode='json', exclude_unset=True)).json() == legacy_before


def test_report_rejects_unlabeled_and_duplicate_ids(monkeypatch):
    monkeypatch.setenv('CROCO_OPERATOR_TOKEN', 'unit-test-token')
    session = make_session('unit-unlabeled', .3, .2, .01)
    get_storage().save_session(session)
    client = TestClient(app)
    for ids in [[session.id], [session.id, session.id]]:
        r = client.post('/api/lab/behavioral-report', json={'sessionIds': ids, 'poolSurfaces': False},
                        headers={'Authorization': 'Bearer unit-test-token'})
        assert r.status_code == 422


def test_report_api_disabled_without_operator_token(monkeypatch):
    monkeypatch.delenv('CROCO_OPERATOR_TOKEN', raising=False)
    response = TestClient(app).post('/api/lab/behavioral-report', json={'sessionIds': ['x'], 'poolSurfaces': True})
    assert response.status_code == 503
