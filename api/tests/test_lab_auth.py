import pytest
from fastapi.testclient import TestClient

from app.main import app

TOKEN = 'test-operator-token'
METADATA = {'participantGroupId': 'p', 'label': 'human', 'split': 'reference', 'auditedVisualOnly': None}


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv('CROCO_DB_PATH', str(tmp_path / 'auth.sqlite3'))
    return TestClient(app, raise_server_exceptions=False)


def calls(client, headers):
    return [
        client.get('/api/lab/sessions', headers=headers),
        client.patch('/api/lab/sessions/x', json=METADATA, headers=headers),
    ]


def test_lab_disabled_without_configured_token(client, monkeypatch):
    monkeypatch.delenv('CROCO_OPERATOR_TOKEN', raising=False)
    for r in calls(client, {'Authorization': f'Bearer {TOKEN}'}):
        assert r.status_code == 503
        assert r.json()['detail']['code'] == 'lab-disabled'


def test_empty_configured_token_also_disables(client, monkeypatch):
    monkeypatch.setenv('CROCO_OPERATOR_TOKEN', '')
    assert client.get('/api/lab/sessions').status_code == 503


@pytest.mark.parametrize('headers', [
    {},
    {'Authorization': 'Bearer wrong-token'},
    {'Authorization': TOKEN},
    {'Authorization': f'Basic {TOKEN}'},
    {'Authorization': 'Bearer '},
])
def test_missing_or_wrong_authorization_is_401(client, monkeypatch, headers):
    monkeypatch.setenv('CROCO_OPERATOR_TOKEN', TOKEN)
    for r in calls(client, headers):
        assert r.status_code == 401
        assert r.json()['detail']['code'] == 'unauthorized'
        assert TOKEN not in r.text


def test_auth_checked_before_body_validation(client, monkeypatch):
    monkeypatch.setenv('CROCO_OPERATOR_TOKEN', TOKEN)
    r = client.patch('/api/lab/sessions/x', json={'bad': 'body'})
    assert r.status_code == 401


def test_correct_token_is_accepted(client, monkeypatch):
    monkeypatch.setenv('CROCO_OPERATOR_TOKEN', TOKEN)
    r = client.get('/api/lab/sessions', headers={'Authorization': f'Bearer {TOKEN}'})
    assert r.status_code == 200 and r.json() == {'items': []}


def test_participant_routes_do_not_need_token(client, monkeypatch):
    monkeypatch.delenv('CROCO_OPERATOR_TOKEN', raising=False)
    assert client.get('/api/health').status_code == 200
