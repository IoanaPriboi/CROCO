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
