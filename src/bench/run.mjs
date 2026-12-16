// Start Vite first. node src/bench/run.mjs [base URL] [--out=dir | CP09_OUT]. Default output is plan/evidence/cp09-opt;
// the original failed baseline in plan/evidence/cp09 is preserved and must be requested explicitly. No synthetic timing.
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
const args = process.argv.slice(2);
const outArg = args.find(a => a.startsWith('--out='));
const base = args.find(a => !a.startsWith('--')) ?? 'http://127.0.0.1:3000';
const m2 = args.includes('--m2');
const out = outArg ? outArg.slice(6) : process.env.CP09_OUT ?? (m2 ? 'plan/evidence/cp16' : 'plan/evidence/cp09-opt');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(`${base}/src/bench/index.html${m2 ? '?m2' : ''}`);
  await page.waitForFunction(() => window.cp09?.ready, { timeout: 120000 });
  const environment = await page.evaluate(() => window.cp09.environment());
  let video;
  try { video = execFileSync('powershell', ['-NoProfile', '-Command', 'Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM,DriverVersion | ConvertTo-Json'], { encoding: 'utf8' }); } catch (e) { video = String(e); }
  await writeFile(`${out}/environment.json`, JSON.stringify({ recordedAt: new Date().toISOString(), browser: browser.version(), headless: true, environment, os: { platform: os.platform(), release: os.release(), version: os.version(), arch: os.arch() }, cpu: os.cpus(), totalRAMBytes: os.totalmem(), video, launchArgs: ['--enable-unsafe-swiftshader'], thresholds: { meanFPS: 58, p95Ms: 20, p99Ms: 33.3, repeatedGameSpikesOverMs: 100 }, columns: ['elapsedMs', 'frameIntervalMs', 'simSteps', 'simMsIncludingSnapshot', 'presentationAndRenderMs'] }, null, 2));
  const summaries = [];
  for (const speed of [1, 2]) for (let trial = 1; trial <= 3; trial++) {
    console.log(`START ${speed}x trial ${trial}: warmup 15s + measure 60s`);
    const raw = await page.evaluate(speed => window.cp09.run(speed, 15000, 60000), speed);
    await writeFile(`${out}/${speed}x-${trial}.json`, JSON.stringify(raw));
    const values = raw.samples.map(s => s[1]).sort((a,b) => a-b);
    const percentile = p => values[Math.ceil(values.length * p) - 1];
    const summary = { speed, trial, frames: values.length, elapsedMs: raw.elapsedMs, meanFPS: 1000 * values.length / values.reduce((a,b) => a+b,0), p50Ms: percentile(.5), p95Ms: percentile(.95), p99Ms: percentile(.99), spikesOver100ms: values.filter(v => v > 100).length, simSteps: raw.samples.reduce((n,s) => n+s[2],0), simMs: raw.samples.reduce((n,s) => n+s[3],0), census: raw.census };
    summaries.push(summary);
    await writeFile(`${out}/summary.json`, JSON.stringify({ summaries, errors }, null, 2));
    console.log(JSON.stringify({ ...summary, census: undefined }));
    await page.screenshot({ path: `${out}/${speed}x-${trial}.png` });
  }
  if (errors.length) throw new Error(errors.join('\n'));
} finally { await browser.close(); }
