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

Stop the server and copy the SQLite file. Keep copies outside the repository; they contain participant recordings.
