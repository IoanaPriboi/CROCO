import inspect
import math

import pytest

from app.calibration import (
    NO_EVIDENCE_MESSAGE,
    CalibrationError,
    assess,
    fit_rules,
    fit_weights,
    flag,
    weight_from_rates,
)
from app.models import Bounds, DatasetEntry, WeightConfig
from app.validation import validate_session
from factory import make_session


def close(a, b):
    return math.isclose(a, b, rel_tol=1e-9, abs_tol=1e-9)


def entry(session, group, label='human', audited=None):
    return DatasetEntry(session=session, participantGroupId=group, label=label, split='weighting',
                        auditedVisualOnly=audited)


def reference():
    return [make_session('r-1', 0.1, 0.2, 0.02), make_session('r-2', 0.3, 0.4, 0.05)]


def weighting(phase='baseline'):
    rows = [
        entry(make_session('w-h1', 0.15, 0.25, 0.03), 'p3'),
        entry(make_session('w-h2', 0.25, 0.35, 0.04), 'p4'),
        entry(make_session('w-n1', 0.0, 0.0, 0.3), 'agent-normal', 'agentNormal', True),
        entry(make_session('w-n2', 0.01, 0.05, 0.25), 'agent-normal', 'agentNormal', True),
    ]
    if phase == 'adapted':
        rows += [
            entry(make_session('w-i1', 0.2, 0.3, 0.3), 'agent-informed', 'agentInformed', True),
            entry(make_session('w-i2', 0.22, 0.32, 0.28), 'agent-informed', 'agentInformed', True),
        ]
    return rows


# ---------- formula ----------

@pytest.mark.parametrize('d, f, expected', [(0.8, 0.2, 0.2), (0.4, 0.2, 1 / 15), (0.1, 0.2, 0.0), (0.2, 0.2, 0.0)])
def test_weight_formula(d, f, expected):
    assert close(weight_from_rates(d, f), expected)


def test_adapted_weight_uses_mean_of_agent_rates():
    assert close(weight_from_rates(0.8, 0.2, informed_d=0.2), 0.1)


def test_boundary_values_are_not_flagged():
    bounds = Bounds(lower=0.1, upper=0.3)
    assert flag(0.1, bounds) is False and flag(0.3, bounds) is False
    assert flag(0.0999, bounds) is True and flag(0.3001, bounds) is True


# ---------- rules ----------

def test_fit_rules_uses_min_and_max():
    rules = fit_rules(reference())
    assert close(rules.rules['drawSpeedCV'].lower, 0.1) and close(rules.rules['drawSpeedCV'].upper, 0.3)
    assert close(rules.rules['treeSpeedChange'].lower, 0.2) and close(rules.rules['treeSpeedChange'].upper, 0.4)
    assert close(rules.rules['trackingError'].lower, 0.02) and close(rules.rules['trackingError'].upper, 0.05)
    assert rules.referenceSessionIds == ['r-1', 'r-2']
    assert (rules.protocolId, rules.inputMode, rules.surface.width, rules.surface.height) == ('mvp-v1', 'mouse', 600, 360)


def test_fit_rules_needs_two_sessions():
    with pytest.raises(CalibrationError) as exc:
        fit_rules(reference()[:1])
    assert exc.value.code == 'insufficient-data'


def test_fit_rules_rejects_missing_features():
    with pytest.raises(CalibrationError) as exc:
        fit_rules([make_session('r-1', 0.1, 0.2, 0.02), make_session('r-2', 0.3, 0.4, 0.05, short_tree1=True)])
    assert exc.value.code == 'ineligible-session'


def test_fit_rules_rejects_incomplete_session():
    raw = make_session('r-2', 0.3, 0.4, 0.05, as_dict=True)
    raw['status'] = 'incomplete'
    with pytest.raises(CalibrationError):
        fit_rules([make_session('r-1', 0.1, 0.2, 0.02), validate_session(raw)])


def test_fit_rules_rejects_mixed_cohorts():
    raw = make_session('r-2', 0.3, 0.4, 0.05, as_dict=True)
    for e in raw['events']:
        if e['kind'] == 'trialStart':
            e['data'] = {'width': 500, 'height': 300}  # same session shape, smaller surface
    with pytest.raises(CalibrationError) as exc:
        fit_rules([make_session('r-1', 0.1, 0.2, 0.02), validate_session(raw)])
    assert exc.value.code == 'incompatible-cohort'


def test_fit_rules_rejects_duplicates():
    s = make_session('r-1', 0.1, 0.2, 0.02)
    with pytest.raises(CalibrationError):
        fit_rules([s, s])


# ---------- weights ----------

def test_baseline_counts_and_weights():
    config = fit_weights(fit_rules(reference()), weighting(), 'baseline')
    for name in ('drawSpeedCV', 'treeSpeedChange', 'trackingError'):
        c = config.counts[name]
        assert (c.humanFlagged, c.humanValid, c.normalFlagged, c.normalValid) == (0, 2, 2, 2)
        assert (c.informedFlagged, c.informedValid) == (0, 0)
        assert close(config.weights[name], 1 / 3)  # D=1, F=0
    assert config.phase == 'baseline' and config.version.startswith('baseline-')
    assert config.weightingSessionIds == ['w-h1', 'w-h2', 'w-n1', 'w-n2']


def test_adapted_lowers_weights_the_informed_agent_evades():
    rules = fit_rules(reference())
    config = fit_weights(rules, weighting('adapted'), 'adapted')
    # informed agent stays inside the human range for drawing, so D=(1+0)/2
    assert close(config.weights['drawSpeedCV'], 0.5 / 3)
    assert close(config.weights['treeSpeedChange'], 0.5 / 3)
    # both strategies miss the dot
    assert close(config.weights['trackingError'], 1 / 3)
    assert config.counts['drawSpeedCV'].informedValid == 2
    assert config.rules == rules  # rules are reused, not refit


def test_false_alarms_reduce_weight():
    rows = weighting()
    rows[0] = entry(make_session('w-h1', 0.5, 0.25, 0.03), 'p3')  # human outside the drawSpeedCV range
    config = fit_weights(fit_rules(reference()), rows, 'baseline')
    assert config.counts['drawSpeedCV'].humanFlagged == 1
    assert close(config.weights['drawSpeedCV'], (1 - 0.5) / 3)


def test_weights_are_not_renormalized():
    config = fit_weights(fit_rules(reference()), weighting('adapted'), 'adapted')
    assert not close(sum(config.weights.values()), 1.0)


@pytest.mark.parametrize('drop, phase', [
    (lambda r: [e for e in r if e.participantGroupId != 'p4'], 'baseline'),
    (lambda r: [e for e in r if e.session.id != 'w-n2'], 'baseline'),
    (lambda r: [e for e in r if e.session.id != 'w-i2'], 'adapted'),
])
def test_missing_group_blocks_fitting(drop, phase):
    with pytest.raises(CalibrationError) as exc:
        fit_weights(fit_rules(reference()), drop(weighting(phase)), phase)
    assert exc.value.code == 'insufficient-data'


def test_baseline_rejects_informed_sessions():
    with pytest.raises(CalibrationError) as exc:
        fit_weights(fit_rules(reference()), weighting('adapted'), 'baseline')
    assert exc.value.code == 'invalid-phase'


def test_unaudited_agent_rejected():
    rows = weighting()
    rows[2] = entry(rows[2].session, 'agent-normal', 'agentNormal', None)
    with pytest.raises(CalibrationError) as exc:
        fit_weights(fit_rules(reference()), rows, 'baseline')
    assert exc.value.code == 'unaudited-agent'


def test_reference_session_cannot_be_in_weighting():
    rows = weighting()
    rows[0] = entry(make_session('r-1', 0.1, 0.2, 0.02), 'p3')
    with pytest.raises(CalibrationError) as exc:
        fit_weights(fit_rules(reference()), rows, 'baseline')
    assert exc.value.code == 'split-overlap'


def test_missing_feature_is_not_counted_as_flag():
    rows = weighting()
    rows[3] = entry(make_session('w-n2', 0.0, 0.0, 0.3, short_tree1=True), 'agent-normal', 'agentNormal', True)
    with pytest.raises(CalibrationError) as exc:
        fit_weights(fit_rules(reference()), rows, 'baseline')
    assert exc.value.code == 'ineligible-session'


# ---------- assess ----------

def baseline_config():
    return fit_weights(fit_rules(reference()), weighting(), 'baseline')


def test_assess_signature_has_no_label():
    assert list(inspect.signature(assess).parameters) == ['session', 'config']


def test_index_is_sum_of_flagged_weights():
    config = baseline_config()
    inside = assess(make_session('e-1', 0.2, 0.3, 0.03), config)
    assert inside.index == 0 and all(v is False for v in inside.flags.model_dump().values())
    two_flags = assess(make_session('e-2', 0.0, 0.0, 0.03), config)
    assert close(two_flags.index, 2 / 3)
    assert two_flags.configVersion == config.version
    assert 'not a probability' in two_flags.message


def test_all_zero_weights_give_no_verdict():
    config = baseline_config()
    zero = WeightConfig(**{**config.model_dump(), 'weights': {k: 0.0 for k in config.weights}})
    result = assess(make_session('e-1', 0.0, 0.0, 0.3), zero)
    assert result.index == 0 and result.message == NO_EVIDENCE_MESSAGE
    assert 'human' not in result.message.lower()


def test_incomplete_session_gets_flags_but_no_index():
    raw = make_session('e-1', 0.0, 0.0, 0.3, as_dict=True)
    raw['status'] = 'incomplete'
    result = assess(validate_session(raw), baseline_config())
    assert result.index is None
    assert result.flags.drawSpeedCV is True


def test_missing_feature_gives_null_flag_and_no_index():
    result = assess(make_session('e-1', 0.2, 0.3, 0.03, short_tree1=True), baseline_config())
    assert result.flags.drawSpeedCV is None and result.index is None
    assert 'insufficient-tree1-samples' in result.message


def test_incompatible_session_has_no_flags():
    raw = make_session('e-1', 0.0, 0.0, 0.3, as_dict=True)
    for e in raw['events']:
        if e['kind'] in ('trialStart',):
            e['data'] = {'width': 500, 'height': 300}
    result = assess(validate_session(raw), baseline_config())
    assert result.index is None and all(v is None for v in result.flags.model_dump().values())
    assert 'surface size' in result.message
