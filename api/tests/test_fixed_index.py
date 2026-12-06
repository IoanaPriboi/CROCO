import json
from pathlib import Path
from fastapi.testclient import TestClient
from app.main import app
from app.behavioral import fit_records, score_record, make_record
from app.models import LabSession, LabMetadata
from test_behavioral import records
from factory import make_session


def configured(tmp_path, monkeypatch):
    report = fit_records(records(), False)
    path = tmp_path / 'frozen.json'
    path.write_text(report.model_dump_json(), encoding='utf-8')
    monkeypatch.setenv('CROCO_V3_REPORT_PATH', str(path))
    return report, path


def test_frozen_score_matches_shared_engine_without_fitting_or_saving(tmp_path, monkeypatch):
    report, path = configured(tmp_path, monkeypatch)
    original = path.read_bytes()
    session = make_session('new-demo', .4, .2, .03)
    item = LabSession(session=session, metadata=LabMetadata(participantGroupId='test-only',
        label='human', split='evaluation', auditedVisualOnly=None))
    expected = score_record(make_record(item), report, 'adapted')
    import app.behavioral as engine
    def forbidden(*args, **kwargs): raise AssertionError('No refitting for a new session')
    monkeypatch.setattr(engine, 'fit_records', forbidden)
    monkeypatch.setattr(engine, 'build_report', forbidden)
    from app.storage import Storage
    monkeypatch.setattr(Storage, 'save_session', forbidden)
    response = TestClient(app).post('/api/analyze-v3', json=session.model_dump(mode='json',exclude_unset=True))
    assert response.status_code == 200
    data=response.json()
    from jsonschema import Draft202012Validator
    schema=json.loads((Path(__file__).parents[2]/'contracts/fixed-index-v3.schema.json').read_text(encoding='utf-8'))
    Draft202012Validator(schema).validate(data)
    assert data['sessionId']==session.id and data['configVersion']==report.configVersion
    assert data['phase']=='adapted' and data['score']==expected.model_dump(mode='json')
    assert 'records' not in data and 'evaluation' not in data
    assert path.read_bytes()==original


def test_unavailable_configuration_never_falls_back_to_invented_score(tmp_path, monkeypatch):
    path=tmp_path/'missing.json'
    monkeypatch.setenv('CROCO_V3_REPORT_PATH',str(path))
    client=TestClient(app)
    data=make_session('new-demo',.4,.2,.03,as_dict=True)
    assert client.post('/api/analyze-v3',json=data).status_code==503
    path.write_text('{}')
    assert client.post('/api/analyze-v3',json=data).status_code==503


def test_incomplete_or_incompatible_session_never_gets_a_score(tmp_path, monkeypatch):
    configured(tmp_path,monkeypatch)
    client=TestClient(app)
    data=make_session('new-demo',.4,.2,.03,as_dict=True)
    data['status']='incomplete'
    result=client.post('/api/analyze-v3',json=data)
    assert result.status_code==200
    assert result.json()['score']['index'] is None
    assert 'incomplete' in result.json()['score']['message'].lower()
    from app.fixed_index import analyze_fixed
    from app.http_utils import ApiException
    import pytest
    session=make_session('new-demo',.4,.2,.03).model_copy(update={'inputMode':'touch'})
    with pytest.raises(ApiException,match='protocol and input'): analyze_fixed(session)
