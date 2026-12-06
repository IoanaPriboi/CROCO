"""Exploratory grouped index. Fitting never reads evaluation measurements."""
from collections import defaultdict
from itertools import combinations
import hashlib
import json
import math
import statistics

from .behavioral_features import FACTORS, FAMILIES, extract_behavioral
from .behavioral_models import (BehavioralRecord, BehavioralReport, BehavioralEvaluation,
    BehavioralScore, FamilyContribution, FamilyCalibration, FactorRule, FactorCorrelation)
from .models import LabSession
from .calibration import session_surfaces
from .http_utils import ApiException

NOTES = [
    'Exploratory reanalysis of previously inspected data. Not independent validation.',
    'The index is not a probability and has no human/bot threshold.',
    'Four fixed family budgets. Correlated factors are screened using human training participants only.',
    'Missing-data bounds are possible scores, not confidence intervals. Missing input never means bot.',
    'Small samples, repeated people and agent controller latency limit generalization.',
    'Evaluation sample minimums are not enforced. Evaluation results are descriptive.',
    'Shape compares displayed polylines, including segments rendered across timing gaps. It does not reconstruct unobserved physical motion. Speed still excludes gaps over 200 ms.',
]


def _ranks(values):
    ordered = sorted(range(len(values)), key=values.__getitem__)
    ranks = [0.0] * len(values)
    i = 0
    while i < len(ordered):
        j = i + 1
        while j < len(ordered) and values[ordered[j]] == values[ordered[i]]:
            j += 1
        for k in range(i, j):
            ranks[ordered[k]] = (i + j - 1) / 2
        i = j
    return ranks


def spearman(x, y):
    if len(x) < 2 or len(x) != len(y):
        return None
    a, b = _ranks(x), _ranks(y)
    ma, mb = statistics.fmean(a), statistics.fmean(b)
    da, db = [v - ma for v in a], [v - mb for v in b]
    den = math.sqrt(sum(v*v for v in da) * sum(v*v for v in db))
    return None if den == 0 else max(-1.0, min(1.0, sum(u*v for u, v in zip(da, db)) / den))


def make_record(item: LabSession) -> BehavioralRecord:
    session, meta = item.session, item.metadata
    if meta is None:
        raise ApiException(422, 'missing-metadata', f'No operator metadata for {session.id}.')
    if not meta.participantGroupId.strip():
        raise ApiException(422, 'missing-group', 'Each session needs a stable participant or run group.')
    if session.id.startswith('synthetic-'):
        raise ApiException(422, 'synthetic-session', 'Synthetic development fixtures cannot enter this report.')
    if meta.label != 'human' and (meta.auditedVisualOnly is not True or meta.split == 'reference'):
        raise ApiException(422, 'invalid-agent-provenance', 'Agents need a visual-only audit and cannot enter reference.')
    if meta.label == 'human' and meta.auditedVisualOnly is not None:
        raise ApiException(422, 'invalid-metadata', 'Human sessions use auditedVisualOnly null.')
    surfaces = set(session_surfaces(session))
    reason = None
    if session.status != 'complete': reason = 'incomplete-session'
    elif session.protocolId == 'draw-v1': reason = 'two-drawings-required'
    elif session.inputMode in ('mixed', 'keyboard'): reason = 'incompatible-input-mode'
    elif len(surfaces) != 1: reason = 'within-session-surface-mismatch'
    return BehavioralRecord(sessionId=session.id, group=meta.participantGroupId,
        label=meta.label, split=meta.split, protocolId=session.protocolId, inputMode=session.inputMode,
        surface=', '.join(f'{w:.17g}x{h:.17g}' for w, h in sorted(surfaces)) or None,
        features=extract_behavioral(session), exclusionReason=reason)


def _validate(records, pool):
    ids, groups = set(), {}
    for row in records:
        if row.sessionId in ids:
            raise ApiException(409, 'duplicate-session', 'Each session ID must appear once.')
        ids.add(row.sessionId)
        previous = groups.setdefault(row.group, (row.label, row.split))
        if previous[0] != row.label or (row.label == 'human' and previous[1] != row.split):
            raise ApiException(409, 'group-conflict', 'Each human stays in one split; group labels must agree.')
        if row.label != 'human' and row.split == 'reference':
            raise ApiException(422, 'agent-in-reference', 'Only humans may enter reference.')
    usable = [r for r in records if r.exclusionReason is None]
    if len({(r.protocolId, r.inputMode) for r in usable}) > 1:
        raise ApiException(422, 'incompatible-cohort', 'Select one protocol and one input mode.')
    if not pool and len({r.surface for r in usable}) > 1:
        raise ApiException(422, 'surface-pooling-required', 'Different surfaces require explicit exploratory pooling.')
    return usable


def _rules(training):
    rules = {}
    for name, (family, label, unit) in FACTORS.items():
        ref = [r for r in training if r.split == 'reference' and r.label == 'human'
               and r.features[name].value is not None]
        people = len({r.group for r in ref})
        enabled = people >= 2
        vals = [r.features[name].value for r in ref]
        rules[name] = FactorRule(family=family, label=label, unit=unit,
            lower=min(vals) if enabled else None, upper=max(vals) if enabled else None,
            referencePeople=people, referenceSessions=len(ref), retained=enabled,
            reason=None if enabled else 'insufficient-reference-people', redundantWith=None)
    # One value per person. Never include agent or evaluation rows in redundancy selection.
    by_person = defaultdict(lambda: defaultdict(list))
    for r in training:
        if r.label == 'human':
            for name in FACTORS:
                if r.features[name].value is not None:
                    by_person[r.group][name].append(r.features[name].value)
    correlations = []
    lookup = {}
    for left, right in combinations(FACTORS, 2):
        paired = [(statistics.median(v[left]), statistics.median(v[right]))
                  for _, v in sorted(by_person.items()) if v[left] and v[right]]
        rho = spearman([a for a, _ in paired], [b for _, b in paired]) if len(paired) >= 6 else None
        correlations.append(FactorCorrelation(left=left, right=right, rho=rho, people=len(paired)))
        lookup[frozenset((left, right))] = rho
    retained = []
    for name in FACTORS:
        if not rules[name].retained:
            continue
        duplicate = next((other for other in retained
                          if (rho := lookup[frozenset((name, other))]) is not None and abs(rho) >= .9), None)
        if duplicate:
            rules[name] = rules[name].model_copy(update={'retained': False, 'reason': 'training-rank-redundancy',
                                                        'redundantWith': duplicate})
        else:
            retained.append(name)
    return rules, correlations


def _flags(row, rules):
    return {name: (None if not rule.retained or row.features[name].value is None else
                  row.features[name].value < rule.lower or row.features[name].value > rule.upper)
            for name, rule in rules.items()}


def _family_score(row, names, rules):
    flags = _flags(row, rules)
    return None if any(flags[n] is None for n in names) else statistics.fmean(flags[n] for n in names)


def _fit_family(rows, rules, family, phase):
    names = [name for name, rule in rules.items() if rule.family == family and rule.retained]
    base = dict(weight=None, reason=None, humanMean=None, normalMean=None, informedMean=None,
                humanPeople=0, humanSessions=0, normalRuns=0, informedRuns=0, excludedIds=[])
    if not names:
        missing_ref = any(rule.family == family and rule.reason == 'insufficient-reference-people' for rule in rules.values())
        return FamilyCalibration(**{**base, 'weight': None if missing_ref else 0.0,
            'reason': 'insufficient-reference-people' if missing_ref else 'no-retained-factors'})
    people, normal, informed, excluded = defaultdict(list), [], [], []
    for row in rows:
        if row.split != 'weighting' or (phase == 'baseline' and row.label == 'agentInformed'):
            continue
        score = _family_score(row, names, rules)
        if score is None:
            excluded.append(row.sessionId)
        elif row.label == 'human': people[row.group].append(score)
        elif row.label == 'agentNormal': normal.append(score)
        else: informed.append(score)
    f = statistics.fmean(statistics.fmean(v) for v in people.values()) if people else None
    nd = statistics.fmean(normal) if normal else None
    idd = statistics.fmean(informed) if informed else None
    enough = len(people) >= 2 and len(normal) >= 2 and (phase == 'baseline' or len(informed) >= 2)
    d = nd if phase == 'baseline' else (nd + idd) / 2 if nd is not None and idd is not None else None
    return FamilyCalibration(weight=max(0.0, d-f)/4 if enough else None,
        reason=None if enough else 'insufficient-family-weighting-data', humanMean=f, normalMean=nd,
        informedMean=idd, humanPeople=len(people), humanSessions=sum(map(len, people.values())),
        normalRuns=len(normal), informedRuns=len(informed), excludedIds=excluded)


def score_record(row, report, phase):
    flags = _flags(row, report.factors)
    contributions, total_lo, total_hi, observed, total_weight = {}, 0.0, 0.0, 0.0, 0.0
    unavailable, partial = bool(row.exclusionReason), False
    for family, calibration in report.phases[phase].items():
        names = [n for n, rule in report.factors.items() if rule.family == family and rule.retained]
        missing = [n for n in names if flags[n] is None]
        weight = calibration.weight
        score = None if missing or not names else statistics.fmean(flags[n] for n in names)
        lo = hi = contribution = None
        if weight is None or row.exclusionReason:
            unavailable = True
        elif weight == 0:
            lo = hi = contribution = 0.0
        else:
            known = sum(bool(flags[n]) for n in names if flags[n] is not None)
            lo, hi = weight * known / len(names), weight * (known + len(missing)) / len(names)
            contribution = None if missing else lo
            total_weight += weight
            observed += weight * (len(names) - len(missing)) / len(names)
            partial |= bool(missing)
        if lo is not None:
            total_lo += lo; total_hi += hi
        contributions[family] = FamilyContribution(score=score, weight=weight, contribution=contribution,
            lowerBound=lo, upperBound=hi, missing=missing)
    message = (f'Excluded: {row.exclusionReason}.' if row.exclusionReason else
               'Some family weights could not be fitted. More comparable training data is needed.' if unavailable else
               'Some active factors are missing. Bounds are possible scores, not confidence intervals.' if partial else
               'No separating evidence in this configuration.' if total_weight == 0 else
               'Exploratory index. Not a probability or a human/AI verdict.')
    return BehavioralScore(index=None if unavailable or partial else total_lo,
        lowerBound=None if unavailable else total_lo, upperBound=None if unavailable else total_hi,
        coverage=None if unavailable or total_weight == 0 else observed / total_weight,
        message=message, flags=flags, families=contributions)


def fit_records(records: list[BehavioralRecord], pool_surfaces: bool) -> BehavioralReport:
    usable = _validate(records, pool_surfaces)
    training = [r for r in usable if r.split != 'evaluation']
    rules, correlations = _rules(training)
    phases = {phase: {family: _fit_family(training, rules, family, phase) for family in FAMILIES}
              for phase in ('baseline', 'adapted')}
    signature = json.dumps({'version': 'behavioral-index-v2', 'pool': pool_surfaces,
        'training': [r.model_dump(mode='json') for r in sorted(training, key=lambda r: r.sessionId)]}, sort_keys=True)
    cohort = usable[0] if usable else None
    notes = NOTES + (['Different surface sizes are pooled. Device and participant effects cannot be separated.']
                     if pool_surfaces else ['Exact surface matching is required for this report.'])
    report = BehavioralReport(configVersion='behavioral-v2-' + hashlib.sha256(signature.encode()).hexdigest()[:16],
        poolSurfaces=pool_surfaces, protocolId=cohort.protocolId if cohort else None,
        inputMode=cohort.inputMode if cohort else None, surfaces=sorted({r.surface for r in usable if r.surface}),
        notes=notes, factors=rules, correlations=correlations, phases=phases, records=records, evaluation=[])
    return report.model_copy(update={'evaluation': [BehavioralEvaluation(sessionId=r.sessionId,
        results={phase: score_record(r, report, phase) for phase in phases})
        for r in records if r.split == 'evaluation']})


def build_report(items: list[LabSession], pool_surfaces: bool = False) -> BehavioralReport:
    return fit_records([make_record(item) for item in items], pool_surfaces)
