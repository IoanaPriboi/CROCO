"""Synthetic protocol checks; no participant recordings or fitted thresholds."""
import copy
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.validation import validate_session, SessionValidationError
from app.features import extract_features
from app.calibration import cohort_of, fit_rules, CalibrationError
from conftest import load_example


def guided():
    data = load_example('session-full.synthetic.json')
    data['protocolId'] = 'full-v2'
    data['id'] = 'synthetic-guided-full'
    for event in data['events']:
        if event['trialId'] in ('tree1', 'tree2') and event['kind'] == 'trialStart':
            event['data'].update(drawingPresentation='single-tree-soft-30s-v1', guideTargetMs=30000)
    return data


def reminder_session():
    data = guided()
    data['status'] = 'incomplete'
    data['events'] = [dict(data['events'][0], tMs=100),
        {'trialId':'tree1','attempt':1,'kind':'drawingReminder','tMs':30100,'data':{'elapsedMs':30000}},
        {'trialId':'tree1','attempt':1,'kind':'trialEnd','tMs':31100,'data':{'valid':False,'reason':'session-stopped'}}]
    return data


def test_new_protocol_preserves_features_but_has_a_distinct_calibration_cohort():
    old = validate_session(load_example('session-full.synthetic.json'))
    new = validate_session(guided())
    assert extract_features(old) == extract_features(new)
    assert cohort_of(old) != cohort_of(new)
    with pytest.raises(CalibrationError, match='cohort|protocol|compatible'):
        fit_rules([old, new])
    with TestClient(app) as client:
        response = client.post('/api/drawing-analysis', json=guided())
        assert response.status_code == 200
        assert response.json()['protocolId'] == 'full-v2'


def test_reminder_round_trips_without_ending_the_trial():
    data = reminder_session()
    assert validate_session(data).events[1].kind == 'drawingReminder'
    with TestClient(app) as client:
        assert client.post('/api/analyze', json=data).status_code == 200


@pytest.mark.parametrize('bad', ['early','duplicate','wrong-trial','missing-marker','old-protocol','future-elapsed'])
def test_rejects_malformed_guide_data(bad):
    data = reminder_session()
    if bad == 'early': data['events'][1]['tMs'] = 30099
    elif bad == 'duplicate': data['events'].insert(2, copy.deepcopy(data['events'][1]))
    elif bad == 'wrong-trial': data['events'][1]['trialId'] = 'text'
    elif bad == 'missing-marker': del data['events'][0]['data']['drawingPresentation']
    elif bad == 'old-protocol': data['protocolId'] = 'full-v1'
    else: data['events'][1]['data']['elapsedMs'] = 30001
    with pytest.raises(SessionValidationError): validate_session(data)
