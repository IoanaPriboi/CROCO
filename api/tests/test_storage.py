import json

import pytest
from fastapi.testclient import TestClient

from app.http_utils import ApiException
from app.main import app
from app.models import LabMetadata
from app.storage import Storage, canonical_json
from app.validation import validate_session
from conftest import EXAMPLES, load_example

TOKEN = 'test-operator-token'


@pytest.fixture
def db_path(tmp_path, monkeypatch):
    path = tmp_path / 'croco-test.sqlite3'
    monkeypatch.setenv('CROCO_DB_PATH', str(path))
    monkeypatch.setenv('CROCO_OPERATOR_TOKEN', TOKEN)
    return path


@pytest.fixture
def client(db_path):
    return TestClient(app, raise_server_exceptions=False)


def put(client, session_dict, url_id=None):
    url_id = url_id or session_dict['id']
    return client.put(f'/api/sessions/{url_id}', content=json.dumps(session_dict),
                      headers={'content-type': 'application/json'})


def lab_headers():
    return {'Authorization': f'Bearer {TOKEN}'}


def with_id(name, new_id):
    session = load_example(name)
    session['id'] = new_id
    return session


# ---------- upload ----------

def test_first_upload_saves(client):
    r = put(client, load_example('session-complete.synthetic.json'))
    assert r.status_code == 200
    assert r.json() == {'id': 'synthetic-mvp-complete', 'saved': True}


def test_repeated_identical_upload_is_idempotent(client, db_path):
    session = load_example('session-complete.synthetic.json')
    assert put(client, session).status_code == 200
    # same content, different key order and formatting
    reordered = json.loads(json.dumps(session, sort_keys=True))
    assert put(client, reordered).status_code == 200
    items = Storage(db_path).list_sessions()
    assert [i.session.id for i in items] == ['synthetic-mvp-complete']


def test_same_id_with_different_content_is_409(client):
    session = load_example('session-complete.synthetic.json')
    assert put(client, session).status_code == 200
    session['challengeSeed'] = 7
    r = put(client, session)
    assert r.status_code == 409
    assert r.json()['detail']['code'] == 'id-conflict'


def test_url_body_id_mismatch_is_422(client):
    r = put(client, load_example('session-complete.synthetic.json'), url_id='other-id')
    assert r.status_code == 422
    assert r.json()['detail']['code'] == 'id-mismatch'


def test_participant_label_in_upload_is_rejected(client, db_path):
    session = load_example('session-complete.synthetic.json')
    session['label'] = 'human'
    session['split'] = 'reference'
    assert put(client, session).status_code == 422
    assert Storage(db_path).list_sessions() == []


def test_invalid_session_is_not_saved(client, db_path):
    r = put(client, load_example('invalid/false-complete.json'))
    assert r.status_code == 422
    assert Storage(db_path).list_sessions() == []


def test_upload_has_no_metadata(client):
    put(client, load_example('session-complete.synthetic.json'))
    items = client.get('/api/lab/sessions', headers=lab_headers()).json()['items']
    assert items[0]['metadata'] is None


def test_persistence_after_restart(db_path):
    session = validate_session(load_example('session-full.synthetic.json'))
    Storage(db_path).save_session(session)
    reopened = Storage(db_path)  # new instance on the same file, as after a server restart
    stored = reopened.get_session(session.id)
    assert stored is not None and canonical_json(stored) == canonical_json(session)
    assert reopened.save_session(session) is False  # still idempotent after restart


def test_saved_session_round_trips_exactly(client):
    original = load_example('session-full.synthetic.json')
    put(client, original)
    item = client.get('/api/lab/sessions', headers=lab_headers()).json()['items'][0]
    assert item['session'] == original


def test_upload_too_large_is_413(client):
    r = client.put('/api/sessions/x', content=b' ' * (5 * 1024 * 1024 + 1),
                   headers={'content-type': 'application/json'})
    assert r.status_code == 413


# ---------- metadata rules ----------

def human(group, split='reference'):
    return {'participantGroupId': group, 'label': 'human', 'split': split, 'auditedVisualOnly': None}


def agent(group, split='weighting', label='agentNormal', audited=True):
    return {'participantGroupId': group, 'label': label, 'split': split, 'auditedVisualOnly': audited}


def patch(client, session_id, body):
    return client.patch(f'/api/lab/sessions/{session_id}', json=body, headers=lab_headers())


@pytest.fixture
def three_sessions(client):
    for sid in ('s-1', 's-2', 's-3'):
        assert put(client, with_id('session-complete.synthetic.json', sid)).status_code == 200
    return client


def test_patch_valid_human(three_sessions):
    r = patch(three_sessions, 's-1', human('person-a'))
    assert r.status_code == 200
    assert r.json()['metadata'] == human('person-a')
    assert r.json()['session']['id'] == 's-1'


def test_patch_valid_agent(three_sessions):
    r = patch(three_sessions, 's-1', agent('agent-run-1'))
    assert r.status_code == 200


def test_patch_requires_all_fields(three_sessions):
    body = human('person-a')
    del body['auditedVisualOnly']
    assert patch(three_sessions, 's-1', body).status_code == 422


def test_patch_rejects_unknown_label(three_sessions):
    body = human('person-a')
    body['label'] = 'bot'
    assert patch(three_sessions, 's-1', body).status_code == 422


def test_patch_unknown_session_is_404(three_sessions):
    r = patch(three_sessions, 'missing', human('person-a'))
    assert r.status_code == 404


def test_agent_needs_visual_audit(three_sessions):
    for audited in (None, False):
        r = patch(three_sessions, 's-1', agent('agent-run-1', audited=audited))
        assert r.status_code == 422


def test_human_audit_must_be_null(three_sessions):
    body = human('person-a')
    body['auditedVisualOnly'] = True
    assert patch(three_sessions, 's-1', body).status_code == 422


def test_agent_not_in_reference(three_sessions):
    r = patch(three_sessions, 's-1', agent('agent-run-1', split='reference'))
    assert r.status_code == 422


def test_same_person_cannot_be_in_two_splits(three_sessions):
    assert patch(three_sessions, 's-1', human('person-a', 'reference')).status_code == 200
    assert patch(three_sessions, 's-2', human('person-a', 'reference')).status_code == 200
    r = patch(three_sessions, 's-3', human('person-a', 'evaluation'))
    assert r.status_code == 409 and r.json()['detail']['code'] == 'split-conflict'


def test_group_cannot_mix_labels(three_sessions):
    assert patch(three_sessions, 's-1', human('group-x', 'weighting')).status_code == 200
    r = patch(three_sessions, 's-2', agent('group-x'))
    assert r.status_code == 409 and r.json()['detail']['code'] == 'group-label-conflict'


def test_agent_batch_may_span_splits(three_sessions):
    assert patch(three_sessions, 's-1', agent('agent-run-1', 'weighting')).status_code == 200
    assert patch(three_sessions, 's-2', agent('agent-run-1', 'evaluation')).status_code == 200


def test_metadata_can_be_corrected_before_use(three_sessions):
    assert patch(three_sessions, 's-1', human('person-a', 'reference')).status_code == 200
    r = patch(three_sessions, 's-1', human('person-a', 'weighting'))
    assert r.status_code == 200 and r.json()['metadata']['split'] == 'weighting'


def test_metadata_locked_after_use_by_config(three_sessions, db_path):
    assert patch(three_sessions, 's-1', human('person-a', 'reference')).status_code == 200
    storage = Storage(db_path)
    with storage._write() as conn:  # what C3 will do when it saves a configuration
        conn.execute("INSERT INTO config_sources (config_version, session_id) VALUES ('cfg-1', 's-1')")
    r = patch(three_sessions, 's-1', human('person-a', 'weighting'))
    assert r.status_code == 409 and r.json()['detail']['code'] == 'metadata-locked'
    # re-sending identical metadata is harmless
    assert patch(three_sessions, 's-1', human('person-a', 'reference')).status_code == 200


def test_storage_rejects_bad_metadata_directly(db_path):
    storage = Storage(db_path)
    storage.save_session(validate_session(load_example('session-complete.synthetic.json')))
    with pytest.raises(ApiException):
        storage.set_metadata('synthetic-mvp-complete', LabMetadata(**agent('a', split='reference')))
