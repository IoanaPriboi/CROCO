# CROCO backend runbook

Owner: C. All commands run from the `api/` folder unless stated otherwise.

## Requirements

- Python 3.13 (verified with 3.13.14 on Windows 11). Python 3.11 or newer should work but is not verified.
- The repository must keep the `contracts/` folder next to `api/`. The server reads `contracts/session-v1.schema.json` at runtime. To use another location, set `CROCO_CONTRACTS_DIR` to the folder that contains the schema.

## Create the virtual environment

Windows (PowerShell or Git Bash):

```bash
cd api
python -m venv .venv
```

Activate it in PowerShell:

```powershell
.venv\Scripts\Activate.ps1
```

If PowerShell blocks activation scripts, do not change the system policy. Call the environment's Python directly instead; every command below works the same way:

```bash
.venv/Scripts/python.exe -m pip --version
```

macOS/Linux: `python3 -m venv .venv` and `source .venv/bin/activate`.

## Install

```bash
python -m pip install -e ".[dev]"
```

Without activation: `.venv/Scripts/python.exe -m pip install -e ".[dev]"`.

## Test

```bash
python -m pytest -q
```

Without activation: `.venv/Scripts/python.exe -m pytest -q`.

## Start the server

```bash
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Without activation: `.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000`.

The frontend dev server proxies `/api` to `http://127.0.0.1:8000`, so keep this host and port for local demos. Add `--reload` while developing.

## Validation rules

Every session goes through three checks, in order:

1. The canonical JSON Schema in `contracts/session-v1.schema.json`.
2. Strict Pydantic models in `app/models.py`: no extra fields, no NaN or Infinity, no string or boolean accepted as a number.
3. Lifecycle rules from `contracts/README.md`: nondecreasing time, attempt numbering, protocol order, no events after `trialEnd`, and `complete` only when every required trial ended validly.

Bodies over 5 MiB or with more than 100000 events are rejected with 413. Other invalid input returns 422 with `{"detail": {"code": "...", "message": "..."}}`. Error responses never include a traceback.

## Endpoints (C1)

| Method and path | Body | Response |
|---|---|---|
| `GET /api/health` | none | `{"status": "ok"}` |
| `POST /api/analyze` | Session JSON | AnalysisResult. Nothing is stored. |
| `POST /api/drawing-analysis` | Session JSON | DrawingAnalysis, descriptive only. Nothing is stored; no token needed. See `contracts/drawing-analysis.md`. |

Until calibration exists (C3), `configVersion`, `index` and every flag are `null`. Features that cannot be calculated have `value: null` and a `reason` such as `missing-tree2`, `insufficient-tree1-samples`, `zero-median-speed`, `surface-mismatch`, `not-in-protocol`, `short-tracking-trial` or `insufficient-tracking-coverage`.

### Example request

From the repository root, with the server running:

```bash
curl -X POST http://127.0.0.1:8000/api/analyze \
  -H "Content-Type: application/json" \
  --data-binary @contracts/examples/session-complete.synthetic.json
```

Actual response (synthetic fixture, not a recording):

```json
{"sessionId":"synthetic-mvp-complete","features":{"drawSpeedCV":{"value":3.162320799271784e-11,"reason":null},"treeSpeedChange":{"value":0.6666666666666666,"reason":null},"trackingError":{"value":0.0,"reason":null}},"configVersion":null,"flags":{"drawSpeedCV":null,"treeSpeedChange":null,"trackingError":null},"index":null,"message":"No compatible calibration available."}
```

`drawSpeedCV` is 0 within the contract tolerance of 1e-9. The tiny nonzero value comes from the 12-decimal coordinates in the fixture.

Invalid session (`contracts/examples/invalid/false-complete.json`), HTTP 422:

```json
{"detail":{"code":"false-complete","message":"The session is marked complete but required trials did not end validly."}}
```

Body over 5 MiB, HTTP 413:

```json
{"detail":{"code":"payload-too-large","message":"The session is larger than 5 MiB."}}
```

## Saving and laboratory metadata (C2)

### Configuration

The server reads two environment variables from its own process. It does not load `.env` files; `api/.env.example` only lists the names.

| Variable | Meaning | Default |
|---|---|---|
| `CROCO_DB_PATH` | SQLite file. Relative paths start from `api/`. | `api/data/croco.sqlite3` (ignored by Git) |
| `CROCO_OPERATOR_TOKEN` | Operator token for `/api/lab/*`. Empty or unset disables lab endpoints (503). | unset |

Set them before starting the server.

PowerShell:

```powershell
$env:CROCO_OPERATOR_TOKEN = "choose-a-long-random-value"
.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Git Bash:

```bash
export CROCO_OPERATOR_TOKEN="choose-a-long-random-value"
.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Never commit a real token. Share it with the operator in person, not in Git or chat history that is kept.

### Endpoints

| Method and path | Auth | Body | Response |
|---|---|---|---|
| `PUT /api/sessions/{id}` | none | Session | `{"id": "...", "saved": true}` |
| `GET /api/lab/sessions` | Bearer token | none | `{"items": [{"session": ..., "metadata": null or LabMetadata}]}` |
| `PATCH /api/lab/sessions/{id}` | Bearer token | LabMetadata, all four fields | `{"session": ..., "metadata": ...}` |

Upload rules:

- The same content uploaded again returns 200 and stores nothing new. Key order and formatting do not matter.
- The same id with different content returns 409 `id-conflict`. Saved data is never overwritten.
- A URL id that differs from the body id returns 422 `id-mismatch`.
- Participants cannot send `label`, `split` or any other extra field: the session is rejected with 422. New uploads always have `metadata: null`.

Metadata rules (PATCH):

- `human` needs `auditedVisualOnly: null`. `agentNormal` and `agentInformed` need `auditedVisualOnly: true`, set only after the visual-only audit. Otherwise 422 `invalid-metadata`.
- Agent sessions cannot be in `reference` (422).
- One `participantGroupId` cannot mix labels (409 `group-label-conflict`).
- One human `participantGroupId` stays in one split (409 `split-conflict`). An agent group identifies a run batch and may span splits.
- Metadata can be corrected until a saved configuration uses the session. After that it is locked (409 `metadata-locked`). Configurations arrive in C3.
- Unknown session id returns 404 `not-found`.

Authorization:

- Token not configured on the server: 503 `lab-disabled`.
- Missing or wrong `Authorization: Bearer <token>`: 401 `unauthorized`. The check runs before the body is read.

### Manual check

With `CROCO_OPERATOR_TOKEN` set and the server running, from the repository root:

```bash
curl -X PUT http://127.0.0.1:8000/api/sessions/synthetic-mvp-complete \
  -H "Content-Type: application/json" \
  --data-binary @contracts/examples/session-complete.synthetic.json
# restart the server, then:
curl http://127.0.0.1:8000/api/lab/sessions -H "Authorization: Bearer $CROCO_OPERATOR_TOKEN"
```

Verified on 2026-12-05 with a temporary database: first upload 200, repeat 200, changed content 409, id mismatch 422, after restart the session was still listed with all 431 events, lab without token 401, PATCH 200, server started without a token gives 503.

### Backup

From `api/`, while the server runs:

```bash
.venv/Scripts/python.exe scripts/collect.py backup
```

It uses the SQLite backup API and writes `demo/private/backups/croco-<UTC time>.sqlite3`. Copies contain participant recordings: keep them in `demo/private/` or on a private drive, never in Git.

## Rules, weights and evaluation (C3)

Formulas are in `contracts/features.md` and implemented only in `api/app/calibration.py`.

### Order of work

1. Upload sessions (`PUT /api/sessions/{id}`) and label them (`PATCH /api/lab/sessions/{id}`). Keep one person in one split.
2. `POST /api/lab/recalibrate` with `phase: "baseline"`: reference humans plus human and agentNormal weighting sessions.
3. `POST /api/lab/recalibrate` with `phase: "adapted"`: the same reference and the same human and agentNormal weighting sessions, plus agentInformed weighting sessions. It reuses the baseline rules; nothing is refit.
4. `POST /api/lab/evaluate` once for each configuration version, with the same evaluation session ids.

Freeze the configurations before looking at evaluation results. Do not recalibrate after seeing them.

### Minimum data

| Set | Needs |
|---|---|
| reference | complete sessions with all three features from at least 2 different people; humans only |
| weighting, baseline | at least 2 different people and 2 agentNormal sessions |
| weighting, adapted | the baseline sessions plus at least 2 agentInformed sessions |
| evaluation, baseline config | at least 2 different people and 2 agentNormal sessions |
| evaluation, adapted config | the same plus at least 2 agentInformed sessions |

Only complete sessions with all three features, one surface size and the same protocol, input mode and surface as the configuration count. Other sessions are excluded, never treated as flagged. When too few remain, the API answers 422 `insufficient-data` and lists every excluded session with the reason, for example `w-n2: Missing features: drawSpeedCV (insufficient-tree1-samples).`

### Guards

| Situation | Response |
|---|---|
| Session id starts with `synthetic-` | 422 `synthetic-session` |
| Unknown id | 404 `not-found` |
| Session has no lab metadata | 422 `missing-metadata` |
| Same id twice in one request | 422 `duplicate-ids` |
| Session in the wrong split, or an evaluation id used for fitting | 409 `wrong-split` |
| Same session or person in reference and weighting | 409 `split-overlap` or `split-conflict` |
| Agent in reference | 422 `agent-in-reference` |
| Adapted without a matching baseline | 422 `no-matching-baseline` |
| Unknown configuration version | 404 `not-found` |
| Metadata changes after a configuration used the session | 409 `metadata-locked` |

Configurations are immutable and keep their source session ids. `/api/analyze` uses the most recent configuration for exactly the session's protocol, input mode and surface size; otherwise `configVersion` and `index` stay null. `/api/lab/evaluate` always uses the version in the request.

The index is the sum of weights of flagged features. It is not a probability and has no human or bot threshold. When every weight is 0 the index is 0 with the message `No separating evidence in this configuration.`

### Manual check

Verified on 2026-12-05 against a running server with a temporary database and 14 unit-test sessions (not recordings): adapted before baseline 422, baseline 200, adapted 200, both evaluations 200, analyze switched to the latest configuration, an evaluation request including a weighting session 409, PATCH of a used reference session 409, and evaluation of the baseline version still worked after a server restart.

Baseline response (shortened):

```json
{"version":"baseline-20261205T153002Z-257069","weights":{"drawSpeedCV":0.3333333333333333,"treeSpeedChange":0.3333333333333333,"trackingError":0.3333333333333333},"counts":{"drawSpeedCV":{"humanFlagged":0,"humanValid":2,"normalFlagged":2,"normalValid":2,"informedFlagged":0,"informedValid":0}}}
```

Adapted response (shortened). The unit-test informed agent stays inside the human range for drawing, so those two weights fall to half:

```json
{"version":"adapted-20261205T153003Z-d94bfb","weights":{"drawSpeedCV":0.16666666666666666,"treeSpeedChange":0.16666666666666666,"trackingError":0.3333333333333333}}
```

### Dataset manifest

`demo/datasets/manifest.example.json` shows the structure for assigning real sessions. Keep the real manifest and exports in `demo/private/`.

## Data collection (C4)

### Setup

1. Pull `main` and restart the backend after any change in `contracts/`. The live protocol is `full-v3`; do not mix it with `full-v1` or `full-v2` sessions.
2. Start the backend with `CROCO_OPERATOR_TOKEN` set and the frontend with `npm run dev` in `web/`. Sessions go to `api/data/croco.sqlite3`.
3. Use a mouse, a maximized browser window and 100% zoom on every laptop. Do not resize the window between participants.
4. Make one probe session on each laptop, export it to `demo/private/probe/` and run `check` on that folder. Every laptop must report the same cohort, for example `full-v3, mouse, 840x504`. A laptop with a different surface size cannot contribute to the same calibration. Probe sessions are never labeled or used.
5. Fix the person codes and splits in `demo/private/participants-plan.csv` before the first participant. Codes carry the collector prefix so two people never share a code: Ioana `I_H01`, `I_H02`...; Ana `A_H01`...; Gabi `G_H01`.... Every collector may collect for all three splits; the split is tracked in the plan, not in the code.

### For each participant

1. The participant completes the session alone.
2. The operator selects Export JSON and stores the file as `demo/private/exports/humans/<code>_S<n>.json`, for example `I_H01_S1.json`.
3. On the collection laptop, also select Save to server. Exports from other laptops are uploaded later with `upload`.
4. In CROCO Lab, enter the code in Participant or run group, choose label `human` and the planned split.

An incomplete session is kept and stays incomplete. If a person repeats the session, the new session keeps the same code and split and only the file number changes (`I_H01_S2.json`). A person who repeats on another laptop keeps their first code; note the laptop change in the plan.

### Agent runs

Ana runs the agent on `full-v3` following `docs/agent-protocol.md` and hands over each export with its manifest. Store them in `demo/private/exports/agent/` and `demo/private/manifests/`. Set `auditedVisualOnly: true` in Lab only when the manifest audit shows screenshots and mouse or keyboard only. The agent splits are fixed by run number before features are viewed and recorded in `demo/private/agent-plan-v3-*.csv`.

### Commands

From `api/`:

```bash
.venv/Scripts/python.exe scripts/collect.py check ../demo/private/exports
.venv/Scripts/python.exe scripts/collect.py upload ../demo/private/exports
.venv/Scripts/python.exe scripts/collect.py backup
```

`check` validates every `.json` file, prints the three features, whether the session can enter calibration (and why not), its cohort, duplicate ids and a warning when usable sessions belong to different cohorts. It changes nothing.

`upload` runs `check`, then sends each valid file with `PUT /api/sessions/{id}`, the same request as Save to server. A repeated file is accepted again; a different file with an existing id is reported as 409 and not overwritten. It sets no lab metadata.

### Pooled analysis across surface sizes

The collected human sessions come from three surface sizes (608.885x365.323, 718.328x430.992 and 840x504) with different people on each. Lab calibration requires one exact surface, and no single surface has enough people in every split, so Lab configurations are not created. For this pilot all sessions are analyzed together instead, without changing the contract:

```bash
.venv/Scripts/python.exe scripts/pooled.py --agents ../demo/private/agent-plan-v3-all.csv --agent-folder ../demo/private/exports/agent --out ../demo/private/reports/final-all
```

`pooled.py` reads the human plan `demo/private/participants-plan.csv` and an agent plan with `groupId,label,split,sessionFile,auditedVisualOnly`. It uses the same feature code, flag rule and weight formula as Lab, keeps protocol and input mode separate, ignores only the surface size and never changes recorded data. It writes a JSON report and stores nothing on the server. Every report states that it is exploratory. Human medians per surface are printed as a descriptive check; differences between surfaces are differences between groups of people, not a measured screen effect.

The live `/api/analyze` index stays null for these sessions ("No compatible calibration available"). Showing a pooled index in the app would need a contract change.

Before fitting, the script rejects duplicate session IDs and human participant codes assigned to more than one split. The report lists these errors and contains no fitted rules or configurations. Repeated sessions from one person are allowed within the same split; agent groups may span splits when their session IDs are different. Use one stable participant code per person across all laptops. These checks do not change the feature formulas or the planned splits.

The pooled script does not enforce Lab's evaluation sample minimums. Evaluation results remain descriptive, including when exclusions reduce a subgroup to one run. Report the included and excluded sessions alongside the scores. Keep the frozen reports unchanged; check input integrity separately without retuning on evaluation results.

### Extended features (exploratory)

After the three-feature result was seen, Gabi asked for more features. `extended.py` adds eight, each listed in `CANDIDATES` with the reason a screenshot-driven agent could differ; the list was fixed before their values were computed:

```bash
.venv/Scripts/python.exe scripts/extended.py --agents ../demo/private/agent-plan-v3-all.csv
```

- Drawing, mean of both trees from `/api/drawing-analysis` code: `medianStraightness`, `directionEntropy`, `medianTurnAngleRad`, `medianPauseMs`, `initialDelayMs`; tree comparison: `shapeDistance`.
- Text: `textKeyIntervalMs`, the median time between inserted characters in the last text attempt (at least three insertions). Typed characters are never read.
- Tracking: `jumpReacquireMs`, the median time after each target jump until the pointer is within 0.05 surface diagonals of the shown target. Not back within 5000 ms is recorded as 5000.

The method is the same as `pooled.py`, with weight `max(0, D - F) / 11`. A missing feature is never flagged and adds nothing, so a session missing some features still gets an index from the others. The report goes to `demo/private/reports/extended/`. It is reported next to the three-feature result, never in place of it. Timing features can flag slow typists or people using assistive technology; a flag is not evidence that someone is not human.

### Separate behavioral index v2

Use the [v2 handoff](echipa/LIVRARE-INDEX-V2.md) for the new grouped index. It reads
existing labels and splits without changing SQLite and writes a new report:

```powershell
.venv/Scripts/python.exe scripts/behavioral.py --database data/croco.sqlite3 --pool-surfaces --out ../demo/private/reports/behavioral-v2
```

This explicitly exploratory reanalysis includes shape, ordered paths, pauses,
stroke construction and tracking. It does not replace the frozen `final-*`
reports or activate a v1 calibration. The JSON report can be imported in Lab's
Expanded index tab. Keep the report private; it contains participant codes.

### Preserving the original freeze

When collection ends: run `backup`, then run the analysis once and keep its report unchanged. With Lab calibration this means baseline, then adapted, then evaluating both once with the same evaluation sessions; with `pooled.py` it means one run per agreed variant. Do not change metadata, splits or rules after seeing evaluation results.
