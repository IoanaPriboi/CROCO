"""Export only aggregate parameters for hosting. Does not fit or change the source."""
import argparse
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.behavioral_models import BehavioralReport
from app.public_config import public_config


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    if args.source.resolve() == args.output.resolve():
        parser.error('Output must differ from the original report.')
    report = BehavioralReport.model_validate_json(args.source.read_bytes())
    clean = public_config(report)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(clean.model_dump_json(indent=2) + '\n', encoding='utf-8')
    print(f'Exported aggregate configuration {clean.configVersion}; no individual records or identifiers.')


if __name__ == '__main__':
    main()
