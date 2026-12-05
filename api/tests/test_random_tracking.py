"""Synthetic wire/protocol tests. These fixtures are not real tracking recordings."""
import copy
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.validation import validate_session, SessionValidationError
from app.features import extract_features
from app.calibration import cohort_of, fit_rules, CalibrationError
from conftest import load_example


def random_wire_session():
    data = load_example('session-guided.synthetic.json')
    data['protocolId'] = 'full-v3'
    data['id'] = 'synthetic-random-wire'
    for event in data['events']:
        if event['trialId'] == 'tracking' and event['kind'] == 'trialStart':
            event['data'].update(trackingPresentation='random-waypoints-v1', durationMs=20000, targetDiameterPx=20)
    return data


def test_random_protocol_uses_recorded_positions_and_a_separate_cohort():
    old = validate_session(load_example('session-guided.synthetic.json'))
    new = validate_session(random_wire_session())
    # Identical recorded targets yield identical calculations regardless of seed algorithm.
    assert extract_features(old) == extract_features(new)
    assert cohort_of(old) != cohort_of(new)
    with pytest.raises(CalibrationError, match='cohort|protocol|compatible'):
        fit_rules([old, new])
    with TestClient(app) as client:
        assert client.post('/api/analyze', json=random_wire_session()).status_code == 200
        response = client.post('/api/drawing-analysis', json=random_wire_session())
        assert response.status_code == 200
        assert response.json()['protocolId'] == 'full-v3'


@pytest.mark.parametrize('bad', ['missing-marker', 'wrong-marker', 'duration', 'diameter', 'old-protocol', 'missing-guide'])
def test_random_protocol_rejects_mislabeled_stimuli(bad):
    data = random_wire_session()
    marker = next(e['data'] for e in data['events'] if e['trialId'] == 'tracking' and e['kind'] == 'trialStart')
    if bad == 'missing-marker': del marker['trackingPresentation']
    elif bad == 'wrong-marker': marker['trackingPresentation'] = 'legacy-v1'
    elif bad == 'duration': marker['durationMs'] = 15000
    elif bad == 'diameter': marker['targetDiameterPx'] = 40
    elif bad == 'old-protocol': data['protocolId'] = 'full-v2'
    else: del data['events'][0]['data']['drawingPresentation']
    with pytest.raises(SessionValidationError): validate_session(data)


def test_random_protocol_still_accepts_drawing_reminder_and_incomplete_attempts():
    data = random_wire_session()
    start = copy.deepcopy(data['events'][0]); start['tMs'] = 0
    data['status'] = 'incomplete'
    data['events'] = [start,
        {'trialId': 'tree1', 'attempt': 1, 'kind': 'drawingReminder', 'tMs': 30000, 'data': {'elapsedMs': 30000}},
        {'trialId': 'tree1', 'attempt': 1, 'kind': 'trialEnd', 'tMs': 31000, 'data': {'valid': False, 'reason': 'session-stopped'}}]
    assert validate_session(data).status == 'incomplete'
