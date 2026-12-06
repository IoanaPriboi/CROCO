import json
from pathlib import Path

from fastapi.testclient import TestClient

from app.behavioral import fit_records, score_record, make_record
from app.models import LabSession, LabMetadata
from factory import make_session
from test_behavioral import records


def test_public_config_removes_individual_data_without_changing_scores():
    from app.public_config import public_config
    original = fit_records(records(), False)
    clean = public_config(original)
    assert clean.configVersion == original.configVersion
    assert not clean.records and not clean.evaluation
    assert all(not c.excludedIds for phase in clean.phases.values() for c in phase.values())
    serialized = clean.model_dump_json()
    for row in original.records:
        assert row.sessionId not in serialized
        assert json.dumps(row.group) not in serialized
        for phase in ('baseline', 'adapted'):
            assert score_record(row, clean, phase) == score_record(row, original, phase)
    assert original.records  # The source report is never mutated.


def test_public_score_is_read_only_and_matches_local_engine(tmp_path, monkeypatch):
    from app.public import app
    from app.public_config import public_config
    from app import validation
    from app.storage import Storage
    report = fit_records(records(), False)
    config = tmp_path / 'public.json'
    config.write_text(public_config(report).model_dump_json(), encoding='utf-8')
    monkeypatch.setenv('CROCO_V3_REPORT_PATH', str(config))
    def forbidden(*args, **kwargs):
        raise AssertionError('Public scoring must not save or refit')
    monkeypatch.setattr(Storage, 'save_session', forbidden)
    import app.behavioral as engine
    monkeypatch.setattr(engine, 'fit_records', forbidden)
    session = make_session('public-test-only', .4, .2, .03)
    item = LabSession(session=session, metadata=LabMetadata(participantGroupId='qa',
        label='human', split='evaluation', auditedVisualOnly=None))
    expected = score_record(make_record(item), report, 'adapted')
    with TestClient(app) as client:
        assert client.get('/api/health').status_code == 200
        response = client.post('/api/analyze-v3', json=session.model_dump(mode='json', exclude_unset=True),
            headers={'Origin': 'https://croco-aingels.netlify.app'})
        assert response.status_code == 200
        assert response.headers['access-control-allow-origin'] == 'https://croco-aingels.netlify.app'
        assert response.headers['cache-control'] == 'no-store'
        assert response.json()['score'] == expected.model_dump(mode='json')
        assert not validation._validated
        assert not Path(__import__('os').environ['CROCO_DB_PATH']).exists()
        for route in ('/api/lab/sessions', '/api/sessions/test', '/api/analyze', '/docs', '/openapi.json'):
            assert client.get(route).status_code == 404
            assert client.post(route, json={}).status_code == 404
        assert client.post('/api/analyze-v3', json={}).status_code == 422
        assert client.post('/api/analyze-v3', content=b'{}', headers={'Content-Length': str(6*1024*1024)}).status_code == 413
        disallowed = client.options('/api/analyze-v3', headers={
            'Origin': 'https://unrelated.example', 'Access-Control-Request-Method': 'POST'})
        assert 'access-control-allow-origin' not in disallowed.headers


def test_bundled_public_configuration_has_no_individual_records():
    from app.behavioral_models import BehavioralReport
    config = Path(__file__).parents[1] / 'config' / 'behavioral-v3.public.json'
    data = json.loads(config.read_text(encoding='utf-8'))
    report = BehavioralReport.model_validate(data)
    assert report.configVersion == 'behavioral-v3-8437aea9bf9f233f'
    assert not report.records and not report.evaluation
    assert all(not c.excludedIds for phase in report.phases.values() for c in phase.values())
