import json
import sqlite3
import sys
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.storage import Storage, resolve_db_path
from conftest import EXAMPLES
from factory import make_session

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import collect  # noqa: E402


def write(folder: Path, name: str, payload) -> Path:
    path = folder / name
    path.write_text(payload if isinstance(payload, str) else json.dumps(payload), encoding='utf-8')
    return path


def test_check_reports_eligible_session_and_cohort(tmp_path):
    write(tmp_path, 'p01-L1.json', make_session('real-1', 0.1, 0.2, 0.02, as_dict=True))
    [r] = collect.check_folder(tmp_path)
    assert r.valid and r.problem is None
    assert r.session_id == 'real-1' and r.cohort == 'mvp-v1, mouse, 600x360'
    assert r.features['trackingError'] == pytest.approx(0.02)


def test_check_explains_ineligible_and_invalid_files(tmp_path):
    write(tmp_path, 'a-short.json', make_session('real-2', 0.1, 0.2, 0.02, short_tree1=True, as_dict=True))
    write(tmp_path, 'b-broken.json', '{"not": "a session"}')
    write(tmp_path, 'c-text.json', 'not json')
    short, broken, text = collect.check_folder(tmp_path)
    assert short.valid and 'insufficient-tree1-samples' in short.problem
    assert short.features['drawSpeedCV'] is None  # missing stays missing
    assert not broken.valid and broken.error.startswith('schema')
    assert not text.valid


def test_synthetic_fixture_is_never_usable(tmp_path):
    write(tmp_path, 'fixture.json', (EXAMPLES / 'session-complete.synthetic.json').read_text(encoding='utf-8'))
    [r] = collect.check_folder(tmp_path)
    assert r.valid and r.problem.startswith('Synthetic')


def test_summary_warns_about_mixed_cohorts_and_duplicates(tmp_path, capsys):
    write(tmp_path, 'p01.json', make_session('real-1', 0.1, 0.2, 0.02, as_dict=True))
    write(tmp_path, 'p01-copy.json', make_session('real-1', 0.1, 0.2, 0.02, as_dict=True))
    other = make_session('real-3', 0.1, 0.2, 0.02, as_dict=True)
    for e in other['events']:
        if e['kind'] == 'trialStart':
            e['data'] = {'width': 500, 'height': 300}
    write(tmp_path, 'p02.json', other)
    collect.print_reports(collect.check_folder(tmp_path))
    out = capsys.readouterr().out
    assert 'appears in 2 files' in out
    assert 'different cohorts' in out


def test_upload_uses_the_participant_put_route(tmp_path, capsys):
    """Route the script's PUT through the real FastAPI app via a tiny local HTTP bridge."""
    client = TestClient(app)

    class Bridge(BaseHTTPRequestHandler):
        def do_PUT(self):
            body = self.rfile.read(int(self.headers['Content-Length']))
            r = client.put(self.path, content=body, headers={'content-type': 'application/json'})
            self.send_response(r.status_code)
            self.end_headers()
            self.wfile.write(r.content)

        def log_message(self, *args):
            pass

    server = HTTPServer(('127.0.0.1', 0), Bridge)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        exports = tmp_path / 'exports'
        exports.mkdir()
        write(exports, 'p01.json', make_session('real-1', 0.1, 0.2, 0.02, as_dict=True))
        write(exports, 'bad.json', '{}')
        url = f'http://127.0.0.1:{server.server_port}'
        reports = collect.check_folder(exports)
        assert collect.upload(reports, url) == 1  # only the invalid file fails
        assert collect.upload(reports[1:], url) == 0  # repeat upload of the same file is accepted
    finally:
        server.shutdown()
    stored = Storage(resolve_db_path()).get_session('real-1')
    assert stored is not None and stored.id == 'real-1'
    assert 'saved (200)' in capsys.readouterr().out


def test_upload_reports_unreachable_server(tmp_path):
    write(tmp_path, 'p01.json', make_session('real-1', 0.1, 0.2, 0.02, as_dict=True))
    assert collect.upload(collect.check_folder(tmp_path), 'http://127.0.0.1:9') == 1


def test_backup_copies_sessions(tmp_path):
    storage = Storage(resolve_db_path())
    storage.save_session(make_session('real-1', 0.1, 0.2, 0.02))
    target = collect.backup(resolve_db_path(), tmp_path / 'backups')
    with sqlite3.connect(target) as copy:
        assert copy.execute('select id from sessions').fetchall() == [('real-1',)]


def test_backup_of_missing_database(tmp_path):
    with pytest.raises(FileNotFoundError):
        collect.backup(tmp_path / 'none.sqlite3', tmp_path / 'backups')
