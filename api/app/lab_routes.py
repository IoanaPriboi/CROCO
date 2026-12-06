"""Operator-only laboratory endpoints.

Provenance checks live here: labels and splits come only from operator
metadata, synthetic fixtures are excluded, and evaluation sessions never
enter fitting.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends

from .auth import require_operator
from .calibration import (
    MIN_AGENT_RUNS,
    MIN_GROUPS,
    CalibrationError,
    assess,
    cohort_of,
    cohort_of_rules,
    fit_rules,
    fit_weights,
    ineligibility,
)
from .http_utils import ApiException
from .models import (
    DatasetEntry,
    EvaluateRequest,
    EvaluationResponse,
    LabMetadata,
    LabSession,
    RecalibrateRequest,
    WeightConfig,
)
from .storage import Storage, get_storage
from .behavioral import build_report
from .behavioral_models import BehavioralRequest, BehavioralReport

router = APIRouter(prefix='/api/lab', dependencies=[Depends(require_operator)])

SYNTHETIC_PREFIX = 'synthetic-'


@router.post('/behavioral-report', response_model=BehavioralReport)
def behavioral_report(request: BehavioralRequest, storage: Storage = Depends(get_storage)) -> BehavioralReport:
    """Exploratory v2 report only. Never activates or overwrites a legacy config."""
    items = _load(storage, request.sessionIds, 'Behavioral report')
    return build_report(list(items.values()), pool_surfaces=request.poolSurfaces)


def _raise(exc: CalibrationError) -> None:
    raise ApiException(exc.status, exc.code, exc.message) from None


def _load(storage: Storage, ids: list[str], what: str) -> dict[str, LabSession]:
    if len(set(ids)) != len(ids):
        raise ApiException(422, 'duplicate-ids', f'{what} contains the same session id more than once.')
    synthetic = [i for i in ids if i.startswith(SYNTHETIC_PREFIX)]
    if synthetic:
        raise ApiException(422, 'synthetic-session',
                           f'Synthetic development fixtures cannot be used: {", ".join(synthetic)}.')
    found = storage.get_lab_sessions(ids)
    missing = [i for i in ids if i not in found]
    if missing:
        raise ApiException(404, 'not-found', f'No saved session has these ids: {", ".join(missing)}.')
    unlabeled = [i for i in ids if found[i].metadata is None]
    if unlabeled:
        raise ApiException(422, 'missing-metadata', f'These sessions have no lab metadata yet: {", ".join(unlabeled)}.')
    return found


def _require_split(items: dict[str, LabSession], split: str) -> None:
    wrong = [i for i, item in items.items() if item.metadata.split != split]
    if wrong:
        raise ApiException(409, 'wrong-split', f'These sessions are not in the {split} split: {", ".join(wrong)}.')


def _split_eligible(items: dict[str, LabSession]) -> tuple[dict[str, LabSession], list[str]]:
    """Keep sessions usable for fitting; explain the rest. Missing data is excluded, never counted as a flag."""
    kept, excluded = {}, []
    for session_id, item in items.items():
        problem = ineligibility(item.session)
        if problem:
            excluded.append(f'{session_id}: {problem}')
        else:
            kept[session_id] = item
    return kept, excluded


def _with_exclusions(message: str, excluded: list[str]) -> str:
    return message if not excluded else f'{message} Excluded sessions: {" ".join(excluded)}'


@router.get('/sessions')
def list_sessions(storage: Storage = Depends(get_storage)) -> dict:
    return {'items': [item.model_dump(mode='json', exclude_unset=True) for item in storage.list_sessions()]}


@router.patch('/sessions/{session_id}')
def update_metadata(session_id: str, metadata: LabMetadata, storage: Storage = Depends(get_storage)) -> dict:
    return storage.set_metadata(session_id, metadata).model_dump(mode='json', exclude_unset=True)


@router.post('/recalibrate', response_model=WeightConfig)
def recalibrate(request: RecalibrateRequest, storage: Storage = Depends(get_storage)) -> WeightConfig:
    overlap = set(request.referenceIds) & set(request.weightingIds)
    if overlap:
        raise ApiException(409, 'split-overlap', 'The same session cannot be in reference and weighting.')
    reference = _load(storage, request.referenceIds, 'Reference')
    weighting = _load(storage, request.weightingIds, 'Weighting')
    _require_split(reference, 'reference')
    _require_split(weighting, 'weighting')
    agents_in_reference = [i for i, item in reference.items() if item.metadata.label != 'human']
    if agents_in_reference:
        raise ApiException(422, 'agent-in-reference', 'Reference must contain only human sessions.')
    reference_groups = {item.metadata.participantGroupId for item in reference.values()}
    shared = reference_groups & {item.metadata.participantGroupId for item in weighting.values()}
    if shared:
        raise ApiException(409, 'split-conflict', 'The same person appears in reference and weighting.')

    reference_ok, reference_excluded = _split_eligible(reference)
    weighting_ok, weighting_excluded = _split_eligible(weighting)
    excluded = reference_excluded + weighting_excluded
    if len({item.metadata.participantGroupId for item in reference_ok.values()}) < MIN_GROUPS:
        raise ApiException(422, 'insufficient-data', _with_exclusions(
            'Reference needs complete sessions with all three features from at least two different people.', excluded))

    try:
        if request.phase == 'baseline':
            rules = fit_rules([item.session for item in reference_ok.values()])
        else:
            rules = _matching_baseline(storage, reference_ok, weighting_ok).rules
        dataset = [DatasetEntry(session=item.session, **item.metadata.model_dump()) for item in weighting_ok.values()]
        config = fit_weights(rules, dataset, request.phase)
    except CalibrationError as exc:
        raise ApiException(exc.status, exc.code, _with_exclusions(exc.message, excluded)) from None

    used = {**reference_ok, **weighting_ok}
    storage.save_config(config, {i: item.metadata for i, item in used.items()})
    return config


def _matching_baseline(storage: Storage, reference_ok: dict[str, LabSession],
                       weighting_ok: dict[str, LabSession]) -> WeightConfig:
    """Adapted must reuse a baseline with the same reference and the same human/agentNormal weighting sessions."""
    reference_ids = sorted(reference_ok)
    base_weighting = sorted(i for i, item in weighting_ok.items() if item.metadata.label != 'agentInformed')
    for config in reversed(storage.list_configs()):
        if (config.phase == 'baseline' and config.rules.referenceSessionIds == reference_ids
                and config.weightingSessionIds == base_weighting):
            return config
    raise CalibrationError(
        'no-matching-baseline',
        'Adapted weighting needs a baseline configuration with the same reference sessions and the same '
        'human and agentNormal weighting sessions. Create that baseline first.')


@router.post('/evaluate', response_model=EvaluationResponse)
def evaluate(request: EvaluateRequest, storage: Storage = Depends(get_storage)) -> EvaluationResponse:
    config = storage.get_config(request.configVersion)
    if config is None:
        raise ApiException(404, 'not-found', f'No configuration has version {request.configVersion}.')
    items = _load(storage, request.sessionIds, 'Evaluation')
    _require_split(items, 'evaluation')
    used = set(config.rules.referenceSessionIds) | set(config.weightingSessionIds)
    if used & set(items):
        raise ApiException(409, 'split-overlap', 'Evaluation sessions were used to fit this configuration.')

    cohort = cohort_of_rules(config.rules)
    eligible, excluded = _split_eligible(items)
    comparable = {}
    for session_id, item in eligible.items():
        if cohort_of(item.session) != cohort:
            excluded.append(f'{session_id}: not comparable with this configuration.')
        else:
            comparable[session_id] = item
    humans = {i.metadata.participantGroupId for i in comparable.values() if i.metadata.label == 'human'}
    normal = [i for i in comparable.values() if i.metadata.label == 'agentNormal']
    informed = [i for i in comparable.values() if i.metadata.label == 'agentInformed']
    problems = []
    if len(humans) < MIN_GROUPS:
        problems.append('at least two different people')
    if len(normal) < MIN_AGENT_RUNS:
        problems.append('at least two agentNormal sessions')
    if config.phase == 'adapted' and len(informed) < MIN_AGENT_RUNS:
        problems.append('at least two agentInformed sessions')
    if problems:
        raise ApiException(422, 'insufficient-data', _with_exclusions(
            f'Evaluation needs complete, comparable sessions from {", ".join(problems)}.', excluded))

    results = [assess(items[i].session, config) for i in request.sessionIds]
    return EvaluationResponse(configVersion=config.version, results=results)
