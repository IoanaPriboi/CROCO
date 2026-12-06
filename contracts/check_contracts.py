"""Check published fixtures and contract declarations, not the product implementation.

Run from repo root: python contracts/check_contracts.py
B and C must additionally test their own runtime validators against these fixtures.
"""
import json
import math
import re
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parent
PROTOCOLS = {
    'draw-v1': ['tree1'],
    'mvp-v1': ['tree1', 'tracking', 'tree2'],
    'full-v1': ['tree1', 'tracking', 'tree2', 'text', 'loading'],
    'full-v2': ['tree1', 'tracking', 'tree2', 'text', 'loading'],
    'full-v3': ['tree1', 'tracking', 'tree2', 'text', 'loading'],
    'full-gaze-v1': ['tree1', 'tracking', 'tree2', 'text', 'loading'],
}


def load(path):
    def reject_constant(value):
        raise ValueError(f'Non-finite JSON number: {value}')
    value = json.loads(path.read_text(encoding='utf-8'), parse_constant=reject_constant)
    def check_finite(item):
        if isinstance(item, float) and not math.isfinite(item):
            raise ValueError('Non-finite parsed number')
        if isinstance(item, dict):
            for child in item.values():
                check_finite(child)
        elif isinstance(item, list):
            for child in item:
                check_finite(child)
    check_finite(value)
    return value


def check_lifecycle(session):
    """Fixture audit for sequence/attempt invariants; no feature calculations."""
    required = PROTOCOLS[session['protocolId']]
    last_time = -1
    open_attempt = None
    last_attempt = {}
    last_end = {}
    last_index = -1
    started_at, reminder_seen = 0, False
    for event in session['events']:
        trial, attempt, kind = event['trialId'], event['attempt'], event['kind']
        if event['tMs'] < last_time:
            raise ValueError('Non-monotonic timestamps')
        last_time = event['tMs']
        if kind == 'cursorSample' and event['data']['known'] and event['data']['observedAtMs'] > event['tMs']:
            raise ValueError('Cursor observation from the future')
        if trial not in required:
            raise ValueError('Trial outside protocol')
        key = (trial, attempt)
        if kind == 'trialStart':
            index = required.index(trial)
            if open_attempt is not None or attempt != last_attempt.get(trial, 0) + 1:
                raise ValueError('Overlapping or incorrectly numbered attempts')
            if index < last_index or index > last_index + 1:
                raise ValueError('Invalid trial order')
            if index > 0 and index > last_index and not last_end.get(required[index - 1], False):
                raise ValueError('Advanced past an unfinished/invalid trial')
            open_attempt = key
            started_at, reminder_seen = event['tMs'], False
            last_attempt[trial] = attempt
            last_end[trial] = False
            last_index = index
        elif open_attempt != key:
            raise ValueError('Event outside its active attempt')
        elif kind == 'drawingReminder':
            if reminder_seen or event['tMs'] - started_at < 30000 or event['data']['elapsedMs'] > event['tMs'] - started_at:
                raise ValueError('Premature, duplicated or inconsistent drawing reminder')
            reminder_seen = True
        elif kind == 'trialEnd':
            last_end[trial] = event['data']['valid']
            open_attempt = None
    if session['status'] != 'running' and open_attempt is not None:
        raise ValueError('Finished session contains an open attempt')
    if session['status'] == 'complete' and not all(last_end.get(t, False) for t in required):
        raise ValueError('Complete session is missing required valid trials')


def main():
    session_schema = load(ROOT / 'session-v1.schema.json')
    analysis_schema = load(ROOT / 'analysis-v1.schema.json')
    drawing_schema = load(ROOT / 'drawing-analysis-v1.schema.json')
    behavioral_schema = load(ROOT / 'behavioral-index-v3.schema.json')
    fixed_schema = load(ROOT / 'fixed-index-v3.schema.json')
    for schema in [session_schema, analysis_schema, drawing_schema, behavioral_schema, fixed_schema]:
        Draft202012Validator.check_schema(schema)
    session_validator = Draft202012Validator(session_schema, format_checker=FormatChecker())
    analysis_validator = Draft202012Validator(analysis_schema)
    drawing_validator = Draft202012Validator(drawing_schema)
    behavioral_validator = Draft202012Validator(behavioral_schema)
    declarations = (ROOT / 'types.ts').read_text(encoding='utf-8')
    event_props = session_schema['$defs']['TrialEvent']['properties']
    enum_pairs = {
        'TrialId': event_props['trialId']['enum'],
        'EventKind': event_props['kind']['enum'],
        'ProtocolId': session_schema['properties']['protocolId']['enum'],
        'InputMode': session_schema['properties']['inputMode']['enum'],
        'GazeStatus': session_schema['properties']['gazeStatus']['enum'],
        'SessionStatus': session_schema['properties']['status']['enum'],
        'FeatureId': list(analysis_schema['properties']['features']['properties']),
        'DrawingMetricId': drawing_schema['$defs']['DrawingTreeReport']['properties']['metrics']['required'],
        'DrawingComparisonId': drawing_schema['properties']['comparison']['required'],
        'BehavioralFactorId': behavioral_schema['$defs']['BehavioralRecord']['properties']['features']['propertyNames']['enum'],
        'BehavioralFamilyId': behavioral_schema['$defs']['FactorRule']['properties']['family']['enum'],
    }
    for type_name, expected in enum_pairs.items():
        match = re.search(r'export type ' + type_name + r'\s*=([^;]+);', declarations)
        assert match and set(re.findall(r"'([^']+)'", match.group(1))) == set(expected), type_name
    # These three declarations deliberately use one property per line and no
    # inline nested object literals. Keep names/optionality aligned with JSON.
    shapes = {
        'Session': session_schema,
        'TrialEvent': session_schema['$defs']['TrialEvent'],
        'AnalysisResult': analysis_schema,
    }
    for type_name, schema in shapes.items():
        match = re.search(r'export type ' + type_name + r'\s*=\s*\{(.*?)\n\};', declarations, re.S)
        assert match, type_name
        fields = re.findall(r'^\s+(\w+)(\?)?:', match.group(1), re.M)
        assert {name for name, _ in fields} == set(schema['properties']), f'{type_name} fields'
        assert {name for name, optional in fields if not optional} == set(schema['required']), f'{type_name} required'
    valid_count = 0
    for path in sorted((ROOT / 'examples').glob('*.synthetic.json')):
        payload = load(path)
        if 'schemaVersion' in payload:
            session_validator.validate(payload)
            check_lifecycle(payload)
        elif payload.get('analysisVersion') == 'behavioral-index-v2':
            Draft202012Validator(load(ROOT / 'behavioral-index-v2.schema.json')).validate(payload)
        elif payload.get('analysisVersion') == 'behavioral-index-v3':
            behavioral_validator.validate(payload)
            assert payload['exploratory'] is True
            assert all(row['sessionId'].startswith('synthetic-') for row in payload['records'])
        elif 'analysisVersion' in payload:
            drawing_validator.validate(payload)
            assert payload['descriptiveOnly'] is True
        else:
            analysis_validator.validate(payload)
            assert payload['configVersion'] is None and payload['index'] is None
            assert all(flag is None for flag in payload['flags'].values())
        valid_count += 1
    cases = load(ROOT / 'examples' / 'invalid-cases.json')
    for case in cases:
        payload = load(ROOT / 'examples' / case['file'])
        errors = list(session_validator.iter_errors(payload))
        if case['stage'] == 'schema':
            assert errors, f"Expected schema rejection: {case['file']}"
        else:
            assert not errors, f"Expected structurally valid negative fixture: {case['file']}"
            try:
                check_lifecycle(payload)
            except ValueError:
                pass
            else:
                raise AssertionError(f"Expected lifecycle rejection: {case['file']}")
    print(f'PASS: 6 schemas, {len(enum_pairs)} shared enums, {len(shapes)} field maps, {valid_count} valid fixtures, {len(cases)} rejected fixtures.')


if __name__ == '__main__':
    main()
