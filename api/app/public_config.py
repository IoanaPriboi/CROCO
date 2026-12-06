"""Remove individual observations from a frozen report. Never recalculate rules."""
from .behavioral_models import BehavioralReport


def public_config(report: BehavioralReport) -> BehavioralReport:
    data = report.model_dump(mode='json')
    data['records'] = []
    data['evaluation'] = []
    for phase in data['phases'].values():
        for factor in phase.values():
            factor['excludedIds'] = []
    return BehavioralReport.model_validate(data)
