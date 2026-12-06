"""Synthetic unit inputs only; never participant evidence."""
from copy import deepcopy

import pytest

from factory import make_session
from app.models import FeatureValue, LabMetadata, LabSession
from app.http_utils import ApiException
from app.behavioral_features import extract_behavioral, FACTORS
from app.behavioral import build_report, fit_records, score_record, spearman
from app.behavioral_models import BehavioralRecord


def row(sid, group, label, split, value=0.5, **overrides):
    values = {name: FeatureValue.ok(overrides.get(name, value)) for name in FACTORS}
    return BehavioralRecord(sessionId=sid, group=group, label=label, split=split,
                            protocolId='mvp-v1', inputMode='mouse', surface='600x360',
                            features=values, exclusionReason=None)


def records():
    return [row('r1', 'h1', 'human', 'reference', 0), row('r2', 'h2', 'human', 'reference', 1),
            row('w1', 'h3', 'human', 'weighting'), row('w2', 'h4', 'human', 'weighting'),
            row('n1', 'normal', 'agentNormal', 'weighting', 2),
            row('n2', 'normal', 'agentNormal', 'weighting', 2),
            row('i1', 'informed', 'agentInformed', 'weighting', 0.5),
            row('i2', 'informed', 'agentInformed', 'weighting', 0.5),
            row('e1', 'h5', 'human', 'evaluation', 0.5)]


def test_extracts_shape_construction_pauses_and_tracking_from_real_event_format():
    values = extract_behavioral(make_session('test-only', .4, .2, .03))
    assert set(values) == set(FACTORS)
    assert values['drawSpeedCV'].value == pytest.approx(.4)
    assert values['medianPauseMs'].value is None
    assert values['medianTurnAngleRad'].value == 0
    assert values['shapeDistance'].value == pytest.approx(0, abs=1e-12)
    assert values['trackingError'].value == pytest.approx(.03)


def test_rank_correlation_handles_ties_and_constant_columns():
    assert spearman([1, 2, 2, 4], [4, 3, 3, 1]) == pytest.approx(-1)
    assert spearman([1, 1, 1], [1, 2, 3]) is None
    assert spearman([1, 2, 3, 4, 5], [5, 6, 7, 8, 7]) == pytest.approx(.8207826816681233)


def test_displayed_shape_survives_timing_gaps_without_inventing_velocity():
    from app.validation import validate_session
    from app.drawing_analysis import describe_drawing
    data = make_session('long-gap-unit-test', .4, .2, .03, as_dict=True)
    # Both rendered polylines are still straight; stretch time, not coordinates.
    for event in data['events']:
        event['tMs'] *= 10
    session = validate_session(data)
    assert describe_drawing(session).comparison['shapeDistance'].value is None
    values = extract_behavioral(session)
    assert values['shapeDistance'].value == pytest.approx(0, abs=1e-12)
    assert values['drawSpeedCV'].value is None


def test_opposite_drawing_direction_preserves_shape():
    from app.validation import validate_session
    data = make_session('reverse-path-unit-test', .2, 0, .03, as_dict=True)
    points = [e for e in data['events'] if e['trialId'] == 'tree2' and 'x' in e]
    coords = [(e['x'], e['y']) for e in points][::-1]
    for event, (x, y) in zip(points, coords): event['x'], event['y'] = x, y
    values = extract_behavioral(validate_session(data))
    assert values['shapeDistance'].value == pytest.approx(0, abs=1e-12)


def test_nonzero_between_stroke_pause_and_stroke_count():
    from app.validation import validate_session
    data = make_session('pause-unit-test', .2, 0, .03, as_dict=True)
    points = [deepcopy(e) for e in data['events'] if e['trialId'] == 'tree1' and 'x' in e]
    for event in points: event['tMs'] += 700; event['strokeId'] = 2
    end = next(e for e in data['events'] if e['trialId'] == 'tree1' and e['kind'] == 'trialEnd')
    end['tMs'] += 700
    data['events'].extend(points)
    data['events'].sort(key=lambda event: event['tMs'])
    values = extract_behavioral(validate_session(data))
    assert values['medianPauseMs'].value is None  # Tree 2 has no between-stroke pause.


def test_cancelled_stroke_is_not_a_complete_shape():
    from app.validation import validate_session
    data = make_session('cancel-unit-test', .2, 0, .03, as_dict=True)
    up = next(e for e in data['events'] if e['trialId'] == 'tree1' and e['kind'] == 'pointerUp')
    up['kind'] = 'pointerCancel'
    values = extract_behavioral(validate_session(data))
    assert values['shapeDistance'].value is None
    assert values['medianPauseMs'].value is None


def test_factor_budgets_and_shared_baseline_adapted_selection():
    report = fit_records(records(), False)
    assert set(report.phases) == {'baseline', 'adapted'}
    assert all(f.weight == pytest.approx(1/11) for f in report.phases['baseline'].values())
    assert all(f.weight == pytest.approx(1/22) for f in report.phases['adapted'].values())
    result = score_record(row('a', 'agent', 'agentNormal', 'evaluation', 2), report, 'baseline')
    assert result.index == pytest.approx(1)
    assert all(f.contribution == pytest.approx(1/11) for f in result.contributions.values())
    assert report.evaluation[0].results['baseline'].index == 0


def test_evaluation_cannot_change_fit_or_redundancy():
    original = fit_records(records(), False)
    changed = records()[:-1] + [row('new', 'h99', 'human', 'evaluation', 100)]
    other = fit_records(changed, False)
    assert other.configVersion == original.configVersion
    assert other.factors == original.factors
    assert other.phases == original.phases


def test_person_balanced_weighting_not_session_balanced():
    data = records()
    data[2] = row('w1', 'h3', 'human', 'weighting', 2)
    data.extend(row(f'repeat-{i}', 'h3', 'human', 'weighting', 2) for i in range(8))
    report = fit_records(data, False)
    assert all(f.humanMean == .5 and f.weight == pytest.approx(1/22) for f in report.phases['baseline'].values())


def test_correlated_factors_are_not_counted_again_and_evaluation_people_do_not_count():
    data = records() + [row(f'rr{i}', f'href{i}', 'human', 'reference', i / 10) for i in range(4)]
    report = fit_records(data, False)
    assert report.factors['shapeDistance'].retained
    assert report.factors['drawSpeedCV'].redundantWith == 'shapeDistance'
    assert not report.factors['drawSpeedCV'].retained
    assert report.phases['baseline']['drawSpeedCV'].weight == 0
    small = records() + [row(f'extra-e{i}', f'he{i}', 'human', 'evaluation', i) for i in range(10)]
    assert all(f.retained for f in fit_records(small, False).factors.values())


def test_missing_factor_produces_bounds_without_imputation_or_renormalization():
    report = fit_records(records(), False)
    sample = row('e', 'he', 'human', 'evaluation', 2)
    sample.features['shapeDistance'] = FeatureValue.missing('incomplete-path-observation')
    result = score_record(sample, report, 'baseline')
    assert result.index is None
    assert result.lowerBound == pytest.approx(10/11) and result.upperBound == pytest.approx(1)
    assert result.coverage == pytest.approx(10/11)
    assert result.contributions['shapeDistance'].score is None
    assert result.contributions['shapeDistance'].missing == ['shapeDistance']


def test_missing_weighting_disables_factor_explicitly_without_redistributing_budget():
    data = records()
    for r in data:
        if r.label == 'agentNormal':
            r.features['trackingError'] = FeatureValue.missing('insufficient-tracking-coverage')
    report = fit_records(data, False)
    assert report.phases['baseline']['trackingError'].weight == 0
    assert report.phases['baseline']['trackingError'].reason == 'insufficient-factor-weighting-data'
    assert report.phases['baseline']['shapeDistance'].weight == pytest.approx(1/11)
    assert report.evaluation[0].results['baseline'].index == 0


@pytest.mark.parametrize('bad', ['duplicate', 'split', 'protocol', 'surface'])
def test_rejects_identity_and_cohort_errors(bad):
    data = records()
    if bad == 'duplicate': data.append(deepcopy(data[0]))
    if bad == 'split': data.append(row('other', 'h1', 'human', 'evaluation'))
    if bad == 'protocol': data[-1] = data[-1].model_copy(update={'protocolId': 'full-v3'})
    if bad == 'surface': data[-1] = data[-1].model_copy(update={'surface': '840x504'})
    with pytest.raises(ApiException): fit_records(data, False)


def test_explicit_pooling_is_recorded_and_incomplete_sessions_never_scored():
    data = records()
    data[-1] = data[-1].model_copy(update={'surface': '840x504'})
    assert fit_records(data, True).poolSurfaces is True
    sample = LabSession(session=make_session('incomplete', .3, .2, .01).model_copy(update={'status': 'incomplete'}),
                        metadata=LabMetadata(participantGroupId='h', label='human', split='evaluation', auditedVisualOnly=None))
    report = build_report([sample], pool_surfaces=True)
    assert report.records[0].exclusionReason == 'incomplete-session'
    assert report.evaluation[0].results['baseline'].index is None
