"""Export an exploratory display threshold, never a validated human/AI classifier.

Run once against a frozen private report. No refitting and no evaluation access.
Only aggregate values are exported. The scoring API and its math stay unchanged.
"""
import argparse
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.behavioral import score_record
from app.behavioral_models import BehavioralReport


def build_demo_threshold(report: BehavioralReport) -> dict:
    rows = [r for r in report.records if r.split == 'weighting']
    humans = [r for r in rows if r.label == 'human']
    normal = [r for r in rows if r.label == 'agentNormal']
    informed = [r for r in rows if r.label == 'agentInformed']
    if len({r.group for r in humans}) < 2 or len(normal) < 2 or len(informed) < 2:
        raise ValueError('Insufficient weighting participants or agent runs.')
    scored = [(r, score_record(r, report, 'adapted')) for r in rows]
    if any(r.exclusionReason or s.lowerBound is None or s.upperBound is None
           or not s.coverage for r, s in scored):
        raise ValueError('Some weighting observations are unavailable; no threshold exported.')
    human_high = max(s.upperBound for r, s in scored if r.label == 'human')
    agent_low = min(s.lowerBound for r, s in scored if r.label != 'human')
    if human_high >= agent_low:
        raise ValueError('Weighting score bounds overlap; no separating threshold exported.')
    return {
        'version': 'demo-threshold-v1', 'exploratory': True,
        'configVersion': report.configVersion, 'phase': 'adapted',
        'method': 'midpoint-of-weighting-bound-gap',
        'threshold': (human_high + agent_low) / 2,
        'humanUpperMax': human_high, 'agentLowerMin': agent_low,
        'humanPeople': len({r.group for r in humans}), 'humanSessions': len(humans),
        'normalRuns': len(normal), 'informedRuns': len(informed),
        'note': 'Exploratory demo threshold fitted on weighting data already used for weights. Not independent validation or proof of human/AI identity.'
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('report', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    if args.report.resolve() == args.output.resolve():
        parser.error('Output must not overwrite the source report.')
    result = build_demo_threshold(BehavioralReport.model_validate_json(args.report.read_bytes()))
    args.output.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    print(f"Exported exploratory threshold {result['threshold']:.6f}; no evaluation rows used.")
