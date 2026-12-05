import copy
import json
from pathlib import Path

import pytest

EXAMPLES = Path(__file__).resolve().parents[2] / 'contracts' / 'examples'


def load_example(name: str):
    return json.loads((EXAMPLES / name).read_text(encoding='utf-8'))


@pytest.fixture
def example():
    def _load(name: str):
        return copy.deepcopy(load_example(name))
    return _load


@pytest.fixture(autouse=True)
def isolated_database(tmp_path, monkeypatch):
    """Every test gets its own SQLite file; tests never touch api/data/."""
    monkeypatch.setenv('CROCO_DB_PATH', str(tmp_path / 'isolated.sqlite3'))


@pytest.fixture(autouse=True)
def fresh_validation_cache():
    from app.validation import clear_validated_cache
    clear_validated_cache()
    yield
    clear_validated_cache()
