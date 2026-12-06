"""Synthetic inputs only. Threshold fitting cannot inspect evaluation rows."""
from copy import deepcopy
import pytest
from app.behavioral import fit_records, score_record
from app.models import FeatureValue
from scripts.export_demo_threshold import build_demo_threshold
from test_behavioral import records, row


def separated():
    rows = records()
    rows = [r.model_copy(update={'features': {name: FeatureValue.ok(2) for name in r.features}})
            if r.label == 'agentInformed' else r for r in rows]
    return fit_records(rows, False)


def test_midpoint_uses_conservative_bounds_and_only_weighting():
    report = separated()
    human = next(r for r in report.records if r.split == 'weighting' and r.label == 'human')
    human.features['shapeDistance'] = FeatureValue.missing('test-only')
    expected_high = score_record(human, report, 'adapted').upperBound
    result = build_demo_threshold(report)
    assert result['humanUpperMax'] == expected_high
    assert result['threshold'] == pytest.approx((expected_high + result['agentLowerMin']) / 2)
    changed = deepcopy(report)
    changed = changed.model_copy(update={'records': [r for r in changed.records if r.split != 'evaluation'] + [
        row('evil-evaluation', 'never-read', 'human', 'evaluation', 999)], 'evaluation': []})
    assert build_demo_threshold(changed) == result
    assert 'records' not in result and 'never-read' not in str(result)


def test_overlap_or_insufficient_groups_cannot_produce_a_threshold():
    with pytest.raises(ValueError, match='overlap'):
        build_demo_threshold(fit_records(records(), False))
    report = separated()
    report = report.model_copy(update={'records': [r for r in report.records if r.group != 'h4']})
    with pytest.raises(ValueError, match='weighting'):
        build_demo_threshold(report)


def test_excluded_or_unavailable_weighting_data_is_not_silently_discarded():
    report = separated()
    report = report.model_copy(update={'records': [r.model_copy(update={'exclusionReason': 'test-only'})
        if r.split == 'weighting' else r for r in report.records]})
    with pytest.raises(ValueError, match='unavailable'):
        build_demo_threshold(report)
