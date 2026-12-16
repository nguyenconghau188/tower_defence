// Explicit replacement for an interrupted trial; fresh scene, never splice samples.
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:3000/src/bench/index.html');
  await page.waitForFunction(() => window.cp09?.ready);
  const raw = await page.evaluate(() => window.cp09.run(2, 15000, 60000));
  const out = process.argv.find(a => a.startsWith('--out='))?.slice(6) ?? process.env.CP09_OUT ?? 'plan/evidence/cp09-opt';
  await writeFile(`${out}/2x-3.json`, JSON.stringify(raw));
  await page.screenshot({ path: `${out}/2x-3.png` });
  await writeFile(`${out}/replacement.json`, JSON.stringify({ reason: 'Original sixth trial interrupted by execution context navigation; replacement starts fresh browser and scene, same config, 15s warmup and 60s measurement.', environment: await page.evaluate(() => window.cp09.environment()), browser: browser.version(), elapsedMs: raw.elapsedMs, frames: raw.samples.length }, null, 2));
  console.log('Replacement complete', raw.samples.length, raw.elapsedMs);
} finally { await browser.close(); }
