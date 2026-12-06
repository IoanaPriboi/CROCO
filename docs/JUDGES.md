# CROCO: judge's guide

## Open the hosted application

Open **[croco-aingels.netlify.app](https://croco-aingels.netlify.app/)**.
No account, installation, API key, camera or operator token is needed.
The frontend runs on Netlify and scoring runs on Render; the team's laptops
do not need to be on. Use a desktop or laptop with a mouse or trackpad.
Touch/pen recordings can be exported but are not compatible with this scoring configuration.

Click **Start session** and complete the challenges:

1. Draw one tree. The 30-second guide is a suggestion, not a cutoff.
2. Follow the moving dot with the pointer. A mouse/trackpad does not need to be held down.
3. Draw a second tree without looking at the first one.
4. Copy the static distorted text and submit. Browser zoom is allowed.
5. Close the loading screen using its visible X, or wait for automatic closure
   after at most 12 seconds.
6. On **Your result**, inspect the comparison, drawing overlay and replay.

The first score request after inactivity may take around a minute while Render
starts. Wait for the result or use **Retry score** if a request fails. To check
the backend before a presentation, open [API health](https://croco-6vo2.onrender.com/api/health).
The bare Render URL returns `Not Found` because it hosts the API, not the interface.

Use **Export session** before closing or refreshing to keep a JSON recording.
Use **Import session file** on the start screen to reopen it. The hosted app
processes sessions in memory and does not save them. Imported provenance is not verified.

## Try the separate Reflex prototype

Open **[CROCO Reflex](https://croco-aingels.netlify.app/reflex/)**. Choose a signal
and a response, then press **Start**. You can also find **Try CROCO Reflex** on
the main CROCO start screen. After 10 signals, inspect the reaction times
and use **Export results** to keep a JSON copy. **Escape** stops a session early;
its export remains incomplete. Voice and vibration support depend on the browser
and device. Microphone permission is needed for voice responses.

Reflex runs without the Python backend. Its exports are separate from the main
CROCO session format and must not be imported into the main Lab or calibration.
It is an experimental prototype, not a validated accessible alternative or bot
detector. See [local setup](../demo/agent/reflex/README.md).

## What the result means

The Python backend computes behavioral indicators with a frozen v3 configuration.
It does not recalibrate for each visitor. An exploratory demo threshold of
0.3590909090909091 controls the display:

| Display | Meaning |
|---|---|
| Green check: Human-like behavior | The score, or its entire possible interval, is at or below the demo threshold. |
| Red X: Automation-like behavior | The score, or its entire possible interval, is above the demo threshold. |
| Neutral: Inconclusive result | The interval crosses the threshold, or a comparison is unavailable. |

Completing the challenges does not guarantee every indicator can be measured.
The main panel says **Experimental classification**. Explanations, limits and
technical values are inside the initially collapsed **About this score**.
Partial results retain their possible interval and coverage there; missing data is
never replaced with a human or AI label. See **About this score** for details.
This is not a probability, identity check or validated bot detector. The small
sample, mixed screen sizes and tested agent/controller limitations restrict
generalization. The visual/motor tasks are not universally accessible.
See [threshold method and limitations](echipa/PRAG-DEMO.md).

## Run locally from a fresh clone

Prerequisites: Git, Python 3.11 or newer, and Node.js compatible with the frontend
(22.22.2+ in the 22 series, 24.15.0+ in the 24 series, or 26+).
The project has been tested with Python 3.14.3 and Node.js 24.22.1.
Internet access is needed to clone and install dependencies. Once installed,
this local route does not use Render, Netlify or a paid AI API.

Clone once:

```text
git clone https://github.com/IoanaPriboi/CROCO.git
cd CROCO
```

If the repository is already cloned, open its root folder instead. Start the
backend and frontend in **two separate terminals**, keeping both running.

### Terminal 1: backend on Windows PowerShell

Run from the repository root:

```powershell
python -m venv api/.venv
api/.venv/Scripts/python.exe -m pip install -r deploy/oracle/requirements.txt
$env:CROCO_V3_REPORT_PATH = (Resolve-Path 'api/config/behavioral-v3.public.json').Path
api/.venv/Scripts/python.exe -m uvicorn app.main:app --app-dir api --host 127.0.0.1 --port 8000
```

The requirements folder has a historical name; these are ordinary Python runtime
dependencies, and no Oracle account is needed. The environment variable selects
the bundled aggregate scoring configuration. No private report, participant data,
Lab calibration or token is needed for the score.

### Terminal 1 alternative: backend on macOS/Linux

Run from the repository root:

```bash
python3 -m venv api/.venv
api/.venv/bin/python -m pip install -r deploy/oracle/requirements.txt
export CROCO_V3_REPORT_PATH="$PWD/api/config/behavioral-v3.public.json"
api/.venv/bin/python -m uvicorn app.main:app --app-dir api --host 127.0.0.1 --port 8000
```

### Terminal 2: frontend on any system

Open another terminal in the repository root:

```text
cd web
npm ci
npm run dev
```

Open **[http://127.0.0.1:5173](http://127.0.0.1:5173)**. Vite forwards analysis
requests to the local backend on port 8000. Check the backend at
[http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health).

On subsequent starts, skip virtual-environment creation and dependency installation.
Set CROCO_V3_REPORT_PATH again in a new backend terminal, start uvicorn, and start
`npm run dev` in the frontend terminal. Stop each process with Ctrl+C.

The local developer interface also exposes optional Lab and Save controls.
They are not needed to try the demo. Local saves use SQLite; Lab requires an
operator token and data that are deliberately not included in Git. Its older
calibration panel may say `No compatible calibration available`; the frozen v3
result at the top uses the bundled configuration independently.

## Troubleshooting

| Symptom | Action |
|---|---|
| Hosted score is slow | Wait for Render to start, then use Retry score if needed. |
| Local score configuration unavailable | Set CROCO_V3_REPORT_PATH as above in the same terminal that starts uvicorn. |
| Local API cannot be reached | Keep terminal 1 running; confirm /api/health returns status ok. |
| Port 5173 or 8000 is occupied | Stop your previous CROCO process with Ctrl+C before starting another. |
| Input/protocol incompatible | Run a new full-v3 session on desktop with mouse/trackpad; old or touch recordings remain exportable. |
| Missing indicators | Read the partial interval and coverage. Do not treat it as a failed test or an AI verdict. |

The browser holds the current recording in memory: export before refresh or shutdown.
For deployment details, see [online scoring](echipa/SCOR-ONLINE.md).
For development and optional Lab setup, see [backend runbook](backend-runbook.md).
