# Synthetic development fixtures - not human or agent recordings

Every file here is deliberately constructed for integration tests. Do not include these sessions in a dataset, lab calibration or demo results presented as real. The `synthetic-` IDs and `.synthetic.json` filenames are intentional.

| File | Expected use |
|---|---|
| `session-draw.synthetic.json` | Completed draw-v1 session for the first screen/replay integration. |
| `session-complete.synthetic.json` | Completed mvp-v1, two constant-speed strokes and a synthetic stationary tracking target. |
| `session-incomplete.synthetic.json` | Only tree1 finished in mvp-v1; accepted as incomplete, never a complete index. |
| `session-full.synthetic.json` | Complete full-v1, including text metadata and a single loadingClose. |
| `session-guided.synthetic.json` | Complete full-v2, guide metadata on both trees and one nonblocking drawingReminder. Constructed integration input, never a participant recording. |
| `session-loading-pointer.synthetic.json` | Minimal full-v1 with viewport loading movement/presses, capture marker and the new text presentation. Insufficient samples for a full numerical index; never experiment data. |
| `session-retry.synthetic.json` | First drawing attempt invalidated by hidden tab; second valid attempt is selected. |
| `session-last-invalid.synthetic.json` | Valid first attempt followed by invalid last attempt; do not reuse the earlier drawing for analysis. |
| `analysis-unconfigured.synthetic.json` | Expected raw features for session-complete, no configuration/flags/index. |
| `invalid-cases.json` | Negative-case filenames with expected schema vs lifecycle rejection stage. |
| `invalid/` | Deliberately malformed fixtures; B and C must reject them. |

The stationary target is intentionally different from targetAt: this checks that C uses **recorded samples**, not an invented path. These are unit/integration inputs, not recordings that satisfy the live experiment protocol. Floating-point feature values are compared with absolute/relative tolerance 1e-9; compare numerical fields, not exact message copy or JSON formatting.

From repository root, with Python available:

```bash
python -m pip install -r contracts/requirements-dev.txt
python contracts/check_contracts.py
```

Expected: `PASS` and zero exit code. This checks published schemas/fixtures and shared enums. It does not prove that the app's TypeScript or Python runtime validators are implemented correctly: B and C each run the same fixtures through their own implementation. A must also typecheck types.ts when creating the frontend scaffold.
