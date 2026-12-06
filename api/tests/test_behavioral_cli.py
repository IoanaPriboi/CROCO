import json
import sys
from pathlib import Path
from factory import make_session

sys.path.insert(0, str(Path(__file__).parents[1] / 'scripts'))
import behavioral as cli


def test_describe_reuses_export_without_inventing_metadata(tmp_path):
    source = tmp_path / 'human.json'
    source.write_text(json.dumps(make_session('recorded-id-test-only', .3, .2, .01, as_dict=True)))
    original = source.read_bytes()
    out = tmp_path / 'reports'
    assert cli.main(['--describe-only', str(source), '--out', str(out)]) == 0
    assert source.read_bytes() == original
    report = json.loads(next(out.glob('*.json')).read_text())
    assert report['descriptiveOnly'] is True
    assert 'label' not in report['sessions'][0] and 'split' not in report['sessions'][0]
    assert report['sessions'][0]['features']['shapeDistance']['value'] is not None


def test_database_input_is_read_only_and_uses_existing_metadata(tmp_path):
    from app.storage import Storage
    from app.models import LabMetadata
    db = tmp_path / 'input.sqlite3'
    storage = Storage(db)
    session = make_session('db-test-only', .3, .2, .01)
    storage.save_session(session)
    storage.set_metadata(session.id, LabMetadata(participantGroupId='h1', label='human',
                                                 split='evaluation', auditedVisualOnly=None))
    original = db.read_bytes()
    rows = cli.read_database(db)
    assert rows[0].metadata.participantGroupId == 'h1'
    assert rows[0].metadata.split == 'evaluation'
    assert db.read_bytes() == original


def test_both_cli_names_emit_same_report_as_api_engine_without_overwriting(tmp_path):
    import extended
    from app.behavioral import build_report
    from app.storage import Storage
    from app.models import LabMetadata
    db = tmp_path / 'lab.sqlite3'
    storage = Storage(db)
    for i, (label, split, group) in enumerate([
        ('human','reference','r1'), ('human','reference','r2'),
        ('human','weighting','w1'), ('human','weighting','w2'),
        ('agentNormal','weighting','n'), ('agentNormal','weighting','n'),
        ('agentInformed','weighting','i'), ('agentInformed','weighting','i'),
        ('human','evaluation','e'),
    ]):
        session = make_session(f'cli-unit-{i}', .1+i*.01, .2, .01)
        storage.save_session(session)
        storage.set_metadata(session.id, LabMetadata(participantGroupId=group, label=label,
            split=split, auditedVisualOnly=None if label == 'human' else True))
    original = db.read_bytes()
    expected = build_report(cli.read_database(db), True).model_dump(mode='json')
    args = ['--database', str(db), '--pool-surfaces', '--out', str(tmp_path / 'out')]
    assert cli.main(args) == 0
    assert extended.main(args) == 0
    outputs = list((tmp_path / 'out').glob('*.json'))
    assert len(outputs) == 2
    assert all(json.loads(p.read_text()) == expected for p in outputs)
    assert db.read_bytes() == original
