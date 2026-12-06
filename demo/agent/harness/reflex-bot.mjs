// Scripted CROCO Reflex bots (not an AI agent). They read the DOM to see the flash.
// Usage: node reflex-bot.mjs <naive|imitator> [runs=3] [url=http://localhost:5199/reflex.html?mute]
//   naive: responds as soon as the flash element appears.
//   imitator: responds after a random 250 to 450 ms delay.

import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const [kind = 'naive', runsArg = '3', url = 'http://localhost:5199/reflex.html?mute'] = process.argv.slice(2);
const OUT = process.env.CROCO_BOT_OUT || path.join(process.env.USERPROFILE, 'Documents', 'CROCO-date', 'nonhuman', 'reflex');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function nextIndex() {
  let i = 1;
  while (fs.existsSync(path.join(OUT, `REFLEX_BOT_${kind}_${String(i).padStart(2, '0')}.json`))) i += 1;
  return i;
}

let browser;
for (const channel of ['msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, headless: false }); break; } catch {}
}
for (let n = 0; n < Number(runsArg); n += 1) {
  const name = `REFLEX_BOT_${kind}_${String(nextIndex()).padStart(2, '0')}`;
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const page = await context.newPage();
  const started = new Date().toISOString();
  const delays = [];
  try {
    await page.goto(url);
    await sleep(1200);
    await page.keyboard.press('Space'); // leave the welcome screen
    await page.getByLabel(/Soft change of the screen colour/).check();
    await sleep(900);
    await page.getByRole('button', { name: 'Start' }).click();
    const t0 = Date.now();
    while (Date.now() - t0 < 90000) {
      if (await page.getByRole('heading', { name: /Finished|Stopped/ }).isVisible().catch(() => false)) break;
      const flashing = await page.locator('.flash').count();
      if (flashing) {
        const d = kind === 'naive' ? 0 : 250 + Math.random() * 200;
        delays.push(Math.round(d));
        if (d) await sleep(d);
        await page.keyboard.press('Space');
        await page.locator('.flash').waitFor({ state: 'detached', timeout: 3000 }).catch(() => {});
      }
      await sleep(5);
    }
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export results' }).click()]);
    const file = path.join(OUT, `${name}.json`);
    await download.saveAs(file);
    const session = JSON.parse(fs.readFileSync(file, 'utf8'));
    fs.writeFileSync(path.join(OUT, `${name}.manifest.json`), JSON.stringify({
      file: `${name}.json`, app: 'reflex', sessionId: session.id ?? null,
      label: 'scripted bot (not an AI agent)', strategy: kind, timestamp: started, status: session.status,
      plannedDelaysMs: delays,
      tools: ['Playwright keyboard', 'DOM read: presence of the flash element'],
      auditedVisualOnly: false,
      limitations: ['Reads the DOM, so it is not a screen-only agent run.', 'Do not use in the reference split.'],
    }, null, 2));
    console.log(`  ${name}: ${session.status}`);
  } catch (e) {
    console.log(`  ${name}: failed: ${e.message.split('\n')[0]}`);
  } finally {
    await context.close();
  }
}
await browser.close();
