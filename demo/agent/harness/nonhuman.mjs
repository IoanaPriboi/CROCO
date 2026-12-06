// Collects all non-human CROCO sessions overnight, then writes one folder for C.
//
// 1. AI agent runs (agent.mjs), alternating naive/informed, until 4 + 4 sessions
//    are exported complete. When a model hits its free daily limit, the next
//    free model is used for the remaining runs (each manifest names its model).
// 2. Scripted bots (bot.mjs) topped up to 5 naive + 5 imitator.
// 3. Everything copied to Documents\CROCO-date\nonhuman with summary.csv.
// 4. A spoken announcement.
//
// Needs GEMINI_API_KEY in the environment.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const DATA = path.join(process.env.USERPROFILE, 'Documents', 'CROCO-date');
const AGENTS = path.join(DATA, 'agents');
const BOTS = path.join(DATA, 'bots');
const FINAL = path.join(DATA, 'nonhuman');
const ABORTED = path.join(AGENTS, 'aborted');
const NODE = process.execPath;
const MODELS = (process.env.AGENT_MODELS || 'gemini-3.8-flash,gemini-3-flash-preview,gemini-3.6-flash,gemini-3.5-flash-lite').split(',');
const TARGET = Number(process.env.AGENT_TARGET || 4);
const BOT_TARGET = 5;

fs.mkdirSync(ABORTED, { recursive: true });
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const stamp = () => new Date().toISOString().slice(11, 19);

function moveAside(name) {
  const tag = Date.now();
  for (const f of fs.readdirSync(AGENTS)) {
    if (f.startsWith(name + '.')) fs.renameSync(path.join(AGENTS, f), path.join(ABORTED, `${tag}_${f}`));
  }
}

function completeCount(dir, prefix) {
  if (!fs.existsSync(dir)) return 0;
  return fs.readdirSync(dir).filter((f) => f.startsWith(prefix) && /_\d\d\.json$/.test(f))
    .filter((f) => readJson(path.join(dir, f))?.status === 'complete').length;
}

/* ---------------- 1. agent runs ---------------- */
let mi = 0;
const done = { naive: completeCount(AGENTS, 'AGENT_naive_'), informed: completeCount(AGENTS, 'AGENT_informed_') };
const failures = {};
agents: while ((done.naive < TARGET || done.informed < TARGET) && mi < MODELS.length) {
  // The variant with fewer complete sessions goes first, so we reach 2 + 2 before 4 + 4.
  for (const variant of done.informed < done.naive ? ['informed', 'naive'] : ['naive', 'informed']) {
    if (done[variant] >= TARGET) continue;
    const run = done[variant] + 1;
    const name = `AGENT_${variant}_${String(run).padStart(2, '0')}`;
    console.log(`[${stamp()}] ${name} with ${MODELS[mi]}`);
    spawnSync(NODE, [path.join(HERE, 'agent.mjs'), variant, String(run)], {
      stdio: 'inherit', env: { ...process.env, GEMINI_MODEL: MODELS[mi], CROCO_AGENT_OUT: AGENTS },
    });
    const manifest = readJson(path.join(AGENTS, `${name}.manifest.json`));
    const session = readJson(path.join(AGENTS, `${name}.json`));
    if (session?.status === 'complete') { done[variant] += 1; console.log(`  ${name}: complete`); continue; }
    const reason = manifest?.stopReason || 'no manifest';
    console.log(`  ${name}: not complete (${reason}, status ${session?.status ?? 'none'})`);
    moveAside(name);
    if (/daily/.test(reason)) { mi += 1; console.log(`  switching model to ${MODELS[mi] ?? '(none left)'}`); continue agents; }
    failures[name] = (failures[name] || 0) + 1;
    if (failures[name] >= 3) { console.log(`  ${name}: 3 failed attempts, stopping agent runs`); break agents; }
  }
}
console.log(`[${stamp()}] agents done: naive ${done.naive}, informed ${done.informed}`);

/* ---------------- 2. bots ---------------- */
const missing = Math.max(BOT_TARGET - completeCount(BOTS, 'BOT_naive_'), BOT_TARGET - completeCount(BOTS, 'BOT_imitator_'));
if (missing > 0) {
  console.log(`[${stamp()}] bots: ${missing} more of each`);
  spawnSync(NODE, [path.join(HERE, 'bot.mjs'), 'both', String(missing), String(Date.now() % 900 + 10)], {
    stdio: 'inherit', env: { ...process.env, CROCO_BOT_OUT: BOTS },
  });
}

/* ---------------- 3. final folder and summary ---------------- */
fs.mkdirSync(FINAL, { recursive: true });
const rows = [['file', 'kind', 'strategy', 'status', 'events', 'durationSeconds', 'model', 'protocolId', 'notes']];
const csv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
for (const [dir, prefix] of [[AGENTS, 'AGENT_'], [BOTS, 'BOT_']]) {
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).filter((x) => x.startsWith(prefix) && /_\d\d\.json$/.test(x)).sort()) {
    const base = f.replace(/\.json$/, '');
    const session = readJson(path.join(dir, f));
    const manifest = readJson(path.join(dir, `${base}.manifest.json`)) || {};
    for (const extra of [f, `${base}.manifest.json`, `${base}.log.jsonl`]) {
      if (fs.existsSync(path.join(dir, extra))) fs.copyFileSync(path.join(dir, extra), path.join(FINAL, extra));
    }
    const isAgent = prefix === 'AGENT_';
    const events = session?.events ?? [];
    const dur = events.length ? Math.round((events[events.length - 1].tMs - events[0].tMs) / 1000) : '';
    const notes = isAgent
      ? [`AI agent, screen-only, ${manifest.turns ?? '?'} model turns`, manifest.rateLimit?.hits ? `API waits ${manifest.rateLimit.hits}x (${manifest.rateLimit.waitSeconds} s)` : '', 'not for the reference split'].filter(Boolean).join('; ')
      : 'scripted bot, reads the DOM, not an AI agent; not for the reference split';
    rows.push([f, isAgent ? 'ai-agent' : 'scripted-bot', manifest.strategy, session?.status, events.length, dur, manifest.model ?? '', session?.protocolId, notes]);
  }
}
fs.writeFileSync(path.join(FINAL, 'summary.csv'), rows.map((r) => r.map(csv).join(',')).join('\r\n') + '\r\n');
console.log(`[${stamp()}] wrote ${rows.length - 1} sessions to ${FINAL}`);

/* ---------------- 4. announce ---------------- */
spawnSync('powershell', ['-NoProfile', '-Command',
  "Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).Speak('Anaaaaa, sunt gata, șefa mea!')"], { stdio: 'inherit' });
