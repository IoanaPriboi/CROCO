"""Reference rules, adaptive weights and assessment (contracts/features.md).

Pure functions: no storage and no HTTP. Lab orchestration (lab_routes)
checks provenance, splits and synthetic IDs before calling them.

Pilot rules only. The index is a sum of weights for flagged features. It is
not a probability and there is no human/bot threshold.
"""
from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Iterable, Optional

from .features import extract_features, select_last_attempt
from .models import (
    FEATURE_IDS,
    AnalysisResult,
    Bounds,
    DatasetEntry,
    FeatureCounts,
    FeatureValue,
    Features,
    Flags,
    RuleSet,
    Session,
    Surface,
    WeightConfig,
)

GEOMETRIC_TRIALS = ('tree1', 'tracking', 'tree2')
MIN_GROUPS = 2
MIN_AGENT_RUNS = 2
NO_EVIDENCE_MESSAGE = 'No separating evidence in this configuration.'


class CalibrationError(ValueError):
    def __init__(self, code: str, message: str, status: int = 422):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status


@dataclass(frozen=True)
class Cohort:
    protocolId: str
    inputMode: str
    width: float
    height: float

    def describe(self) -> str:
        return f'{self.protocolId}, {self.inputMode}, {self.width:g}x{self.height:g}'


def session_surfaces(session: Session) -> list[tuple[float, float]]:
    surfaces = []
    for trial in GEOMETRIC_TRIALS:
        attempt, _ = select_last_attempt(session, trial)
        if attempt is not None:
            surfaces.append((attempt.width, attempt.height))
    return surfaces


def ineligibility(session: Session, features: Optional[dict[str, FeatureValue]] = None) -> Optional[str]:
    """Why a session cannot enter fitting or a full index. None means eligible."""
    if session.status != 'complete':
        return 'Session is not complete.'
    if session.inputMode not in ('mouse', 'touch', 'pen'):
        return f'Input mode {session.inputMode} is not eligible.'
    features = features if features is not None else extract_features(session)
    missing = [name for name in FEATURE_IDS if features[name].value is None]
    if missing:
        reasons = ', '.join(f'{name} ({features[name].reason})' for name in missing)
        return f'Missing features: {reasons}.'
    surfaces = set(session_surfaces(session))
    if len(surfaces) != 1:
        return 'Probe surfaces have different sizes within the session.'
    return None


def cohort_of(session: Session) -> Optional[Cohort]:
    """Cohort of a session whose probes share one surface size, else None."""
    surfaces = set(session_surfaces(session))
    if len(surfaces) != 1:
        return None
    (w, h), = surfaces
    return Cohort(session.protocolId, session.inputMode, w, h)


def cohort_of_rules(rules: RuleSet) -> Cohort:
    return Cohort(rules.protocolId, rules.inputMode, float(rules.surface.width), float(rules.surface.height))


def _eligible(sessions: Iterable[Session], what: str) -> list[tuple[Session, dict[str, FeatureValue], Cohort]]:
    out = []
    for session in sessions:
        features = extract_features(session)
        problem = ineligibility(session, features)
        if problem:
            raise CalibrationError('ineligible-session', f'{what} session {session.id} cannot be used. {problem}')
        out.append((session, features, cohort_of(session)))
    return out


def fit_rules(reference: list[Session]) -> RuleSet:
    """Fix [min, max] per feature from human reference sessions of one cohort."""
    if len({s.id for s in reference}) != len(reference):
        raise CalibrationError('duplicate-ids', 'Reference contains the same session more than once.')
    rows = _eligible(reference, 'Reference')
    if len(rows) < MIN_GROUPS:
        raise CalibrationError('insufficient-data', 'Not enough reference sessions. At least two are needed.')
    cohorts = {cohort for _, _, cohort in rows}
    if len(cohorts) != 1:
        raise CalibrationError('incompatible-cohort',
                               'Reference sessions differ in protocol, input mode or surface size.')
    cohort = cohorts.pop()
    rules = {}
    for name in FEATURE_IDS:
        values = [features[name].value for _, features, _ in rows]
        rules[name] = Bounds(lower=min(values), upper=max(values))
    return RuleSet(
        protocolId=cohort.protocolId,
        inputMode=cohort.inputMode,
        surface=Surface(width=cohort.width, height=cohort.height),
        referenceSessionIds=sorted(s.id for s, _, _ in rows),
        rules=rules,
    )


def flag(value: float, bounds: Bounds) -> bool:
    """Outside [lower, upper]. Boundary values are not flagged."""
    return value < bounds.lower or value > bounds.upper


def weight_from_rates(normal_d: float, f: float, informed_d: Optional[float] = None) -> float:
    d = normal_d if informed_d is None else (normal_d + informed_d) / 2
    return max(0.0, d - f) / 3


def _new_version(phase: str) -> str:
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    return f'{phase}-{stamp}-{uuid.uuid4().hex[:6]}'


def fit_weights(rules: RuleSet, dataset: list[DatasetEntry], phase: str) -> WeightConfig:
    """Weights from weighting entries only. Baseline uses agentNormal; adapted adds agentInformed."""
    if phase not in ('baseline', 'adapted'):
        raise CalibrationError('invalid-phase', 'Phase must be baseline or adapted.')
    ids = [e.session.id for e in dataset]
    if len(set(ids)) != len(ids):
        raise CalibrationError('duplicate-ids', 'Weighting contains the same session more than once.')
    overlap = set(ids) & set(rules.referenceSessionIds)
    if overlap:
        raise CalibrationError('split-overlap', 'Weighting and reference share sessions.', status=409)
    for entry in dataset:
        if entry.split != 'weighting':
            raise CalibrationError('wrong-split', f'Session {entry.session.id} is not in the weighting split.', status=409)
        if entry.label == 'human' and entry.auditedVisualOnly is not None:
            raise CalibrationError('invalid-metadata', f'Human session {entry.session.id} must have auditedVisualOnly null.')
        if entry.label != 'human' and entry.auditedVisualOnly is not True:
            raise CalibrationError('unaudited-agent', f'Agent session {entry.session.id} has no visual-only audit.')
        if phase == 'baseline' and entry.label == 'agentInformed':
            raise CalibrationError('invalid-phase', 'Baseline weighting uses only human and agentNormal sessions.')

    cohort = cohort_of_rules(rules)
    rows = _eligible([e.session for e in dataset], 'Weighting')
    for (session, _, session_cohort) in rows:
        if session_cohort != cohort:
            raise CalibrationError('incompatible-cohort',
                                   f'Session {session.id} does not match the reference cohort ({cohort.describe()}).')

    human_groups = {e.participantGroupId for e in dataset if e.label == 'human'}
    normal = [e for e in dataset if e.label == 'agentNormal']
    informed = [e for e in dataset if e.label == 'agentInformed']
    if len(human_groups) < MIN_GROUPS:
        raise CalibrationError('insufficient-data', 'Weighting needs sessions from at least two different people.')
    if len(normal) < MIN_AGENT_RUNS:
        raise CalibrationError('insufficient-data', 'Weighting needs at least two agentNormal sessions.')
    if phase == 'adapted' and len(informed) < MIN_AGENT_RUNS:
        raise CalibrationError('insufficient-data', 'Adapted weighting needs at least two agentInformed sessions.')

    counts: dict[str, dict[str, int]] = {
        name: {'humanFlagged': 0, 'humanValid': 0, 'normalFlagged': 0, 'normalValid': 0,
               'informedFlagged': 0, 'informedValid': 0}
        for name in FEATURE_IDS
    }
    prefix = {'human': 'human', 'agentNormal': 'normal', 'agentInformed': 'informed'}
    for entry, (_, features, _) in zip(dataset, rows):
        group = prefix[entry.label]
        for name in FEATURE_IDS:
            counts[name][f'{group}Valid'] += 1
            if flag(features[name].value, rules.rules[name]):
                counts[name][f'{group}Flagged'] += 1

    weights = {}
    for name in FEATURE_IDS:
        c = counts[name]
        f = c['humanFlagged'] / c['humanValid']
        normal_d = c['normalFlagged'] / c['normalValid']
        informed_d = c['informedFlagged'] / c['informedValid'] if phase == 'adapted' else None
        weights[name] = weight_from_rates(normal_d, f, informed_d)

    return WeightConfig(
        version=_new_version(phase),
        phase=phase,
        rules=rules,
        weightingSessionIds=sorted(ids),
        weights=weights,
        counts={name: FeatureCounts(**c) for name, c in counts.items()},
    )


def assess(session: Session, config: WeightConfig) -> AnalysisResult:
    """Flags and index for one session. Never reads a human/agent label."""
    features = extract_features(session)
    null_flags = Flags(drawSpeedCV=None, treeSpeedChange=None, trackingError=None)
    cohort = cohort_of_rules(config.rules)
    surfaces = set(session_surfaces(session))
    mismatch = []
    if session.protocolId != cohort.protocolId:
        mismatch.append(f'protocol {session.protocolId}')
    if session.inputMode != cohort.inputMode:
        mismatch.append(f'input mode {session.inputMode}')
    if any(s != (cohort.width, cohort.height) for s in surfaces):
        mismatch.append('surface size')
    if mismatch:
        return AnalysisResult(
            sessionId=session.id, features=Features(**features), configVersion=config.version,
            flags=null_flags, index=None,
            message=f'This session is not comparable with configuration {config.version}: {", ".join(mismatch)} differs.',
        )

    flags = {name: (None if features[name].value is None else flag(features[name].value, config.rules.rules[name]))
             for name in FEATURE_IDS}
    problem = ineligibility(session, features)
    if problem:
        index, message = None, f'No index for this session. {problem}'
    elif all(config.weights[name] == 0 for name in FEATURE_IDS):
        index, message = 0.0, NO_EVIDENCE_MESSAGE
    else:
        index = float(sum(config.weights[name] for name in FEATURE_IDS if flags[name]))
        message = (f'Experimental index from configuration {config.version}. '
                   'It is not a probability and does not decide whether the participant is human.')
    return AnalysisResult(sessionId=session.id, features=Features(**features), configVersion=config.version,
                          flags=Flags(**flags), index=index, message=message)
