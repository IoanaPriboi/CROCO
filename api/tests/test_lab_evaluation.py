import json
import math
from functools import lru_cache

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.models import LabMetadata
from app.storage import Storage, resolve_db_path
from conftest import EXAMPLES
from factory import make_session

TOKEN = 'test-operator-token'
AUTH = {'Authorization': f'Bearer {TOKEN}'}

# id -> (features cv, change, error), participantGroupId, label, split
PLAN = {
    'r-1': ((0.1, 0.2, 0.02), 'p1', 'human', 'reference'),
    'r-2': ((0.3, 0.4, 0.05), 'p2', 'human', 'reference'),
    'w-h1': ((0.15, 0.25, 0.03), 'p3', 'human', 'weighting'),
    'w-h2': ((0.25, 0.35, 0.04), 'p4', 'human', 'weighting'),
    'w-n1': ((0.0, 0.0, 0.3), 'agent-normal-a', 'agentNormal', 'weighting'),
    'w-n2': ((0.01, 0.05, 0.25), 'agent-normal-a', 'agentNormal', 'weighting'),
    'w-i1': ((0.2, 0.3, 0.3), 'agent-informed-a', 'agentInformed', 'weighting'),
    'w-i2': ((0.22, 0.32, 0.28), 'agent-informed-a', 'agentInformed', 'weighting'),
    'e-h1': ((0.2, 0.3, 0.03), 'p5', 'human', 'evaluation'),
    'e-h2': ((0.12, 0.22, 0.045), 'p6', 'human', 'evaluation'),
    'e-n1': ((0.0, 0.0, 0.3), 'agent-normal-b', 'agentNormal', 'evaluation'),
    'e-n2': ((0.02, 0.01, 0.2), 'agent-normal-b', 'agentNormal', 'evaluation'),
    'e-i1': ((0.18, 0.3, 0.3), 'agent-informed-b', 'agentInformed', 'evaluation'),
    'e-i2': ((0.21, 0.33, 0.27), 'agent-informed-b', 'agentInformed', 'evaluation'),
}
REFERENCE = ['r-1', 'r-2']
WEIGHTING_BASE = ['w-h1', 'w-h2', 'w-n1', 'w-n2']
WEIGHTING_ADAPTED = WEIGHTING_BASE + ['w-i1', 'w-i2']
EVALUATION = ['e-h1', 'e-h2', 'e-n1', 'e-n2', 'e-i1', 'e-i2']


@lru_cache(maxsize=None)
def session(session_id, short_tree1=False):
    return make_session(session_id, *PLAN[session_id][0], short_tree1=short_tree1)


def metadata(session_id):
    _, group, label, split = PLAN[session_id]
    return LabMetadata(participantGroupId=group, label=label, split=split,
                       auditedVisualOnly=None if label == 'human' else True)


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv('CROCO_OPERATOR_TOKEN', TOKEN)
    return TestClient(app, raise_server_exceptions=False)


@pytest.fixture
def storage(client):
    return Storage(resolve_db_path())


@pytest.fixture
def lab(storage):
    """All PLAN sessions saved and labeled by the operator."""
    for session_id in PLAN:
        storage.save_session(session(session_id))
        storage.set_metadata(session_id, metadata(session_id))
    return storage


def recalibrate(client, phase, reference=REFERENCE, weighting=None):
    weighting = weighting if weighting is not None else (WEIGHTING_BASE if phase == 'baseline' else WEIGHTING_ADAPTED)
    return client.post('/api/lab/recalibrate', headers=AUTH,
                       json={'phase': phase, 'referenceIds': reference, 'weightingIds': weighting})


def evaluate(client, version, ids=EVALUATION):
    return client.post('/api/lab/evaluate', headers=AUTH, json={'configVersion': version, 'sessionIds': ids})


def analyze(client, session_id):
    body = json.dumps(session(session_id).model_dump(mode='json', exclude_unset=True))
    return client.post('/api/analyze', content=body, headers={'content-type': 'application/json'})


# ---------- full flow ----------

def test_upload_label_recalibrate_and_evaluate_over_http(client):
    for session_id in PLAN:
        body = json.dumps(session(session_id).model_dump(mode='json', exclude_unset=True))
        assert client.put(f'/api/sessions/{session_id}', content=body,
                          headers={'content-type': 'application/json'}).status_code == 200
        assert client.patch(f'/api/lab/sessions/{session_id}', headers=AUTH,
                            json=metadata(session_id).model_dump()).status_code == 200

    baseline = recalibrate(client, 'baseline')
    assert baseline.status_code == 200, baseline.text
    b = baseline.json()
    assert b['phase'] == 'baseline' and all(math.isclose(w, 1 / 3) for w in b['weights'].values())
    assert b['rules']['referenceSessionIds'] == REFERENCE
    assert b['weightingSessionIds'] == sorted(WEIGHTING_BASE)

    adapted = recalibrate(client, 'adapted')
    assert adapted.status_code == 200, adapted.text
    a = adapted.json()
    assert a['rules'] == b['rules']
    assert math.isclose(a['weights']['drawSpeedCV'], 0.5 / 3)
    assert math.isclose(a['weights']['trackingError'], 1 / 3)

    for config in (b, a):
        r = evaluate(client, config['version'])
        assert r.status_code == 200, r.text
        body = r.json()
        assert body['configVersion'] == config['version']
        assert [x['sessionId'] for x in body['results']] == EVALUATION
        assert all(x['configVersion'] == config['version'] for x in body['results'])
        assert 'label' not in r.text and 'agentNormal' not in r.text  # evaluation output never carries labels


def test_analyze_uses_latest_compatible_config(client, lab):
    before = analyze(client, 'e-n1').json()
    assert before['configVersion'] is None and before['index'] is None

    b = recalibrate(client, 'baseline').json()
    after = analyze(client, 'e-n1').json()
    assert after['configVersion'] == b['version']
    assert math.isclose(after['index'], 1.0)  # all three flagged, each weight 1/3

    a = recalibrate(client, 'adapted').json()
    latest = analyze(client, 'e-n1').json()
    assert latest['configVersion'] == a['version']
    assert math.isclose(latest['index'], 0.5 / 3 + 0.5 / 3 + 1 / 3)


def test_analyze_of_other_cohort_stays_unconfigured(client, lab):
    recalibrate(client, 'baseline')
    r = client.post('/api/analyze', content=(EXAMPLES / 'session-draw.synthetic.json').read_bytes(),
                    headers={'content-type': 'application/json'})
    assert r.json()['configVersion'] is None and r.json()['index'] is None


def test_evaluate_uses_requested_version_not_active(client, lab):
    b = recalibrate(client, 'baseline').json()
    recalibrate(client, 'adapted')
    results = evaluate(client, b['version']).json()['results']
    e_n1 = next(x for x in results if x['sessionId'] == 'e-n1')
    assert e_n1['configVersion'] == b['version'] and math.isclose(e_n1['index'], 1.0)


def test_configs_persist_after_restart(client, lab):
    b = recalibrate(client, 'baseline').json()
    reopened = Storage(resolve_db_path())
    stored = reopened.get_config(b['version'])
    assert stored is not None and stored.model_dump(mode='json') == b


def test_each_recalibration_gets_a_new_version(client, lab):
    first = recalibrate(client, 'baseline').json()['version']
    second = recalibrate(client, 'baseline').json()['version']
    assert first != second


# ---------- leakage and provenance ----------

def test_evaluate_rejects_fitting_sessions(client, lab):
    b = recalibrate(client, 'baseline').json()
    r = evaluate(client, b['version'], EVALUATION + ['w-h1'])
    assert r.status_code == 409 and r.json()['detail']['code'] == 'wrong-split'


def test_recalibrate_rejects_evaluation_sessions(client, lab):
    r = recalibrate(client, 'baseline', weighting=WEIGHTING_BASE + ['e-h1'])
    assert r.status_code == 409 and r.json()['detail']['code'] == 'wrong-split'


def test_same_session_in_reference_and_weighting(client, lab):
    r = recalibrate(client, 'baseline', weighting=WEIGHTING_BASE + ['r-1'])
    assert r.status_code == 409


def test_synthetic_fixtures_rejected(client, storage):
    from app.validation import validate_session
    from conftest import load_example
    storage.save_session(validate_session(load_example('session-complete.synthetic.json')))
    r = recalibrate(client, 'baseline', reference=['synthetic-mvp-complete', 'x'])
    assert r.status_code == 422 and r.json()['detail']['code'] == 'synthetic-session'


def test_unknown_and_unlabeled_sessions(client, lab):
    assert recalibrate(client, 'baseline', reference=['r-1', 'nope']).status_code == 404
    lab.save_session(make_session('r-3', 0.2, 0.3, 0.03))
    r = recalibrate(client, 'baseline', reference=['r-1', 'r-2', 'r-3'])
    assert r.status_code == 422 and r.json()['detail']['code'] == 'missing-metadata'


def test_duplicate_ids_rejected(client, lab):
    r = recalibrate(client, 'baseline', reference=['r-1', 'r-1'])
    assert r.status_code == 422 and r.json()['detail']['code'] == 'duplicate-ids'


def test_metadata_locked_once_used(client, lab):
    assert recalibrate(client, 'baseline').status_code == 200
    r = client.patch('/api/lab/sessions/r-1', headers=AUTH,
                     json={'participantGroupId': 'p1', 'label': 'human', 'split': 'evaluation', 'auditedVisualOnly': None})
    assert r.status_code == 409 and r.json()['detail']['code'] == 'metadata-locked'


def test_adapted_requires_matching_baseline(client, lab):
    r = recalibrate(client, 'adapted')
    assert r.status_code == 422 and r.json()['detail']['code'] == 'no-matching-baseline'
    recalibrate(client, 'baseline', weighting=['w-h1', 'w-h2', 'w-n1', 'w-n2'])
    other = recalibrate(client, 'adapted', weighting=['w-h1', 'w-h2', 'w-n1', 'w-i1', 'w-i2'])
    assert other.status_code == 422  # different normal sessions than the baseline


# ---------- insufficient data ----------

def test_one_reference_person_is_insufficient(client, lab):
    r = recalibrate(client, 'baseline', reference=['r-1'])
    assert r.status_code == 422 and r.json()['detail']['code'] == 'insufficient-data'


def test_ineligible_agent_session_is_excluded_and_explained(client, storage):
    for session_id in PLAN:
        storage.save_session(session(session_id, short_tree1=(session_id == 'w-n2')))
        storage.set_metadata(session_id, metadata(session_id))
    r = recalibrate(client, 'baseline')
    assert r.status_code == 422
    detail = r.json()['detail']
    assert detail['code'] == 'insufficient-data'
    assert 'w-n2' in detail['message'] and 'insufficient-tree1-samples' in detail['message']


def test_evaluation_without_enough_agents(client, lab):
    b = recalibrate(client, 'baseline').json()
    r = evaluate(client, b['version'], ['e-h1', 'e-h2', 'e-n1'])
    assert r.status_code == 422 and 'agentNormal' in r.json()['detail']['message']


def test_adapted_evaluation_needs_informed_runs(client, lab):
    recalibrate(client, 'baseline')
    a = recalibrate(client, 'adapted').json()
    r = evaluate(client, a['version'], ['e-h1', 'e-h2', 'e-n1', 'e-n2'])
    assert r.status_code == 422 and 'agentInformed' in r.json()['detail']['message']


def test_unknown_config_version(client, lab):
    assert evaluate(client, 'baseline-nope').status_code == 404


# ---------- authorization ----------

def test_calibration_endpoints_need_token(client, lab):
    for path, body in (('/api/lab/recalibrate', {'phase': 'baseline', 'referenceIds': [], 'weightingIds': []}),
                       ('/api/lab/evaluate', {'configVersion': 'x', 'sessionIds': []})):
        assert client.post(path, json=body).status_code == 401
        assert client.post(path, json=body, headers={'Authorization': 'Bearer wrong'}).status_code == 401
