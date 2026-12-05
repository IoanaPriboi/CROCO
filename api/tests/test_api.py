import json
import math

import pytest
from fastapi.testclient import TestClient

from app.main import app
from conftest import EXAMPLES, load_example

client = TestClient(app, raise_server_exceptions=False)


def raw(name):
    return (EXAMPLES / name).read_bytes()


def post(body: bytes):
    return client.post('/api/analyze', content=body, headers={'content-type': 'application/json'})


def no_traceback(response):
    text = response.text
    assert 'Traceback' not in text and 'File "' not in text


def test_health():
    r = client.get('/api/health')
    assert r.status_code == 200 and r.json() == {'status': 'ok'}


def test_analyze_complete_fixture():
    r = post(raw('session-complete.synthetic.json'))
    assert r.status_code == 200
    body = r.json()
    expected = load_example('analysis-unconfigured.synthetic.json')
    assert body['sessionId'] == expected['sessionId']
    assert set(body) == {'sessionId', 'features', 'configVersion', 'flags', 'index', 'message'}
    for name, value in expected['features'].items():
        assert math.isclose(body['features'][name]['value'], value['value'], abs_tol=1e-9)
    assert body['configVersion'] is None and body['index'] is None
    assert all(v is None for v in body['flags'].values())


def test_analyze_incomplete_fixture():
    r = post(raw('session-incomplete.synthetic.json'))
    assert r.status_code == 200
    assert r.json()['features']['trackingError'] == {'value': None, 'reason': 'missing-tracking'}


@pytest.mark.parametrize('case', load_example('invalid-cases.json'), ids=lambda c: c['file'])
def test_invalid_fixtures_give_422(case):
    r = post(raw(case['file']))
    assert r.status_code == 422
    detail = r.json()['detail']
    assert detail['code'] and detail['message']
    no_traceback(r)


@pytest.mark.parametrize('body', [b'{not json', b'[]', b'', b'{"tMs": NaN}'])
def test_malformed_bodies_give_422(body):
    r = post(body)
    assert r.status_code == 422
    no_traceback(r)


def test_participant_label_is_not_accepted():
    session = load_example('session-complete.synthetic.json')
    session['label'] = 'human'
    r = post(json.dumps(session).encode())
    assert r.status_code == 422


def test_body_over_5_mib_gives_413():
    r = post(b' ' * (5 * 1024 * 1024 + 1))
    assert r.status_code == 413
    assert r.json()['detail']['code'] == 'payload-too-large'
    no_traceback(r)


def test_analyze_does_not_store_anything():
    # Stateless: same request twice gives identical results and no save endpoint is implied.
    a = post(raw('session-full.synthetic.json')).json()
    b = post(raw('session-full.synthetic.json')).json()
    assert a == b
