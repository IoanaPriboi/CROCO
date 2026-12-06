# Non-human sessions (B3)

For calibration, use the agent sessions in `full-v3/`. The top-level folder holds the earlier `full-v2` runs and the scripted bots, kept for description.

18 complete `full-v2` sessions recorded on 2026-12-06 between 01:00 and 02:00 Bucharest time, to compare with the sessions collected from people. None of them are human data. **None of them go into the reference split.**

`summary.csv` has one row per session: file, kind, strategy, status, events, duration, model, protocol and notes. Each `X.json` session has an `X.manifest.json`. AI agent sessions also have an `X.log.jsonl` with every model turn and action.

## AI agent: 8 sessions (`AGENT_naive_01..04`, `AGENT_informed_01..04`)

- A Gemini model gets only screenshots of the browser window (1280x900, DPR 1) and answers with mouse and keyboard function calls: `click`, `move`, `mouse_down`, `mouse_up`, `drag_and_drop`, `draw_path`, `type`, `press_key`, `wait`. Coordinates are normalized to 0-999.
- The harness (`../harness/agent.mjs`) runs those actions through Playwright input events. It never reads the DOM, the accessibility tree, console or network, and runs no page JavaScript. The agent started the session and clicked Export in the app itself; the harness only saves the downloaded file.
- `naive` uses the "Participant normal" prompt from `docs/echipa/START-B-capturare-agent.md`; `informed` uses the "Informat" prompt, which names the measured indicators. Every run starts in a fresh context.
- `draw_path` takes a list of points. The harness moves the pointer between them in short linear steps, so strokes are polylines, not freehand curves. With several seconds of model latency per action, the agent cannot follow the moving target continuously.

### Different models

The Gemini free tier allows only about 20 requests per day per model, so the runs used different free models. The model is in each manifest and in `summary.csv`:

| Model | naive | informed |
|---|---|---|
| gemini-3.8-flash | 01 | |
| gemini-3-flash-preview | 02 | |
| gemini-3.6-flash | | 01 |
| gemini-3.5-flash-lite | 03, 04 | 02, 03, 04 |

The cleanest naive vs informed comparison is on `gemini-3.5-flash-lite`: naive 03 and 04 against informed 02, 03 and 04.

## Scripted bots: 10 sessions (`BOT_naive_01..05`, `BOT_imitator_01..05`)

These are Playwright scripts (`../harness/bot.mjs`), not an AI agent. They read the DOM (canvas position, dot position), so `auditedVisualOnly` is `false`.

- `naive`: draws fast straight lines, jumps to the dot about once a second, types instantly, closes the loading dialog after 0.1 to 0.25 s.
- `imitator`: draws curved trunks and bumpy crowns with jitter and variable speed, follows the dot with a 250 to 400 ms lag and small tremor, types slowly with occasional typos, waits 1.5 to 4 s on loading.

## Update: full-v3 agent sessions (`full-v3/`)

The sessions above are `full-v2`. People were collected on `full-v3`, so the agent ran again on the deployed app (https://croco-aingels.netlify.app/), same 1280x900 window, which gives the same 840x504 surface as the human sessions. These are the agent sessions to use for weighting and evaluation; the `full-v2` ones stay descriptive.

- One model for every run: `gemini-3.5-flash-lite`, same prompts as above.
- The agent also has `move_path` (move the pointer through points over a set time, without pressing) and `scroll`. Without `move_path`, most `full-v2` runs did not keep the pointer on the tracking area long enough and got `insufficient-tracking-coverage`.
- `full-v3/summary.csv` lists protocol, surface, events and an approximate tracking coverage per session, computed with the same rule as `api/app/features.py` (`../harness/coverage.mjs`). Coverage under 0.5 means trackingError will be missing.
- In these runs the agent drew each tree as one `draw_path` stroke.
- Only the local JSON export was used. Nothing was saved to the collection server.

### Reserve runs

- `full-v3/AGENT_informed_04` and `AGENT_naive_04` use the same model. `naive_04` is complete but its tracking coverage is 0.00 (the pointer never stayed on the tracking area), so trackingError will be missing.
- After that, `gemini-3.5-flash-lite` reached its free daily limit (500 requests). Two more reserves ran on a different model, `gemini-3.1-flash-lite`, in `full-v3-reserve-other-model/`: `AGENT_naive_05` (coverage 0.81) and `AGENT_informed_05` (coverage 0.73). Same app, window, surface and prompts; only the model differs, so use them only if a different model is acceptable for evaluation.

## CROCO Reflex (`reflex/`)

Reflex is the experimental reaction-time playground outside the main app (signal at an unpredictable moment, 10 signals, miss after 2 s). It is not part of the calibrated protocol; these sessions are descriptive.

- **AI agent, 6 sessions** (`REFLEX_AGENT_naive_01..03`, `REFLEX_AGENT_informed_01..03`, all `gemini-3.5-flash-lite`). Screenshots only; the page ran with `?mute`, and the agent chose the visual signal (a 300 ms colour change) itself, because it cannot hear. The informed prompt says that reaction time is measured and that people usually respond in about 0.2 to 0.6 s.
- **Result:** across 60 signals the agent responded in time to none: 58 misses and 2 late responses. Each screenshot round trip takes seconds, so it only sees a signal when a screenshot happens to land on the 300 ms flash.
- In `REFLEX_AGENT_naive_03` the model stopped once before exporting; the operator sent one text reminder to export, recorded in its manifest. Earlier attempts that never exported are not included.
- **Scripted bots, 6 sessions** (`REFLEX_BOT_naive_01..03`, `REFLEX_BOT_imitator_01..03`, `../harness/reflex-bot.mjs`). They read the DOM to see the flash. Naive responds at once (7 to 19 ms, all marked anticipation). Imitator waits 250 to 450 ms: 10 of 10 hits with a median near 350 ms, which looks like a person. Reaction time alone does not separate this bot from people.
- `reflex/summary.csv`: hits, misses, late, anticipation and median reaction per session.

## Limits

These are a few runs of one agent family and two scripts. They show how these particular non-human participants behave; they do not prove that CROCO reliably detects bots in general.
