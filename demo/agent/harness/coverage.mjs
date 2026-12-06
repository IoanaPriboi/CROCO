// Approximate tracking coverage check (mirrors api/app/features.py tracking_error, mouse only).
// Usage: node coverage.mjs file1.json [file2.json ...]
import fs from 'node:fs';
for (const f of process.argv.slice(2)) {
  const s = JSON.parse(fs.readFileSync(f, 'utf8'));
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
  console.log(`${f.split(/[\\/]/).pop()}: ${s.protocolId} ${s.status} coverage ${(hits / ticks).toFixed(2)} (needs 0.50)`);
}
