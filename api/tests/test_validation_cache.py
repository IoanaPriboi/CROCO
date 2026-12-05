import json
import threading

import pytest
from fastapi.testclient import TestClient

import app.validation as validation
from app.main import app
from conftest import EXAMPLES
from factory import make_session


@pytest.fixture
def counted(monkeypatch):
    calls = []
    original = validation.validate_session

    def counting(value):
        calls.append(1)
        return original(value)

    monkeypatch.setattr(validation, 'validate_session', counting)
    return calls


def body(session_id='real-1'):
    return json.dumps(make_session(session_id, 0.1, 0.2, 0.02, as_dict=True)).encode()


def test_identical_bytes_are_validated_once(counted):
    raw = body()
    first = validation.validate_session_bytes(raw)
    second = validation.validate_session_bytes(raw)
    assert first is second and len(counted) == 1


def test_different_bytes_are_validated_separately(counted):
    validation.validate_session_bytes(body('real-1'))
    validation.validate_session_bytes(body('real-2'))
    assert len(counted) == 2


def test_invalid_session_is_not_cached(counted):
    raw = b'{"not": "a session"}'
    for _ in range(2):
        with pytest.raises(validation.SessionValidationError):
            validation.validate_session_bytes(raw)
    assert len(counted) == 2


def test_cache_is_bounded(counted):
    for i in range(validation.VALIDATED_CACHE_SIZE + 1):
        validation.validate_session_bytes(body(f'real-{i}'))
    validation.validate_session_bytes(body('real-0'))  # evicted as the oldest entry
    assert len(counted) == validation.VALIDATED_CACHE_SIZE + 2


def test_concurrent_identical_requests_share_one_validation(counted):
    raw = body()
    results = []
    threads = [threading.Thread(target=lambda: results.append(validation.validate_session_bytes(raw)))
               for _ in range(4)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert len(results) == 4 and len(counted) == 1


def test_endpoints_reuse_validation_for_the_same_body(counted):
    client = TestClient(app)
    raw = (EXAMPLES / 'session-guided.synthetic.json').read_bytes()
    headers = {'content-type': 'application/json'}
    assert client.post('/api/analyze', content=raw, headers=headers).status_code == 200
    assert client.post('/api/drawing-analysis', content=raw, headers=headers).status_code == 200
    assert len(counted) == 1


def test_endpoint_errors_are_unchanged():
    client = TestClient(app)
    r = client.post('/api/analyze', content=b'{"id": 3}', headers={'content-type': 'application/json'})
    assert r.status_code == 422
