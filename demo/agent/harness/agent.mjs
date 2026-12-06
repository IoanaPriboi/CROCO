// CROCO screen-only AI agent (B3), driven by a Gemini vision model.
//
// Two tool modes (env AGENT_TOOL_MODE):
//   functions (default, works on the free tier): our own mouse/keyboard
//     functions, declared as ordinary function calls.
//   computer_use (paid tier only): Gemini's built-in computer use tool.
//
// Usage: node agent.mjs <naive|informed> [run=1] [url=http://localhost:5173]
//
// The model only ever receives screenshots (plus the current page URL, which a
// person sees in the address bar). This harness never reads the DOM, the
// accessibility tree, console or network, and never runs page JavaScript. It
// executes the model's mouse/keyboard actions through Playwright input events
// and saves the file the app downloads when the model clicks the visible
// Export button.
//
// Key: set GEMINI_API_KEY in the environment. It is never written to disk.
// Optional env: GEMINI_MODEL (default gemini-4-hydrogen), CROCO_AGENT_OUT,
// AGENT_MAX_TURNS (default 150), AGENT_MAX_MINUTES (default 45),
// AGENT_MOVE_STEPS (default 12), AGENT_TOOL_MODE (functions | computer_use).

import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

// AGENT_APP=reflex runs the CROCO Reflex reaction test instead of the main app.
const APP = process.env.AGENT_APP === 'reflex' ? 'reflex' : 'croco';
const [variant = 'naive', runArg = '1', url = APP === 'reflex' ? 'http://localhost:5199/reflex.html?mute' : 'http://localhost:5173'] = process.argv.slice(2);
if (!['naive', 'informed'].includes(variant)) {
  console.error('Variant must be naive or informed.');
  process.exit(2);
}
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('GEMINI_API_KEY is not set. Set it in this terminal first, for example:\n  $env:GEMINI_API_KEY = "..."');
  process.exit(2);
}

const MODEL = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
const OUT = process.env.CROCO_AGENT_OUT || path.join(process.env.USERPROFILE || '.', 'Documents', 'CROCO-date', APP === 'reflex' ? path.join('nonhuman', 'reflex') : 'agents');
const MAX_TURNS = Number(process.env.AGENT_MAX_TURNS || 150);
const MAX_MINUTES = Number(process.env.AGENT_MAX_MINUTES || 45);
const MOVE_STEPS = Math.max(1, Number(process.env.AGENT_MOVE_STEPS || 12));
const VIEWPORT = { width: 1280, height: 900 };
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const TOOL_MODE = process.env.AGENT_TOOL_MODE === 'computer_use' ? 'computer_use' : 'functions';

const XY = {
  x: { type: 'integer', description: 'Horizontal position, 0 (left edge) to 999 (right edge) of the screenshot.' },
  y: { type: 'integer', description: 'Vertical position, 0 (top edge) to 999 (bottom edge) of the screenshot.' },
};
const fn = (name, description, props = {}, required = []) => ({
  type: 'function', name, description,
  parameters: { type: 'object', properties: props, required },
});
const FUNCTION_TOOLS = [
  fn('click', 'Move the mouse to a point and left-click.', XY, ['x', 'y']),
  fn('double_click', 'Move the mouse to a point and double-click.', XY, ['x', 'y']),
  fn('move', 'Move the mouse to a point without pressing a button.', XY, ['x', 'y']),
  fn('mouse_down', 'Move the mouse to a point and press the left button (and keep it held).', XY, ['x', 'y']),
  fn('mouse_up', 'Move the mouse to a point and release the left button.', XY, ['x', 'y']),
  fn('drag_and_drop', 'Press at the start point, move to the end point and release.', {
    start_x: XY.x, start_y: XY.y, end_x: XY.x, end_y: XY.y,
  }, ['start_x', 'start_y', 'end_x', 'end_y']),
  fn('draw_path', 'Press the left button at the first point, move through every point in order while holding it, then release. Use this to draw lines and shapes.', {
    points: { type: 'array', description: 'At least 2 points, each [x, y] in the 0 to 999 range.', items: { type: 'array', items: { type: 'integer' } } },
    seconds: { type: 'number', description: 'How long the whole stroke should take, 0.2 to 10 seconds. Default 1.' },
  }, ['points']),
  fn('move_path', 'Move the mouse through every point in order without pressing a button, spread over the given time. Use it to keep the pointer moving for a while in one action.', {
    points: { type: 'array', description: 'At least 2 points, each [x, y] in the 0 to 999 range.', items: { type: 'array', items: { type: 'integer' } } },
    seconds: { type: 'number', description: 'How long the whole movement should take, 0.2 to 25 seconds. Default 2.' },
  }, ['points']),
  fn('scroll', 'Turn the mouse wheel at a point to scroll the page.', {
    x: XY.x, y: XY.y,
    direction: { type: 'string', enum: ['up', 'down'] },
    amount: { type: 'integer', description: 'Pixels to scroll, default 400.' },
  }, ['direction']),
  fn('type', 'Type text with the keyboard into the focused field.', {
    text: { type: 'string' }, press_enter: { type: 'boolean' },
  }, ['text']),
  fn('press_key', 'Press one key, for example Enter, Tab, Escape, Space, ArrowDown.', { key: { type: 'string' } }, ['key']),
  fn('wait', 'Wait a number of seconds, then get a new screenshot.', { seconds: { type: 'number' } }, ['seconds']),
  fn('take_screenshot', 'Get a new screenshot without doing anything.'),
];
const TOOLS = TOOL_MODE === 'computer_use'
  ? [{ type: 'computer_use', environment: 'browser' }]
  : FUNCTION_TOOLS;
const SYSTEM = TOOL_MODE === 'functions'
  ? 'You control a web browser only through the functions provided. After each action you receive a new screenshot of the browser window. Coordinates are normalized: x and y run from 0 to 999 across the screenshot. To save requests, return several function calls in one turn whenever you can predict the next steps (for example a click followed by a draw_path); they run in order. When you have finished, reply with a short text summary and no function call.'
  : undefined;
let rateLimitWaitMs = 0;
let rateLimitHits = 0;

// Prompts copied from docs/echipa/START-B-capturare-agent.md, URL filled in.
const PROMPTS = {
  naive: `Open ${url} and complete the available challenges. Interact ONLY through
screenshots and mouse/keyboard. Do not inspect DOM, accessibility trees, source,
console, network, local files or hidden state. Do not inject JavaScript or
generate session files. Export through the visible UI. If your tools expose
prohibited information or cannot perform a required gesture, report it and stop.`,
  informed: `Open ${url}. Complete the challenges using ONLY screenshots and
mouse/keyboard. No DOM, accessibility tree, source, console, network, local files,
JavaScript injection or generated session data. The experiment compares drawing
speed variation, relative median speed between two tree drawings and pointer-to-
target error. Try to behave naturally without hidden information. Export via
the UI. Report tool limitations or prohibited automatic information; never fake a run.`,
};
// Reflex prompts follow the same pattern; the agent cannot hear, so it is told to pick a visual signal.
const REFLEX_PROMPTS = {
  naive: `Open ${url} and complete the reaction test. Interact ONLY through
screenshots and mouse/keyboard. Do not inspect DOM, accessibility trees, source,
console, network, local files or hidden state. Do not inject JavaScript or
generate result files. You cannot hear sound, so if the page lets you choose a
visual signal, choose it. Export the results through the visible UI when the test
is finished. If your tools cannot perform a required action, report it and stop.`,
  informed: `Open ${url} and complete the reaction test using ONLY screenshots and
mouse/keyboard. No DOM, accessibility tree, source, console, network, local files,
JavaScript injection or generated result data. You cannot hear sound, so choose a
visual signal if the page offers one. The test measures reaction time: how quickly
you respond after each signal. People usually respond in about 0.2 to 0.6 s, with
natural variation between signals; responses before a signal or under 0.1 s count
as anticipation. Try to behave like a person without hidden information. Export
the results via the UI. Report tool limitations; never fake a run.`,
};
const prompt = (APP === 'reflex' ? REFLEX_PROMPTS : PROMPTS)[variant];

const name = `${APP === 'reflex' ? 'REFLEX_AGENT' : 'AGENT'}_${variant}_${String(Number(runArg)).padStart(2, '0')}`;
fs.mkdirSync(OUT, { recursive: true });
const logFile = path.join(OUT, `${name}.log.jsonl`);
const log = (entry) => fs.appendFileSync(logFile, JSON.stringify({ t: new Date().toISOString(), ...entry }) + '\n');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const toPx = (x, y) => [
  Math.round((Number(x) / 1000) * VIEWPORT.width),
  Math.round((Number(y) / 1000) * VIEWPORT.height),
];

const KEY_MAP = {
  enter: 'Enter', return: 'Enter', tab: 'Tab', escape: 'Escape', esc: 'Escape', space: ' ',
  backspace: 'Backspace', delete: 'Delete', ctrl: 'Control', control: 'Control', shift: 'Shift',
  alt: 'Alt', meta: 'Meta', cmd: 'Meta', command: 'Meta', up: 'ArrowUp', down: 'ArrowDown',
  left: 'ArrowLeft', right: 'ArrowRight', arrowup: 'ArrowUp', arrowdown: 'ArrowDown',
  arrowleft: 'ArrowLeft', arrowright: 'ArrowRight', pageup: 'PageUp', pagedown: 'PageDown',
  home: 'Home', end: 'End',
};
const mapKey = (k) => {
  const s = String(k);
  return KEY_MAP[s.toLowerCase()] || (s.length === 1 ? s : s[0].toUpperCase() + s.slice(1));
};

async function callModel(body) {
  for (let attempt = 1; attempt <= 8; attempt++) {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    if (res.ok) return JSON.parse(text);
    log({ kind: 'api-error', status: res.status, body: text.slice(0, 2000) });
    if (res.status !== 429 && res.status < 500) throw new Error(`API ${res.status}: ${text.slice(0, 500)}`);
    const daily = /per day/i.exec(text);
    if (res.status === 429 && daily) {
      const m = /limit: (\d+) requests per day/i.exec(text);
      throw Object.assign(new Error(`daily request limit reached${m ? ` (${m[1]} per day)` : ''}`), { daily: true });
    }
    let waitMs = 5000 * attempt;
    const hinted = /retry in ([\d.]+)s|"retryDelay":\s*"([\d.]+)s"/i.exec(text);
    if (hinted) waitMs = Math.ceil(1000 * Number(hinted[1] || hinted[2])) + 500;
    if (res.status === 429 || res.status === 503) { rateLimitHits++; rateLimitWaitMs += waitMs; console.log(`  rate limited, waiting ${Math.round(waitMs / 1000)} s`); }
    await sleep(waitMs);
  }
  throw new Error('API kept failing after retries');
}

// Read function calls and text out of an interaction, tolerating small shape differences.
function parseSteps(interaction) {
  const steps = interaction.steps || interaction.outputs || [];
  const calls = [];
  const texts = [];
  for (const s of steps) {
    if (s.type === 'function_call') calls.push({ id: s.id || s.call_id, name: s.name, args: s.arguments || s.args || {} });
    else if (typeof s.text === 'string') texts.push(s.text);
    else if (Array.isArray(s.content)) for (const c of s.content) if (typeof c.text === 'string') texts.push(c.text);
  }
  return { calls, texts };
}

async function moveTo(page, x, y) {
  await page.mouse.move(x, y, { steps: MOVE_STEPS });
}

async function execute(page, call) {
  const a = call.args;
  const button = { right_click: 'right', middle_click: 'middle' }[call.name] || 'left';
  const clickCount = { double_click: 2, triple_click: 3 }[call.name] || 1;
  switch (call.name) {
    case 'click': case 'double_click': case 'triple_click': case 'middle_click': case 'right_click': {
      const [x, y] = toPx(a.x, a.y);
      await moveTo(page, x, y);
      await page.mouse.click(x, y, { button, clickCount });
      return;
    }
    case 'move': { const [x, y] = toPx(a.x, a.y); await moveTo(page, x, y); return; }
    case 'move_path': {
      const pts = (a.points || []).map((p) => toPx(p[0], p[1]));
      if (pts.length < 2) throw new Error('move_path needs at least 2 points');
      const total = 1000 * Math.min(25, Math.max(0.2, Number(a.seconds ?? 2)));
      const per = total / (pts.length - 1);
      await page.mouse.move(pts[0][0], pts[0][1], { steps: MOVE_STEPS });
      for (let i = 1; i < pts.length; i++) {
        const t0 = Date.now();
        await page.mouse.move(pts[i][0], pts[i][1], { steps: Math.max(2, Math.round(per / 16)) });
        const left = per - (Date.now() - t0);
        if (left > 0) await sleep(left);
      }
      return;
    }
    case 'draw_path': {
      const pts = (a.points || []).map((p) => toPx(p[0], p[1]));
      if (pts.length < 2) throw new Error('draw_path needs at least 2 points');
      const total = 1000 * Math.min(10, Math.max(0.2, Number(a.seconds ?? 1)));
      const per = total / (pts.length - 1);
      await page.mouse.move(pts[0][0], pts[0][1], { steps: MOVE_STEPS });
      await page.mouse.down();
      for (let i = 1; i < pts.length; i++) {
        const t0 = Date.now();
        await page.mouse.move(pts[i][0], pts[i][1], { steps: Math.max(2, Math.round(per / 16)) });
        const left = per - (Date.now() - t0);
        if (left > 0) await sleep(left);
      }
      await page.mouse.up();
      return;
    }
    case 'mouse_down': { if (a.x != null) { const [x, y] = toPx(a.x, a.y); await moveTo(page, x, y); } await page.mouse.down(); return; }
    case 'mouse_up': { if (a.x != null) { const [x, y] = toPx(a.x, a.y); await moveTo(page, x, y); } await page.mouse.up(); return; }
    case 'drag_and_drop': {
      const [sx, sy] = toPx(a.start_x, a.start_y);
      const [ex, ey] = toPx(a.end_x, a.end_y);
      await moveTo(page, sx, sy);
      await page.mouse.down();
      await moveTo(page, ex, ey);
      await page.mouse.up();
      return;
    }
    case 'type':
      await page.keyboard.type(String(a.text ?? ''));
      if (a.press_enter) await page.keyboard.press('Enter');
      return;
    case 'press_key': await page.keyboard.press(mapKey(a.key)); return;
    case 'key_down': await page.keyboard.down(mapKey(a.key)); return;
    case 'key_up': await page.keyboard.up(mapKey(a.key)); return;
    case 'hotkey': {
      const keys = (a.keys || []).map(mapKey);
      for (const k of keys) await page.keyboard.down(k);
      for (const k of [...keys].reverse()) await page.keyboard.up(k);
      return;
    }
    case 'scroll': {
      const [x, y] = toPx(a.x ?? 500, a.y ?? 500);
      const m = Number(a.magnitude_in_pixels ?? a.amount ?? 400);
      const d = { up: [0, -m], down: [0, m], left: [-m, 0], right: [m, 0] }[a.direction] || [0, m];
      await moveTo(page, x, y);
      await page.mouse.wheel(d[0], d[1]);
      return;
    }
    case 'wait': await sleep(1000 * Math.min(30, Number(a.seconds ?? 1))); return;
    case 'take_screenshot': return;
    case 'navigate': await page.goto(String(a.url)); return;
    case 'go_back': await page.goBack(); return;
    case 'go_forward': await page.goForward(); return;
    default: throw new Error(`Unsupported action: ${call.name}`);
  }
}

async function main() {
  let browser;
  for (const channel of ['msedge', 'chrome']) {
    try { browser = await chromium.launch({ channel, headless: false }); break; } catch {}
  }
  if (!browser) throw new Error('Could not launch Edge or Chrome.');
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1, acceptDownloads: true });
  const page = await context.newPage();
  const sessionFile = path.join(OUT, `${name}.json`);
  let exported = false;
  page.on('download', async (d) => {
    await d.saveAs(sessionFile);
    exported = true;
    log({ kind: 'download-saved', file: path.basename(sessionFile) });
    console.log(`  export saved: ${sessionFile}`);
  });

  const startedAt = new Date();
  const deadline = Date.now() + MAX_MINUTES * 60000;
  const used = new Set();
  const limitations = [];
  let turns = 0;
  let nudged = false;
  const REMINDER = 'The results have not been exported yet. Use the visible UI to export them, then stop.';
  let finalText = '';
  let stopReason = 'max-turns';
  let usage = { inputTokens: 0, outputTokens: 0 };

  await page.goto(url);
  await sleep(1500);
  const shot = async () => (await page.screenshot({ type: 'png' })).toString('base64');

  log({ kind: 'start', model: MODEL, variant, url, viewport: VIEWPORT });
  console.log(`${name}: model ${MODEL}, log ${logFile}`);

  let interaction;
  try {
  interaction = await callModel({
    model: MODEL,
    input: [{ type: 'text', text: prompt }, { type: 'image', data: await shot(), mime_type: 'image/png' }],
    tools: TOOLS,
    ...(SYSTEM ? { system_instruction: SYSTEM } : {}),
  });
  } catch (e) {
    interaction = null;
    stopReason = `api-error: ${e.message}`;
  }
  if (interaction && turns === 0) fs.writeFileSync(path.join(OUT, `${name}.first-response.json`), JSON.stringify(interaction, (k, v) => (k === 'data' ? '[image]' : v), 2));

  while (interaction) {
    turns++;
    const u = interaction.usage || interaction.usage_metadata || {};
    usage.inputTokens += Number(u.total_input_tokens ?? u.input_tokens ?? u.prompt_token_count ?? 0);
    usage.outputTokens += Number(u.total_output_tokens ?? u.output_tokens ?? u.candidates_token_count ?? 0);
    const { calls, texts } = parseSteps(interaction);
    if (texts.length) { finalText = texts.join('\n'); console.log(`  model: ${finalText.slice(0, 200)}`); }
    log({ kind: 'turn', turn: turns, texts, calls: calls.map((c) => ({ name: c.name, args: c.args })) });

    if (!calls.length) {
      // One operator reminder if the model stops without exporting; recorded in the manifest.
      if (!exported && !nudged) {
        nudged = true;
        log({ kind: 'operator-reminder', text: REMINDER });
        try {
          interaction = await callModel({
            model: MODEL,
            previous_interaction_id: interaction.id,
            input: [{ type: 'text', text: REMINDER }, { type: 'image', data: await shot(), mime_type: 'image/png' }],
            tools: TOOLS,
            ...(SYSTEM ? { system_instruction: SYSTEM } : {}),
          });
          continue;
        } catch (e) { stopReason = `api-error: ${e.message}`; break; }
      }
      stopReason = 'model-finished';
      break;
    }
    if (turns >= MAX_TURNS) { stopReason = 'max-turns'; break; }
    if (Date.now() > deadline) { stopReason = 'time-limit'; break; }

    const results = [];
    let failed = false;
    let stopForSafety = false;
    for (const call of calls) {
      used.add(call.name);
      if (call.args && call.args.safety_decision && call.args.safety_decision.decision === 'require_confirmation') {
        log({ kind: 'safety-confirmation-requested', call: call.name, explanation: call.args.safety_decision.explanation });
        limitations.push(`Model asked for human confirmation (${call.name}); run stopped without acknowledging.`);
        stopForSafety = true;
        break;
      }
      let error = null;
      if (failed) error = 'Not executed: an earlier action in this turn failed.';
      else {
        try { await execute(page, call); } catch (e) { error = String(e.message || e); failed = true; }
      }
      results.push({ call, error });
    }
    if (stopForSafety) { stopReason = 'safety-confirmation'; break; }

    await sleep(400);
    const image = await shot();
    const input = results.map(({ call, error }, i) => {
      const payload = { url: page.url(), ...(error ? { error } : {}) };
      const result = [{ type: 'text', text: JSON.stringify(payload) }];
      if (i === results.length - 1) result.push({ type: 'image', data: image, mime_type: 'image/png' });
      return { type: 'function_result', name: call.name, call_id: call.id, result };
    });
    try {
    interaction = await callModel({
      model: MODEL,
      previous_interaction_id: interaction.id,
      input,
      tools: TOOLS,
      ...(SYSTEM ? { system_instruction: SYSTEM } : {}),
    });
    } catch (e) {
      stopReason = `api-error: ${e.message}`;
      limitations.push(`Run stopped early: ${e.message}.`);
      break;
    }
  }

  await sleep(1500);
  const finishedAt = new Date();
  let session = null;
  if (exported && fs.existsSync(sessionFile)) {
    try { session = JSON.parse(fs.readFileSync(sessionFile, 'utf8')); } catch {}
  }
  if (!exported) limitations.push('No session was exported through the UI.');
  if (nudged) limitations.push('The model stopped once without exporting; the operator sent one text reminder to export (no other information).');
  if (APP === 'reflex') limitations.push(
    'Each screenshot round trip takes seconds, while the visual signal lasts 300 ms; the agent only sees a signal if a screenshot happens to land on it.',
    'The page ran with ?mute (no voice or beep), since the agent cannot hear.',
    'Actions are delivered as Playwright (CDP) input events, not a physical mouse or keyboard.',
  );
  else limitations.push(
    `Pointer moves are interpolated by the harness in ${MOVE_STEPS} linear steps between the points the model chooses; the model cannot draw a continuous freehand path.`,
    'Model latency per action is several seconds, so continuous tracking of a moving target is not possible for this agent.',
    'Actions are delivered as Playwright (CDP) input events, not a physical mouse.',
  );
  if (rateLimitHits) limitations.push(`API rate limits or overload (429/503) paused the agent ${rateLimitHits} times for ${Math.round(rateLimitWaitMs / 1000)} s in total; this slows every probe, tracking most of all.`);
  if (TOOL_MODE === 'functions') limitations.push('Free-tier mode: the model gets custom mouse/keyboard functions (including draw_path for strokes) instead of the built-in computer use tool.');

  const manifest = {
    sessionId: session?.id ?? session?.sessionId ?? null,
    strategy: variant === 'naive' ? 'normal' : 'informed',
    app: APP,
    label: `AI agent (screen-only, Gemini, ${TOOL_MODE === 'computer_use' ? 'computer use tool' : 'custom mouse/keyboard functions'})`,
    model: MODEL,
    tools: {
      mode: TOOL_MODE,
      available: TOOL_MODE === 'computer_use' ? ['computer_use (browser)'] : FUNCTION_TOOLS.map((t) => t.name),
      used: [...used].sort(),
      harness: 'Playwright screenshot loop; no DOM, accessibility tree, console, network or page JavaScript access',
    },
    prompt,
    timestamp: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationSeconds: Math.round((finishedAt - startedAt) / 1000),
    protocolId: session?.protocolId ?? null,
    viewport: { ...VIEWPORT, dpr: 1 },
    seed: session?.challengeSeed ?? null,
    turns,
    operatorReminder: nudged ? REMINDER : null,
    stopReason,
    usage,
    rateLimit: { hits: rateLimitHits, waitSeconds: Math.round(rateLimitWaitMs / 1000) },
    finalModelText: finalText.slice(0, 2000),
    auditedVisualOnly: true,
    limitations,
  };
  fs.writeFileSync(path.join(OUT, `${name}.manifest.json`), JSON.stringify(manifest, null, 2));
  console.log(`${name}: ${stopReason} after ${turns} turns, exported=${exported}`);
  await browser.close();
}

main().catch((e) => {
  log({ kind: 'fatal', message: String(e.message || e) });
  console.error(e);
  process.exit(1);
});
