import sys
from pathlib import Path
from types import SimpleNamespace as NS

from factory import make_session

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import extended  # noqa: E402


def ev(trial, kind, t, attempt=1, x=None, y=None, data=None):
    return NS(trialId=trial, attempt=attempt, kind=kind, tMs=t, x=x, y=y, data=data or {})


def text_session(times, deletions=(), attempt=1):
    events = [ev('text', 'trialStart', 0, attempt)]
    events += [ev('text', 'textEdit', t, attempt, data={'isDeletion': t in deletions}) for t in times]
    return NS(events=events)


def test_text_key_interval_is_median_gap_between_insertions():
    assert extended.text_key_interval(text_session([0, 100, 300, 600])) == 200


def test_text_key_interval_ignores_deletions_and_needs_three_insertions():
    assert extended.text_key_interval(text_session([0, 50, 100, 400], deletions=(50,))) == 200
    assert extended.text_key_interval(text_session([0, 100])) is None
    assert extended.text_key_interval(NS(events=[])) is None


def test_text_key_interval_uses_last_attempt_only():
    s = text_session([0, 5, 10, 15])
    s.events += text_session([0, 1000, 2000], attempt=2).events
    assert extended.text_key_interval(s) == 1000


def tracking_session(pointer_points, jumps=(1000,)):
    events = [ev('tracking', 'trialStart', 0, data={'width': 600, 'height': 360})]
    for t in range(0, 6001, 50):
        tx = 0.8 if any(t >= j for j in jumps) else 0.2
        events.append(ev('tracking', 'targetSample', t, x=tx, y=0.5))
    events += [ev('tracking', 'targetJump', j, x=0.8, y=0.5) for j in jumps]
    events += [ev('tracking', 'pointerMove', t, x=px, y=0.5) for t, px in pointer_points]
    events.append(ev('tracking', 'trialEnd', 6500, data={'valid': True}))
    events.sort(key=lambda e: e.tMs)
    return NS(events=events)


def test_jump_reacquire_measures_time_back_near_target():
    s = tracking_session([(900, 0.2), (1100, 0.5), (1400, 0.79)])
    assert extended.jump_reacquire(s) == 400


def test_jump_reacquire_records_window_when_never_back():
    s = tracking_session([(1100, 0.2), (3000, 0.3)])
    assert extended.jump_reacquire(s) == extended.REACQUIRE_WINDOW_MS


def test_jump_reacquire_without_jumps_is_missing():
    assert extended.jump_reacquire(tracking_session([(1100, 0.8)], jumps=())) is None


def test_contract_features_match_the_shared_code():
    f = extended.features_of(make_session('real-1', 0.1, 0.2, 0.02))
    assert abs(f['drawSpeedCV'] - 0.1) < 1e-6 and abs(f['trackingError'] - 0.02) < 1e-6
    assert f['textKeyIntervalMs'] is None and f['jumpReacquireMs'] is None


def row(group, label, split, **values):
    features = {n: values.get(n) for n in extended.CANDIDATES}
    return {'file': f'{group}.json', 'group': group, 'label': label, 'split': split, 'surface': '600x360',
            'complete': True, 'features': features}


def test_weights_use_all_candidates_and_missing_is_never_flagged():
    human = dict(trackingError=0.01)
    rows = [row('H1', 'human', 'reference', trackingError=0.005), row('H2', 'human', 'reference', trackingError=0.02),
            row('H3', 'human', 'weighting', **human), row('H4', 'human', 'weighting', **human),
            row('A1', 'agentNormal', 'weighting', trackingError=0.2), row('A2', 'agentNormal', 'weighting', trackingError=0.2),
            row('E1', 'agentNormal', 'evaluation', trackingError=0.2), row('E2', 'agentNormal', 'evaluation')]
    report = extended.run(rows)
    base = report['configs']['baseline']
    assert abs(base['weights']['trackingError'] - 1 / extended.K) < 1e-9
    assert sum(base['weights'].values()) == base['weights']['trackingError']
    idx = {e['file']: e for e in base['evaluation']}
    assert abs(idx['E1.json']['index'] - 1 / extended.K) < 1e-9
    assert idx['E2.json']['index'] == 0 and 'trackingError' in idx['E2.json']['missing']
    assert 'not a probability' in report['note']
