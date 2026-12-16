// Diagnostic only: after pausing at a deployment sample, screenshot the canvas repeatedly and locate differing pixels.
import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const diff = (a, b) => page.evaluate(async ([a, b]) => {
  const load = async s => { const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()); const c = new OffscreenCanvas(img.width, img.height); const g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, img.width, img.height); };
  const A = await load(a), B = await load(b); const cells = {}; let n = 0, maxd = 0;
  for (let i = 0; i < A.data.length; i += 4) {
    const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i+1] - B.data[i+1]), Math.abs(A.data[i+2] - B.data[i+2]));
    if (d) { n++; maxd = Math.max(maxd, d); const p = i / 4, k = Math.floor((p % A.width) / 480) + ',' + Math.floor(Math.floor(p / A.width) / 270); cells[k] = (cells[k] || 0) + 1; }
  }
  return { n, maxd, cells };
}, [a, b]);
const wait = ms => page.evaluate(ms => new Promise(r => { const s = performance.now(); const f = () => performance.now() - s > ms ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), ms);
await page.goto('http://127.0.0.1:3000/src/bench/index.html?game');
await page.waitForFunction(() => window.cp09?.game?.getState().creatureAssetStatus === 'ready');
const p = await page.evaluate(() => window.cp09.point(4.5, 1.5)); await page.mouse.click(p.x, p.y);
await page.waitForFunction(() => window.cp09.game.getState().snapshot.towers.length === 1);
await page.waitForFunction(() => { const g = window.cp09.game, s = g.getState(); if (s.snapshot.towers[0]?.deployProgress > .1 && s.snapshot.towers[0]?.deployProgress < .9) { g.setPaused(true); return true; } return false; });
const shots = []; const hud = [];
await page.evaluate(() => { document.querySelector('#hud-root').style.visibility = 'hidden'; });
const hid = (await page.locator('canvas').screenshot()).toString('base64'); await wait(50); const hid2 = (await page.locator('canvas').screenshot()).toString('base64'); console.log('HUD hidden immediately after pause: equal', hid === hid2, hid === hid2 ? '' : JSON.stringify(await diff(hid, hid2)));
await page.evaluate(() => { document.querySelector('#hud-root').style.visibility = ''; });
for (const ms of [0, 0, 100, 400]) { if (ms) await wait(ms); shots.push((await page.locator('canvas').screenshot()).toString('base64')); }
console.log('adjacent equal', shots.map((s, i) => i ? s === shots[i - 1] : null));
console.log('0 vs 1', JSON.stringify(await diff(shots[0], shots[1])));
console.log('0 vs 3', JSON.stringify(await diff(shots[0], shots[3])));
console.log('state', JSON.stringify(await page.evaluate(() => { const s = window.cp09.game.getState(); return { paused: s.paused, tick: s.snapshot.tick, p: s.snapshot.towers[0].deployProgress, hover: s.hoverCell, preview: !!s.preview }; })));
await browser.close();
