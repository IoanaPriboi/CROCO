"""Regression inputs are synthetic, never study evidence."""
from types import SimpleNamespace as NS
import pytest
from test_behavioral import records, row
from app.behavioral import fit_records, score_record
from app.behavioral_features import FACTORS
from app.models import FeatureValue


def test_unified_candidates_and_flat_weights():
    assert set(FACTORS) == {'drawSpeedCV', 'treeSpeedChange', 'trackingError',
        'medianStraightness', 'directionEntropy', 'medianTurnAngleRad', 'medianPauseMs',
        'initialDelayMs', 'shapeDistance', 'textKeyIntervalMs', 'jumpReacquireMs'}
    report = fit_records(records(), False)
    assert report.analysisVersion == 'behavioral-index-v3'
    assert all(c.weight == pytest.approx(1/11) for c in report.phases['baseline'].values())
    assert score_record(row('e', 'e', 'agentNormal', 'evaluation', 2), report, 'baseline').index == pytest.approx(1)


def test_missing_reference_is_disabled_explicitly_without_crash_or_budget_redistribution():
    rows = records()
    for r in rows[:2]: r.features['shapeDistance'] = FeatureValue.missing('no-shape')
    report = fit_records(rows, False)
    assert report.phases['baseline']['shapeDistance'].weight == 0
    assert report.phases['baseline']['shapeDistance'].reason == 'insufficient-reference-people'
    assert report.phases['baseline']['trackingError'].weight == pytest.approx(1/11)


def tracking(points, end=6500):
    events = [NS(trialId='tracking', attempt=1, kind='trialStart', tMs=0, x=None, y=None,
                 data={'width':600,'height':360})]
    events += [NS(kind='targetSample',tMs=t,x=.8,y=.5,data={}) for t in range(0,end,50)]
    events += [NS(kind='targetJump',tMs=1000,x=.8,y=.5,data={})]
    events += [NS(kind='pointerMove',tMs=t,x=x,y=.5,data={},pointerType='mouse') for t,x in points]
    events += [NS(kind='trialEnd',tMs=end,x=None,y=None,data={'valid':True})]
    for e in events: e.trialId='tracking'; e.attempt=1
    return NS(events=sorted(events,key=lambda e:e.tMs))


def test_reacquisition_requires_observations_and_reports_censoring_as_missing():
    from app.behavioral_features import jump_reacquire
    assert jump_reacquire(tracking([(900,.2)])).value is None
    assert jump_reacquire(tracking([(1100,.5),(1400,.79)])).value == 400
    result = jump_reacquire(tracking([(t,.2) for t in range(1000,6100,100)]))
    assert result.value is None and 'censored' in result.reason


def test_text_uses_single_character_insert_events_not_paste_or_deletions():
    from app.behavioral_features import text_key_interval
    def session(types):
        events=[NS(trialId='text',attempt=1,kind='trialStart',tMs=0,data={})]
        events += [NS(trialId='text',attempt=1,kind='textEdit',tMs=t,
            data={'inputType':typ,'length':length,'isDeletion':False}) for t,typ,length in types]
        events += [NS(trialId='text',attempt=1,kind='trialEnd',tMs=1000,data={'valid':True})]
        return NS(events=events)
    assert text_key_interval(session([(100,'insertText',1),(300,'insertText',2),(600,'insertText',3)])).value == 250
    assert text_key_interval(session([(100,'insertFromPaste',2),(300,'insertFromPaste',4),(600,'insertFromPaste',6)])).value is None
