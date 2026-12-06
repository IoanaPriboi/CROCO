// CROCO Reflex non-human sessions: AI agent (naive/informed) and scripted bots,
// then summary.csv in Documents\CROCO-date\nonhuman\reflex and a spoken announcement.
// Needs GEMINI_API_KEY. Reflex preview must be served on http://localhost:5199.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const OUT = path.join(process.env.USERPROFILE, 'Documents', 'CROCO-date', 'nonhuman', 'reflex');
const ABORTED = path.join(OUT, 'aborted');
const NODE = process.execPath;
const MODELS = (process.env.AGENT_MODELS || 'gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3-flash-preview').split(',');
const TARGET = Number(process.env.AGENT_TARGET || 3);
const BOT_TARGET = 3;
fs.mkdirSync(ABORTED, { recursive: true });
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const count = (prefix) => fs.readdirSync(OUT).filter((f) => f.startsWith(prefix) && /_\d\d\.json$/.test(f)).length;
const stamp = () => new Date().toISOString().slice(11, 19);

let mi = 0;
const failures = {};
outer: while ((count('REFLEX_AGENT_naive_') < TARGET || count('REFLEX_AGENT_informed_') < TARGET) && mi < MODELS.length) {
  const order = count('REFLEX_AGENT_informed_') < count('REFLEX_AGENT_naive_') ? ['informed', 'naive'] : ['naive', 'informed'];
  const variant = order.find((v) => count(`REFLEX_AGENT_${v}_`) < TARGET);
  const run = count(`REFLEX_AGENT_${variant}_`) + 1;
  const name = `REFLEX_AGENT_${variant}_${String(run).padStart(2, '0')}`;
  console.log(`[${stamp()}] ${name} with ${MODELS[mi]}`);
  spawnSync(NODE, [path.join(HERE, 'agent.mjs'), variant, String(run)], {
    stdio: 'inherit',
    env: { ...process.env, AGENT_APP: 'reflex', GEMINI_MODEL: MODELS[mi], CROCO_AGENT_OUT: OUT, AGENT_MAX_TURNS: '60', AGENT_MAX_MINUTES: '15' },
  });
  const manifest = readJson(path.join(OUT, `${name}.manifest.json`));
  if (fs.existsSync(path.join(OUT, `${name}.json`))) { console.log(`  ${name}: exported`); continue; }
  const reason = manifest?.stopReason || 'no manifest';
  console.log(`  ${name}: not exported (${reason})`);
  const tag = Date.now();
  for (const f of fs.readdirSync(OUT)) if (f.startsWith(name + '.')) fs.renameSync(path.join(OUT, f), path.join(ABORTED, `${tag}_${f}`));
  if (/daily/.test(reason)) { mi += 1; continue; }
  failures[name] = (failures[name] || 0) + 1;
  if (failures[name] >= 2) { console.log(`  ${name}: 2 failed attempts, stopping agent runs`); break outer; }
}

for (const kind of ['naive', 'imitator']) {
  const missing = BOT_TARGET - count(`REFLEX_BOT_${kind}_`);
  if (missing > 0) spawnSync(NODE, [path.join(HERE, 'reflex-bot.mjs'), kind, String(missing)], { stdio: 'inherit' });
}

const csv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const rows = [['file', 'kind', 'strategy', 'status', 'signal', 'hit', 'miss', 'late', 'anticipation', 'medianReactionMs', 'model', 'notes']];
for (const f of fs.readdirSync(OUT).filter((x) => /^REFLEX_(AGENT|BOT)_.*_\d\d\.json$/.test(x)).sort()) {
  const s = readJson(path.join(OUT, f)) || {};
  const m = readJson(path.join(OUT, f.replace(/\.json$/, '.manifest.json'))) || {};
  const trials = s.trials || [];
  const n = (o) => trials.filter((t) => t.outcome === o).length;
  const rts = trials.filter((t) => t.outcome === 'hit' && t.reactionMs != null).map((t) => t.reactionMs).sort((a, b) => a - b);
  const median = rts.length ? Math.round(rts[Math.floor((rts.length - 1) / 2)]) : '';
  const isAgent = f.startsWith('REFLEX_AGENT_');
  const notes = isAgent
    ? [`AI agent, screen-only, ${m.turns ?? '?'} model turns`, m.operatorReminder ? 'one export reminder' : '', 'not for the reference split'].filter(Boolean).join('; ')
    : 'scripted bot, reads the DOM, not an AI agent; not for the reference split';
  rows.push([f, isAgent ? 'ai-agent' : 'scripted-bot', m.strategy, s.status, s.settings?.signal, n('hit'), n('miss'), n('late'), n('anticipation'), median, m.model ?? '', notes]);
}
fs.writeFileSync(path.join(OUT, 'summary.csv'), rows.map((r) => r.map(csv).join(',')).join('\r\n') + '\r\n');
console.log(`[${stamp()}] wrote ${rows.length - 1} Reflex sessions to ${OUT}`);

spawnSync('powershell', ['-NoProfile', '-Command',
  "Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).Speak('Anaaaaa, Reflex e gata, șefa mea!')"], { stdio: 'inherit' });
