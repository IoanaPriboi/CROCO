# Non-human sessions (B3)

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

## Limits

These are a few runs of one agent family and two scripts. They show how these particular non-human participants behave; they do not prove that CROCO reliably detects bots in general.
