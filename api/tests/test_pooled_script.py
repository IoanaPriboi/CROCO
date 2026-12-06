import json
import sys
from dataclasses import replace
from pathlib import Path

import pytest

from factory import make_session

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import pooled  # noqa: E402


def setup(tmp_path, humans, agents):
    hf, af = tmp_path / 'humans', tmp_path / 'agent'
    hf.mkdir()
    af.mkdir()
    lines = ['code,collector,split,files,sessionIds,laptopChanges,status,notes']
    for code, split, values in humans:
        name = f'{code}_S1.json'
        (hf / name).write_text(json.dumps(make_session(f'real-{code}', *values, as_dict=True)), encoding='utf-8')
        lines.append(f'{code},G,{split},{name},,,,')
    (tmp_path / 'humans.csv').write_text('\n'.join(lines), encoding='utf-8')
    lines = ['groupId,label,split,sessionFile,sessionId,manifestFile,auditedVisualOnly,notes']
    for i, (label, split, audited, values) in enumerate(agents):
        name = f'agent_{i}.json'
        (af / name).write_text(json.dumps(make_session(f'real-agent-{i}', *values, as_dict=True)), encoding='utf-8')
        lines.append(f'g-{label},{label},{split},{name},,,{audited},')
    (tmp_path / 'agents.csv').write_text('\n'.join(lines), encoding='utf-8')
    return (pooled.human_rows(tmp_path / 'humans.csv', hf) + pooled.agent_rows(tmp_path / 'agents.csv', af))


HUMAN = (0.3, 0.2, 0.01)
HUMANS = [('H1', 'reference', (0.2, 0.1, 0.01)), ('H2', 'reference', (0.4, 0.3, 0.02)),
          ('H3', 'weighting', HUMAN), ('H4', 'weighting', HUMAN), ('H5', 'evaluation', HUMAN)]
FAST = (0.9, 0.9, 0.2)


def test_weights_and_evaluation_follow_the_shared_formula(tmp_path):
    agents = [('agentNormal', 'weighting', 'true', FAST)] * 2 + [('agentInformed', 'weighting', 'true', HUMAN)] * 2 \
        + [('agentNormal', 'evaluation', 'true', FAST)]
    report = pooled.run(setup(tmp_path, HUMANS, agents))
    assert report['errors'] == []
    base = report['configs']['baseline']
    assert all(abs(w - 1 / 3) < 1e-9 for w in base['weights'].values())
    adapted = report['configs']['adapted']
    assert all(abs(w - 1 / 6) < 1e-9 for w in adapted['weights'].values())
    indices = {e['label']: e['index'] for e in base['evaluation']}
    assert indices['human'] == 0 and abs(indices['agentNormal'] - 1) < 1e-9


def test_unaudited_agents_and_agents_in_reference_are_excluded(tmp_path):
    agents = [('agentNormal', 'weighting', 'false', FAST), ('agentNormal', 'reference', 'true', FAST)]
    report = pooled.run(setup(tmp_path, HUMANS, agents))
    problems = {s['file']: s['problem'] for s in report['sessions'] if s['label'] != 'human'}
    assert problems == {'agent_0.json': 'Agent run has no visual-only audit.',
                        'agent_1.json': 'Agent sessions never enter the reference split.'}
    assert 'baseline: Weighting needs at least two agentNormal sessions.' in report['errors']


def test_reference_needs_two_people(tmp_path):
    report = pooled.run(setup(tmp_path, HUMANS[:1], []))
    assert report['errors'] == ['Reference needs sessions from at least two different people.']
    assert 'rules' not in report


def test_report_states_the_pooling_limitation(tmp_path):
    report = pooled.run(setup(tmp_path, HUMANS, []))
    assert 'not a probability' in report['note'] and 'pooled' in report['note']
    assert list(report['screenCheck']) == ['600x360']


@pytest.mark.parametrize('split', ['reference', 'weighting', 'evaluation'])
def test_duplicate_session_ids_stop_fitting(tmp_path, capsys, split):
    rows = setup(tmp_path, HUMANS, [])
    rows.append(replace(rows[0], file='copied.json', group='H6', split=split))
    report = pooled.run(rows)
    assert any('Duplicate session ID real-H1' in error for error in report['errors'])
    assert 'rules' not in report and 'configs' not in report
    pooled.print_report(report)
    assert 'Duplicate session ID real-H1' in capsys.readouterr().out


def test_duplicate_agent_session_cannot_count_as_two_runs(tmp_path):
    rows = setup(tmp_path, HUMANS, [('agentNormal', 'weighting', 'true', FAST)])
    rows.append(replace(rows[-1], file='copied-agent.json', group='other-agent'))
    report = pooled.run(rows)
    assert any('Duplicate session ID real-agent-0' in error for error in report['errors'])
    assert 'rules' not in report and 'configs' not in report


@pytest.mark.parametrize('splits', [('reference', 'weighting'), ('reference', 'evaluation'),
                                   ('weighting', 'evaluation')])
def test_human_group_cannot_cross_splits(tmp_path, splits):
    rows = setup(tmp_path, HUMANS, [])
    person = next(row for row in rows if row.split == splits[0])
    rows.append(replace(person, session_id='different-session', file='repeat.json', split=splits[1]))
    report = pooled.run(rows)
    assert any(f'Human group {person.group} appears in multiple splits' in error
               for error in report['errors'])
    assert 'rules' not in report and 'configs' not in report


def test_repeated_person_within_one_split_and_agent_group_across_splits_are_allowed(tmp_path):
    agents = [('agentNormal', 'weighting', 'true', FAST)] * 2 \
        + [('agentInformed', 'weighting', 'true', HUMAN)] * 2 \
        + [('agentNormal', 'evaluation', 'true', FAST)]
    rows = setup(tmp_path, HUMANS, agents)
    rows.append(replace(rows[0], file='H1_S2.json', session_id='real-H1-second'))
    report = pooled.run(rows)
    assert report['errors'] == []
    assert all(abs(w - 1 / 3) < 1e-9 for w in report['configs']['baseline']['weights'].values())
    assert all(abs(w - 1 / 6) < 1e-9 for w in report['configs']['adapted']['weights'].values())
