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
