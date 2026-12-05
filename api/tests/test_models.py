import json

import pytest

from app.validation import (
    PayloadTooLargeError,
    SessionValidationError,
    parse_json_bytes,
    validate_session,
)
from conftest import EXAMPLES, load_example

VALID = sorted(p.name for p in EXAMPLES.glob('session-*.synthetic.json'))
INVALID = load_example('invalid-cases.json')


def test_fixture_lists_are_not_empty():
    assert len(VALID) >= 6
    assert len(INVALID) >= 7


@pytest.mark.parametrize('name', VALID)
def test_valid_fixtures_are_accepted(name):
    session = validate_session(load_example(name))
    assert session.id.startswith('synthetic-')


@pytest.mark.parametrize('case', INVALID, ids=[c['file'] for c in INVALID])
def test_invalid_fixtures_are_rejected(case):
    with pytest.raises(SessionValidationError):
        validate_session(load_example(case['file']))


def test_extra_top_level_field_rejected(example):
    session = example('session-draw.synthetic.json')
    session['label'] = 'human'
    with pytest.raises(SessionValidationError):
        validate_session(session)


def test_string_number_not_coerced(example):
    session = example('session-draw.synthetic.json')
    session['events'][1]['tMs'] = '50'
    with pytest.raises(SessionValidationError):
        validate_session(session)


def test_bool_not_accepted_as_number(example):
    session = example('session-draw.synthetic.json')
    session['challengeSeed'] = True
    with pytest.raises(SessionValidationError):
        validate_session(session)


def test_nan_and_infinity_rejected():
    raw = (EXAMPLES / 'session-draw.synthetic.json').read_text(encoding='utf-8')
    for token in ('NaN', 'Infinity', '-Infinity'):
        broken = raw.replace('"tMs":50,', f'"tMs":{token},', 1)
        assert broken != raw
        with pytest.raises(SessionValidationError):
            validate_session(parse_json_bytes(broken.encode()))


def test_event_after_trial_end_rejected(example):
    session = example('session-draw.synthetic.json')
    last = session['events'][-1]
    session['events'].append({
        'trialId': 'tree1', 'attempt': 1, 'kind': 'pointerMove', 'tMs': last['tMs'] + 10,
        'x': 0.5, 'y': 0.5, 'pointerType': 'mouse', 'strokeId': 1,
    })
    with pytest.raises(SessionValidationError):
        validate_session(session)


def test_reversed_time_rejected(example):
    session = example('session-draw.synthetic.json')
    session['events'][2]['tMs'] = 10
    with pytest.raises(SessionValidationError):
        validate_session(session)


def test_trial_outside_protocol_rejected(example):
    session = example('session-draw.synthetic.json')
    session['status'] = 'incomplete'
    end = session['events'][-1]['tMs']
    session['events'].append({'trialId': 'tracking', 'attempt': 1, 'kind': 'trialStart', 'tMs': end + 1,
                              'data': {'width': 600, 'height': 360}})
    with pytest.raises(SessionValidationError):
        validate_session(session)


def test_invalid_date_rejected(example):
    session = example('session-draw.synthetic.json')
    session['createdAt'] = 'yesterday'
    with pytest.raises(SessionValidationError):
        validate_session(session)


def test_running_session_may_have_open_attempt(example):
    session = example('session-draw.synthetic.json')
    session['events'] = session['events'][:-1]
    session['status'] = 'running'
    assert validate_session(session).status == 'running'


def test_large_body_rejected():
    with pytest.raises(PayloadTooLargeError):
        parse_json_bytes(b' ' * (5 * 1024 * 1024 + 1))


def test_too_many_events_rejected(example):
    session = example('session-draw.synthetic.json')
    session['events'] = session['events'] * 9000
    with pytest.raises(PayloadTooLargeError):
        validate_session(session)


def test_invalid_json_rejected():
    with pytest.raises(SessionValidationError):
        parse_json_bytes(b'{not json')


def test_round_trip_keeps_fields(example):
    raw = example('session-full.synthetic.json')
    session = validate_session(raw)
    dumped = session.model_dump(mode='json', exclude_unset=True)
    assert json.loads(json.dumps(dumped)) == json.loads(json.dumps(raw))
