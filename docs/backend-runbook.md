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
