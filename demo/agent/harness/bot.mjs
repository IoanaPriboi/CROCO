// CROCO scripted bots (Playwright). These are scripted bots, not AI agents.
// They read the page DOM (canvas box, dot position) and drive the mouse/keyboard.
// Outputs: out/BOT_<type>_<NN>.json (exported through the app's Export button)
// and out/BOT_<type>_<NN>.manifest.json (provenance).
//
// Usage: node bot.mjs <naive|imitator|both> [runs=3] [seed=1] [url=http://localhost:5173]

import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const [type = 'both', runsArg = '3', seedArg = '1', url = 'http://localhost:5173'] = process.argv.slice(2);
const RUNS = Number(runsArg);
const SEED = Number(seedArg);
const OUT = process.env.CROCO_BOT_OUT ?? path.join(import.meta.dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });

function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const range = (lo, hi) => lo + next() * (hi - lo);
  const gauss = (sd = 1) => {
    const u = 1 - next(), v = next();
    return sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  return { next, range, gauss, int: (lo, hi) => Math.floor(range(lo, hi + 1)) };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function nextIndex(t) {
  const taken = fs.readdirSync(OUT).filter((f) => f.startsWith(`BOT_${t}_`) && f.endsWith('.json') && !f.includes('manifest'));
  const nums = taken.map((f) => Number(f.match(/_(\d+)\.json$/)?.[1] ?? 0));
  return (nums.length ? Math.max(...nums) : 0) + 1;
}

/* ---------------- drawing ---------------- */
// Shapes are lists of strokes in normalized surface coordinates [0,1].
function naiveTree(r) {
  const cx = r.range(0.4, 0.6);
  const top = r.range(0.25, 0.35);
  return [
    [[cx, 0.9], [cx, top + 0.25]],
    [[cx, top + 0.25], [cx - 0.15, top]],
    [[cx, top + 0.25], [cx + 0.15, top]],
    [[cx, top + 0.4], [cx - 0.12, top + 0.25]],
    [[cx, top + 0.4], [cx + 0.12, top + 0.25]],
  ];
}

function imitatorTree(r, variant) {
  const cx = r.range(0.42, 0.58);
  const strokes = [];
  // trunk: two slightly curved sides
  const w = r.range(0.025, 0.045);
  const base = r.range(0.85, 0.92);
  const neck = r.range(0.52, 0.6);
  for (const side of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 12; i += 1) {
      const t = i / 12;
      const bend = Math.sin(t * Math.PI) * r.range(0.004, 0.012) * side;
      pts.push([cx + side * w * (1 - 0.3 * t) + bend, base - (base - neck) * t]);
    }
    strokes.push(pts);
  }
  if (variant === 0) {
    // round, bumpy crown drawn as one loop
    const cy = neck - r.range(0.17, 0.22);
    const rx = r.range(0.17, 0.24), ry = r.range(0.15, 0.2);
    const bumps = r.int(5, 8);
    const pts = [];
    const n = 60;
    for (let i = 0; i <= n; i += 1) {
      const a = Math.PI / 2 + (i / n) * 2 * Math.PI * 1.02;
      const k = 1 + 0.12 * Math.sin(a * bumps);
      pts.push([cx + Math.cos(a) * rx * k, cy - Math.sin(a) * ry * k]);
    }
    strokes.push(pts);
  } else {
    // pine-like: zigzag layers, then a few branch lines
    const layers = r.int(3, 4);
    for (let l = 0; l < layers; l += 1) {
      const y0 = neck - l * r.range(0.1, 0.13);
      const half = r.range(0.2, 0.26) * (1 - l * 0.22);
      const peak = y0 - r.range(0.12, 0.16);
      strokes.push([[cx - half, y0], [cx - half * 0.5, (y0 + peak) / 2 + 0.01], [cx, peak], [cx + half * 0.5, (y0 + peak) / 2 + 0.01], [cx + half, y0]]);
    }
  }
  // ground line
  strokes.push([[cx - r.range(0.15, 0.25), base + 0.01], [cx + r.range(0.15, 0.25), base + 0.01]]);
  return strokes;
}

function densify(stroke, stepPx, box) {
  const out = [];
  for (let i = 0; i < stroke.length - 1; i += 1) {
    const [x0, y0] = stroke[i], [x1, y1] = stroke[i + 1];
    const len = Math.hypot((x1 - x0) * box.width, (y1 - y0) * box.height);
    const n = Math.max(1, Math.round(len / stepPx));
    for (let k = 0; k < n; k += 1) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  out.push(stroke[stroke.length - 1]);
  return out;
}

async function drawTree(page, kind, r, variant) {
  await page.getByRole('button', { name: 'Start drawing' }).click();
  const box = await page.getByTestId('drawing-surface').boundingBox();
  const at = ([x, y]) => [box.x + x * box.width, box.y + y * box.height];
  const strokes = kind === 'naive' ? naiveTree(r) : imitatorTree(r, variant);
  for (const stroke of strokes) {
    if (kind === 'naive') {
      const [sx, sy] = at(stroke[0]);
      await page.mouse.move(sx, sy);
      await page.mouse.down();
      for (const p of stroke.slice(1)) {
        const [x, y] = at(p);
        await page.mouse.move(x, y, { steps: 4 });
      }
      await page.mouse.up();
      await sleep(r.range(40, 90));
    } else {
      const pts = densify(stroke, r.range(4, 7), box);
      const [sx, sy] = at(pts[0]);
      await page.mouse.move(sx, sy, { steps: r.int(6, 14) });
      await sleep(r.range(120, 400));
      await page.mouse.down();
      const speed = r.range(0.7, 1.3); // per-stroke speed factor
      for (let i = 1; i < pts.length; i += 1) {
        const t = i / pts.length;
        const [x, y] = at(pts[i]);
        await page.mouse.move(x + r.gauss(0.8), y + r.gauss(0.8));
        // slower at stroke start and end, faster in the middle, with noise
        const ease = 0.6 + 0.8 * Math.sin(Math.PI * t);
        await sleep(Math.max(4, (14 / (ease * speed)) + r.gauss(4)));
      }
      await page.mouse.up();
      await sleep(r.range(250, 900));
    }
  }
  await page.getByRole('button', { name: 'Done' }).click();
}

/* ---------------- tracking ---------------- */
async function dotPosition(page) {
  return page.evaluate(() => {
    const dot = document.querySelector('[data-testid=tracking-dot]');
    if (!dot || dot.hidden || dot.style.visibility !== 'visible') return null;
    const b = dot.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  });
}

async function track(page, kind, r) {
  await page.getByRole('button', { name: 'Start tracking' }).click();
  const surface = await page.getByTestId('tracking-surface').boundingBox();
  let cursor = { x: surface.x + surface.width / 2, y: surface.y + surface.height * 0.9 };
  await page.mouse.move(cursor.x, cursor.y);
  const t0 = Date.now();
  const history = []; // [time, pos]
  let lag = r.range(250, 400);
  let last = null;
  while (Date.now() - t0 < 21500) {
    const pos = await dotPosition(page);
    const now = Date.now();
    if (!pos) {
      if (now - t0 > 1500 && last) break; // dot gone after the run
      await sleep(20);
      continue;
    }
    if (last && Math.hypot(pos.x - last.x, pos.y - last.y) > 40) lag = r.range(250, 400); // jump: new reaction delay
    last = pos;
    history.push([now, pos]);
    if (kind === 'naive') {
      // sparse, jerky: jump to the dot every 0.7 to 1.3 s
      await page.mouse.move(pos.x, pos.y, { steps: 2 });
      await sleep(r.range(700, 1300));
    } else {
      // smooth pursuit of the position seen `lag` ms ago, with small tremor
      let target = history[0][1];
      for (const [t, p] of history) if (t <= now - lag) target = p;
      while (history.length > 2 && history[1][0] <= now - lag - 200) history.shift();
      cursor = {
        x: cursor.x + (target.x - cursor.x) * r.range(0.25, 0.4) + r.gauss(0.7),
        y: cursor.y + (target.y - cursor.y) * r.range(0.25, 0.4) + r.gauss(0.7),
      };
      await page.mouse.move(cursor.x, cursor.y);
      await sleep(r.range(14, 30));
    }
  }
}

/* ---------------- text and loading ---------------- */
async function typeText(page, kind, r) {
  const input = page.locator('#text-answer');
  await input.click();
  if (kind === 'naive') {
    await page.keyboard.type('CROCO8', { delay: 5 });
  } else {
    await sleep(r.range(800, 1800));
    for (const ch of 'CROCO8') {
      if (r.next() < 0.08) { // occasional typo, then correction
        await page.keyboard.type('X', { delay: 0 });
        await sleep(r.range(200, 400));
        await page.keyboard.press('Backspace');
      }
      await page.keyboard.type(ch, { delay: 0 });
      await sleep(r.range(110, 260));
    }
    await sleep(r.range(300, 800));
  }
  await page.getByRole('button', { name: 'Submit' }).click();
}

async function closeLoading(page, kind, r) {
  const close = page.getByRole('button', { name: 'Close' });
  await close.waitFor();
  await sleep(kind === 'naive' ? r.range(100, 250) : r.range(1500, 4000));
  await close.click();
}

/* ---------------- one run ---------------- */
async function retryIfNeeded(page) {
  const retry = page.getByRole('button', { name: 'Retry' });
  if (await retry.isVisible().catch(() => false)) { await retry.click(); return true; }
  return false;
}

async function runOnce(browser, kind, index, seed) {
  const r = rng(seed);
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const page = await context.newPage();
  const name = `BOT_${kind}_${String(index).padStart(2, '0')}`;
  const started = new Date().toISOString();
  try {
    await page.goto(url);
    await page.getByRole('button', { name: 'Start session' }).click();
    const variant = r.int(0, 1);
    for (const step of ['tree1', 'tracking', 'tree2', 'text', 'loading']) {
      for (let tries = 0; tries < 3; tries += 1) {
        if (step === 'tree1') await drawTree(page, kind, r, variant);
        if (step === 'tree2') await drawTree(page, kind, r, 1 - variant); // second tree differs
        if (step === 'tracking') await track(page, kind, r);
        if (step === 'text') await typeText(page, kind, r);
        if (step === 'loading') await closeLoading(page, kind, r);
        await sleep(400);
        if (!(await retryIfNeeded(page))) break;
        console.log(`  ${name}: ${step} attempt invalid, retrying`);
      }
    }
    const exportButton = page.getByRole('button', { name: 'Export session' });
    await exportButton.waitFor({ timeout: 15000 });
    const [download] = await Promise.all([page.waitForEvent('download'), exportButton.click()]);
    const file = path.join(OUT, `${name}.json`);
    await download.saveAs(file);
    const session = JSON.parse(fs.readFileSync(file, 'utf8'));
    fs.writeFileSync(path.join(OUT, `${name}.manifest.json`), JSON.stringify({
      file: `${name}.json`,
      sessionId: session.id,
      label: 'scripted bot (not an AI agent)',
      strategy: kind,
      seed,
      timestamp: started,
      protocolId: session.protocolId,
      status: session.status,
      tools: ['Playwright mouse and keyboard', 'DOM reads: canvas bounding box, dot position'],
      auditedVisualOnly: false,
      limitations: ['Reads the DOM, so it is not a screen-only agent run.', 'Do not use in the reference split.'],
    }, null, 2));
    console.log(`  ${name}: ${session.status}, ${session.events.length} events`);
    return session.status;
  } catch (e) {
    await page.screenshot({ path: path.join(OUT, `${name}.error.png`) }).catch(() => {});
    console.log(`  ${name}: failed: ${e.message.split('\n')[0]}`);
    return 'failed';
  } finally {
    await context.close();
  }
}

const kinds = type === 'both' ? ['naive', 'imitator'] : [type];
if (!kinds.every((k) => k === 'naive' || k === 'imitator')) {
  console.log('Usage: node bot.mjs <naive|imitator|both> [runs] [seed] [url]');
  process.exit(1);
}
let browser;
for (const channel of ['msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, headless: false }); break; } catch {}
}
if (!browser) { console.log('Could not start Edge or Chrome.'); process.exit(1); }
const attempts = { naive: 0, imitator: 0 };
for (const kind of kinds) {
  for (let i = 0; i < RUNS; i += 1) {
    const index = nextIndex(kind);
    const seed = SEED * 1000 + index * 17 + (kind === 'naive' ? 1 : 2);
    console.log(`Run ${kind} ${index} (seed ${seed})`);
    // Watchdog: a run that hangs (for example a frozen page) is abandoned after 4 minutes.
    let timer;
    const status = await Promise.race([
      runOnce(browser, kind, index, seed),
      new Promise((resolve) => { timer = setTimeout(() => resolve('timeout'), 240000); }),
    ]);
    clearTimeout(timer);
    if (status === 'timeout') console.log(`  BOT_${kind}_${String(index).padStart(2, '0')}: abandoned after 4 minutes`);
    if (status !== 'complete' && attempts[kind] < RUNS * 2) { attempts[kind] += 1; i -= 1; } // try again, bounded
  }
}
await browser.close();
