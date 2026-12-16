import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const out = process.argv.find(a => a.startsWith('--out='))?.slice(6) ?? process.env.CP09_OUT ?? 'plan/evidence/cp09-opt';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const result = { browser: browser.version(), headless: true, checks: {}, errors: [], commands: [], restarts: [] };
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => result.errors.push(String(e)));
  await page.goto('http://127.0.0.1:3000/src/bench/index.html?game');
  await page.waitForFunction(() => window.cp09?.game?.getState().creatureAssetStatus === 'ready');
  const clickCell = async (x,z) => { const p = await page.evaluate(([x,z]) => window.cp09.point(x,z), [x,z]); await page.mouse.click(p.x,p.y); result.commands.push({ action: 'canvasClickWorld', x,z }); };
  await clickCell(4.5,1.5);
  await page.waitForFunction(() => window.cp09.game.getState().snapshot.towers.length === 1);
  result.checks.picking = await page.evaluate(() => window.cp09.game.getState());
  // Qualifying deployment sample and pause are atomic: the RAF cannot advance between them.
  await page.waitForFunction(() => { const g = window.cp09.game, s = g.getState(); if (s.snapshot.towers[0]?.deployProgress > .1 && s.snapshot.towers[0]?.deployProgress < .9) { g.setPaused(true); return true; } return false; });
  await page.screenshot({ path: `${out}/deployment.png` });
  const before = await page.locator('canvas').screenshot();
  await page.evaluate(() => new Promise(resolve => { const start = performance.now(); const f = () => performance.now()-start > 400 ? resolve() : requestAnimationFrame(f); requestAnimationFrame(f); }));
  const after = await page.locator('canvas').screenshot();
  // Raw page region includes the HUD overlay, whose DOM can still settle right after pause; recorded, not hidden.
  result.checks.pausePixelIdenticalWithHud = before.equals(after);
  // World-only comparison: HUD overlay hidden for both captures, 3D canvas content must be frozen.
  await page.evaluate(() => { document.querySelector('#hud-root').style.visibility = 'hidden'; });
  const worldBefore = await page.locator('canvas').screenshot();
  await page.evaluate(() => new Promise(resolve => { const start = performance.now(); const f = () => performance.now()-start > 400 ? resolve() : requestAnimationFrame(f); requestAnimationFrame(f); }));
  const worldAfter = await page.locator('canvas').screenshot();
  await page.evaluate(() => { document.querySelector('#hud-root').style.visibility = ''; });
  result.checks.pausePixelIdentical = worldBefore.equals(worldAfter);
  if (!result.checks.pausePixelIdentical) throw new Error('paused world canvas changed with HUD hidden');
  const towersBefore = await page.evaluate(() => window.cp09.game.getState().snapshot.towers.length);
  await page.getByRole('button', { name: 'Bắt đầu đợt', exact: true }).click({ force: true });
  result.checks.pausedInputBlocked = await page.evaluate(n => window.cp09.game.getState().snapshot.towers.length === n && window.cp09.game.getState().snapshot.phase === 'preparing', towersBefore);
  await page.evaluate(() => { window.cp09.game.setPaused(false); window.cp09.game.setSpeed(2); });
  await page.getByRole('button', { name: 'Bắt đầu đợt', exact: true }).click();
  await page.waitForFunction(() => window.cp09.events.some(e => e.type === 'Impact' && e.hitEnemyIds.length > 1), { timeout: 30000 });
  await page.screenshot({ path: `${out}/combat.png` });
  await page.waitForFunction(() => window.cp09.game.getState().snapshot.phase === 'intermission', { timeout: 30000 });
  await page.getByRole('button', { name: 'Bắt đầu đợt', exact: true }).click();
  await page.waitForFunction(() => window.cp09.game.getState().snapshot.phase === 'won', { timeout: 30000 });
  result.checks.win = await page.evaluate(() => ({ state: window.cp09.game.getState(), events: window.cp09.events }));
  await page.screenshot({ path: `${out}/win.png` });
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => window.cp09.restart());
    await page.waitForFunction(() => window.cp09.game.getState().creatureAssetStatus === 'ready');
    await clickCell(4.5,1.5);
    await page.waitForFunction(() => window.cp09.game.getState().snapshot.towers[0]?.state === 'ready');
    await page.evaluate(() => window.cp09.game.setPaused(true));
    result.restarts.push(await page.evaluate(() => window.cp09.counts()));
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.mouse.move(600,400); await page.mouse.wheel(0,-300);
  result.checks.resizeZoom = await page.evaluate(() => ({ canvas: [document.querySelector('canvas').width, document.querySelector('canvas').height] }));
  await page.screenshot({ path: `${out}/resize-zoom.png` });
  // No defense, unchanged prototype: demonstrate whether loss is reachable rather than inject HP.
  await page.evaluate(() => { window.cp09.restart(); window.cp09.game.setSpeed(2); window.cp09.game.startWave(); });
  await page.waitForFunction(() => window.cp09.game.getState().snapshot.phase === 'intermission', { timeout: 30000 });
  await page.evaluate(() => window.cp09.game.startWave());
  await page.waitForFunction(() => ['won','lost'].includes(window.cp09.game.getState().snapshot.phase), { timeout: 30000 });
  result.checks.noDefense = await page.evaluate(() => window.cp09.game.getState());
  await page.screenshot({ path: `${out}/no-defense.png` });
  // Explicit gate assertions: defended run won earlier; the undefended natural run must end lost, with no injected state.
  result.checks.defendedWinPhase = result.checks.win.state.snapshot.phase;
  result.checks.naturalLossPhase = result.checks.noDefense.snapshot.phase;
  if (result.checks.win.state.snapshot.phase !== 'won') throw new Error(`defended run phase ${result.checks.win.state.snapshot.phase}, expected won`);
  if (result.checks.noDefense.snapshot.phase !== 'lost') throw new Error(`no-defense phase ${result.checks.noDefense.snapshot.phase}, expected lost`);
} catch (error) { result.errors.push(String(error)); process.exitCode = 1; }
finally { await writeFile(`${out}/gameplay.json`, JSON.stringify(result, null, 2)); await browser.close(); console.log(JSON.stringify(result)); }
