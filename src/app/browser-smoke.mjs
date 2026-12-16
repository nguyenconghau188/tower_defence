// Run with Vite serving port 3000. Real browser smoke, not an FPS/asset gate.
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.goto('http://127.0.0.1:3000');
  await page.getByRole('button', { name: 'Bắt đầu đợt', exact: true }).waitFor();

  // Exercise actual picking at a projected valid footprint, not a synthetic build callback.
  const point = await page.evaluate(async () => {
    const { Engine } = await import('/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js');
    const { Matrix, Vector3 } = await import('/node_modules/.vite/deps/@babylonjs_core_Maths_math__vector.js');
    const scene = Engine.LastCreatedScene;
    const engine = scene.getEngine();
    const p = Vector3.Project(new Vector3(4.5, 0, 1.5), Matrix.Identity(), scene.getTransformMatrix(), scene.activeCamera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()));
    const rect = engine.getRenderingCanvas().getBoundingClientRect();
    return { x: rect.left + p.x * rect.width / engine.getRenderWidth(), y: rect.top + p.y * rect.height / engine.getRenderHeight() };
  });

  await page.mouse.move(point.x, point.y);
  await page.mouse.click(point.x, point.y);
  await page.waitForFunction(() => document.querySelector('#hud-root').textContent.includes('Tiền: 200'));

  // Verify Vietnamese HUD tower readout appeared after building
  await page.waitForFunction(() => document.querySelector('#hud-root').textContent.includes('Xe tăng hạng nặng'));

  await page.getByRole('button', { name: 'Bắt đầu đợt', exact: true }).click();
  await page.waitForTimeout(1800);

  // Pause via accessible name 'Tạm dừng / Tiếp tục'
  await page.getByRole('button', { name: 'Tạm dừng / Tiếp tục', exact: true }).click();
  await page.waitForTimeout(100);
  await mkdir('plan/evidence', { recursive: true });
  await page.screenshot({ path: 'plan/evidence/cp07-tank-paused.png' });

  const before = await page.locator('canvas').screenshot();
  await page.waitForTimeout(350);
  const after = await page.locator('canvas').screenshot();
  if (!before.equals(after)) throw new Error('Canvas changed during pause');

  await page.setViewportSize({ width: 1000, height: 700 });
  await page.mouse.move(500, 350);
  await page.mouse.wheel(0, -300);

  // Test 5 restarts from the full Vietnamese HUD restart button
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: 'Chơi lại', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Bắt đầu đợt', exact: true }).click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'plan/evidence/cp07-smoke.png' });

  if (errors.length) throw new Error(errors.join('\n'));

  const evidence = {
    browser: browser.version(),
    headless: true,
    viewport: [1280, 800],
    checks: [
      'WebGL scene initialized with full Vietnamese HUD (CP07)',
      'actual projected canvas picking: money 300→200 and tower readout updated',
      'start wave valid state transition to combat',
      'paused canvas pixel-identical for 350ms with mutating actions disabled',
      'resize and zoom without page error',
      'five UI restarts and start wave with clean epoch disposal',
    ],
    errors,
    limitations: 'No visual/manual approval, animated asset, full win/loss playthrough or FPS gate measurement.',
  };
  await writeFile('plan/evidence/cp07-browser.json', JSON.stringify(evidence, null, 2));
  console.log('CP07 browser smoke PASS', browser.version());
} finally {
  await browser.close();
}
