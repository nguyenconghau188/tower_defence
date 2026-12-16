// Quick pre-check only (not a gate measurement): 3s warmup + 10s measure at 1x; prints draw calls/FPS.
import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const errors = []; page.on('pageerror', e => errors.push(String(e)));
await page.goto('http://127.0.0.1:3000/src/bench/index.html');
await page.waitForFunction(() => window.cp09?.ready, { timeout: 120000 });
const raw = await page.evaluate(() => window.cp09.run(1, 3000, 10000));
const v = raw.samples.map(s => s[1]).sort((a, b) => a - b), q = p => v[Math.ceil(v.length * p) - 1];
const c = raw.census.at(-1);
console.log(JSON.stringify({ frames: v.length, meanFPS: 1000 * v.length / v.reduce((a, b) => a + b, 0), p95: q(.95), p99: q(.99), census: c, errors }));
await browser.close();
