// full-v3 agent batch on the deployed app, one model for every run.
// Runs until TARGET naive and TARGET informed sessions are exported complete, then checks
// tracking coverage, writes summary.csv and announces it.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const OUT = path.join(process.env.USERPROFILE, 'Documents', 'CROCO-date', 'agents-v3');
const ABORTED = path.join(OUT, 'aborted');
const URL_ = process.env.CROCO_URL || 'https://croco-aingels.netlify.app/';
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const TARGET = Number(process.env.AGENT_TARGET || 6);
fs.mkdirSync(ABORTED, { recursive: true });
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const done = (v) => fs.readdirSync(OUT).filter((f) => new RegExp(`^AGENT_${v}_\\d\\d\\.json$`).test(f) && readJson(path.join(OUT, f))?.status === 'complete').length;
const stamp = () => new Date().toISOString().slice(11, 19);

let fails = 0;
while ((done('naive') < TARGET || done('informed') < TARGET) && fails < 6) {
  const variant = done('informed') < done('naive') ? 'informed' : (done('naive') < TARGET ? 'naive' : 'informed');
  const run = done(variant) + 1;
  const name = `AGENT_${variant}_${String(run).padStart(2, '0')}`;
  console.log(`[${stamp()}] ${name}`);
  spawnSync(process.execPath, [path.join(HERE, 'agent.mjs'), variant, String(run), URL_], {
    stdio: 'inherit', env: { ...process.env, GEMINI_MODEL: MODEL, CROCO_AGENT_OUT: OUT, AGENT_APP: '' },
  });
  if (readJson(path.join(OUT, `${name}.json`))?.status === 'complete') { console.log(`  ${name}: complete`); continue; }
  const reason = readJson(path.join(OUT, `${name}.manifest.json`))?.stopReason || 'no manifest';
  console.log(`  ${name}: not complete (${reason})`);
  const tag = Date.now();
  for (const f of fs.readdirSync(OUT)) if (f.startsWith(name + '.')) fs.renameSync(path.join(OUT, f), path.join(ABORTED, `${tag}_${f}`));
  fails += 1;
  if (/daily/.test(reason)) { console.log('  daily limit reached, stopping'); break; }
}

// Coverage, same rule as api/app/features.py (mouse pointer known on at least half of the 50 ms ticks).
function coverage(s) {
  const tr = s.events.filter((e) => e.trialId === 'tracking');
  const last = Math.max(...tr.map((e) => e.attempt || 1));
  const ev = tr.filter((e) => (e.attempt || 1) === last);
  const start = ev.find((e) => e.kind === 'trialStart')?.tMs;
  const end = ev.find((e) => e.kind === 'trialEnd')?.tMs;
  let target = null, pointer = null, ticks = 0, hits = 0, i = 0;
  for (let t = start; t < end; t += 50) {
    ticks++;
    while (i < ev.length && ev[i].tMs <= t) {
      const e = ev[i++];
      if (e.kind === 'targetSample') target = e.tMs;
      else if (e.kind === 'pointerCancel') pointer = null;
      else if (['pointerDown', 'pointerMove', 'pointerUp'].includes(e.kind)) pointer = 1;
    }
    if (target !== null && pointer !== null && t - target <= 100) hits++;
  }
  return ticks ? hits / ticks : 0;
}
const csv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const rows = [['file', 'kind', 'strategy', 'status', 'protocolId', 'surface', 'events', 'trackingCoverage', 'model', 'turns', 'notes']];
for (const f of fs.readdirSync(OUT).filter((x) => /^AGENT_.*_\d\d\.json$/.test(x)).sort()) {
  const s = readJson(path.join(OUT, f));
  const m = readJson(path.join(OUT, f.replace(/\.json$/, '.manifest.json'))) || {};
  const ts = s.events.find((e) => e.kind === 'trialStart');
  const cov = coverage(s);
  rows.push([f, 'ai-agent', m.strategy, s.status, s.protocolId, `${ts?.data?.width}x${ts?.data?.height}`, s.events.length, cov.toFixed(2), m.model, m.turns,
    [cov < 0.5 ? 'tracking coverage under 0.5, expect insufficient-tracking-coverage' : '', m.operatorReminder ? 'one export reminder' : '', 'not for the reference split'].filter(Boolean).join('; ')]);
}
fs.writeFileSync(path.join(OUT, 'summary.csv'), rows.map((r) => r.map(csv).join(',')).join('\r\n') + '\r\n');
console.log(`[${stamp()}] wrote summary for ${rows.length - 1} sessions`);
spawnSync('powershell', ['-NoProfile', '-Command',
  "Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).Speak('Anaaaaa, agentii pe full v3 sunt gata, sefa mea!')"], { stdio: 'inherit' });
