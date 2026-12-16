import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const out = 'plan/evidence/cp16';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const log = { browser: browser.version(), url: 'http://127.0.0.1:3000/?cp16', checks: {}, restarts: [], errors: [] };
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => log.errors.push(String(e)));
  await page.goto(log.url);
  await page.waitForFunction(() => window.cp16?.game.getState().creatureAssetStatus === 'ready');
  log.hud = await page.locator('#hud-root').innerText();
  assert.match(log.hud, /Mở khóa ở đợt/); assert.match(log.hud, /30/);
  log.checks.initial = await page.evaluate(() => window.cp16.game.getState());
  await page.screenshot({ path: `${out}/hud.png` });
  await page.evaluate(() => { const g = window.cp16.game; g.selectTower('gatling'); g.buildAt({ x: 3, z: 4 }); });
  await page.waitForFunction(() => window.cp16.game.getState().snapshot.towers.length === 1);
  await page.evaluate(() => window.cp16.game.startWave());
  await page.waitForFunction(() => window.cp16.game.getState().snapshot.phase === 'combat');
  await page.evaluate(() => { const g = window.cp16.game; g.upgradeTower(g.getState().snapshot.towers[0].id); });
  await page.waitForFunction(() => window.cp16.game.getState().snapshot.towers[0]?.level === 2);
  await page.evaluate(() => { const g = window.cp16.game; g.sellTower(g.getState().snapshot.towers[0].id); });
  await page.waitForFunction(() => window.cp16.events.some(e => e.type === 'TowerSold'));
  await page.evaluate(() => { const g = window.cp16.game; g.selectTower('gatling'); g.buildAt({ x: 5, z: 6 }); g.setSpeed(2); });
  await page.waitForFunction(() => window.cp16.game.getState().snapshot.towers.length === 1);
  await page.evaluate(() => window.cp16.game.setPaused(true));
  const before = await page.evaluate(() => window.cp16.game.getState().snapshot);
  log.checks.blocked = await page.evaluate(() => { const g = window.cp16.game; return [g.startWave(), g.buildAt({ x: 8, z: 4 }), g.upgradeTower(g.getState().snapshot.towers[0].id), g.sellTower(g.getState().snapshot.towers[0].id)]; });
  assert.deepEqual(log.checks.blocked, [null, null, null, null]);
  await page.locator('#hud-root').evaluate(e => e.style.visibility = 'hidden');
  const first = await page.locator('canvas').screenshot();
  await page.waitForTimeout(500);
  const second = await page.locator('canvas').screenshot();
  assert(first.equals(second));
  assert.deepEqual(await page.evaluate(() => window.cp16.game.getState().snapshot), before);
  log.checks.pauseFrozen = true;
  await page.locator('#hud-root').evaluate(e => e.style.visibility = '');
  log.events = await page.evaluate(() => window.cp16.events);
  await page.screenshot({ path: `${out}/combat.png` });
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => window.cp16.restart());
    await page.waitForFunction(() => window.cp16.game.getState().creatureAssetStatus === 'ready');
    await page.evaluate(() => { const g = window.cp16.game; g.startWave(); g.setSpeed(2); });
    await page.waitForFunction(() => window.cp16.game.getState().snapshot.enemies.length >= 2);
    await page.evaluate(() => window.cp16.game.setPaused(true));
    // Matched baseline after disposing an actually populated combat scene.
    await page.evaluate(() => window.cp16.restart());
    await page.waitForFunction(() => window.cp16.game.getState().creatureAssetStatus === 'ready');
    await page.evaluate(() => window.cp16.game.setPaused(true));
    log.restarts.push(await page.evaluate(() => window.cp16.counts()));
  }
  for (const c of log.restarts) assert.deepEqual(c, log.restarts[0]);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.mouse.move(600, 400); await page.mouse.wheel(0, -300);
  await page.waitForTimeout(200);
  log.checks.resize = await page.locator('canvas').evaluate(c => [c.width, c.height]);
  assert.deepEqual(log.checks.resize, [1280, 720]);
  await page.screenshot({ path: `${out}/resize-zoom.png` });
  assert.equal(log.errors.length, 0); log.status = 'PASS';
} catch (e) { log.status = 'FAIL'; log.errors.push(String(e)); process.exitCode = 1; }
finally { await writeFile(`${out}/gameplay.json`, JSON.stringify(log, null, 2)); await browser.close(); console.log(JSON.stringify(log)); }
