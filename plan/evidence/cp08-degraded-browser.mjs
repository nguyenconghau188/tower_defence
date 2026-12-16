// Real Chrome regression for CP08 degraded presentation:
// 1. Aborted /assets/creatures/shellbug-refined.glb -> visible localized error notice + fallback primitives + restart cleanup
// 2. Pending -> fulfilled /assets/creatures/shellbug-refined.glb -> loading notice + fallback primitives -> replaced by real rigs with zero double visuals
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
});

try {
  // --- Scenario 1: Aborted GLB request ---
  const page1 = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const pageErrors1 = [];
  page1.on('pageerror', err => pageErrors1.push(String(err)));

  await page1.route('**/assets/creatures/shellbug-refined.glb', route => route.abort());
  await page1.goto('http://127.0.0.1:3000');
  await page1.getByRole('button', { name: 'Bắt đầu đợt', exact: true }).waitFor();

  const errorNoticeText = 'Không tải được mô hình bầy sâu bọ — đang dùng hình khối thay thế tạm thời (không phải đồ họa chính thức).';
  await page1.waitForFunction(
    expected => document.querySelector('.hud-asset-notice')?.textContent === expected
      && !document.querySelector('.hud-asset-notice')?.classList.contains('hud-hidden'),
    errorNoticeText,
  );

  await page1.getByRole('button', { name: 'Bắt đầu đợt', exact: true }).click();
  await page1.waitForFunction(async () => {
    const { Engine } = await import('/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js');
    const scene = Engine.LastCreatedScene;
    return scene && scene.meshes.some(m => m.name.startsWith('swarm-fallback-') && !m.isDisposed());
  });

  const abortStats = await page1.evaluate(async () => {
    const { Engine } = await import('/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js');
    const scene = Engine.LastCreatedScene;
    const fallbacks = scene.meshes.filter(m => m.name.startsWith('swarm-fallback-') && !m.isDisposed());
    return {
      fallbackCount: fallbacks.length,
      skeletonCount: scene.skeletons.length,
      noticeRole: document.querySelector('.hud-asset-notice')?.getAttribute('role'),
      noticeText: document.querySelector('.hud-asset-notice')?.textContent,
    };
  });

  assert.ok(abortStats.fallbackCount >= 1, 'Expected >= 1 swarm fallback primitive on aborted GLB');
  assert.equal(abortStats.skeletonCount, 0, 'Expected 0 skeletons on aborted GLB');
  assert.equal(abortStats.noticeRole, 'alert');
  assert.equal(abortStats.noticeText, errorNoticeText);

  await page1.screenshot({ path: 'plan/evidence/cp08-degraded-fallback.png' });

  // Restart under aborted GLB: fallback meshes cleared for new epoch, notice remains visible
  await page1.getByRole('button', { name: 'Chơi lại', exact: true }).click();
  await page1.waitForFunction(
    expected => document.querySelector('.hud-asset-notice')?.textContent === expected
      && !document.querySelector('.hud-asset-notice')?.classList.contains('hud-hidden'),
    errorNoticeText,
  );
  const afterRestartStats = await page1.evaluate(async () => {
    const { Engine } = await import('/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js');
    const scene = Engine.LastCreatedScene;
    return {
      fallbackCount: scene.meshes.filter(m => m.name.startsWith('swarm-fallback-')).length,
      skeletonCount: scene.skeletons.length,
    };
  });
  assert.equal(afterRestartStats.fallbackCount, 0, 'Expected 0 fallback meshes immediately after restart');
  assert.equal(afterRestartStats.skeletonCount, 0);
  assert.deepEqual(pageErrors1, []);
  await page1.close();

  // --- Scenario 2: Pending -> Success replacement (no double visuals) ---
  const page2 = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const pageErrors2 = [];
  page2.on('pageerror', err => pageErrors2.push(String(err)));

  let releaseRoute;
  const routeHeld = new Promise(resolve => { releaseRoute = resolve; });
  await page2.route('**/assets/creatures/shellbug-refined.glb', async route => {
    await routeHeld;
    await route.continue();
  });

  await page2.goto('http://127.0.0.1:3000');
  await page2.getByRole('button', { name: 'Bắt đầu đợt', exact: true }).waitFor();

  const loadingNoticeText = 'Đang tải mô hình bầy sâu bọ — đang hiển thị hình khối tạm thời (không phải đồ họa chính thức).';
  await page2.waitForFunction(
    expected => document.querySelector('.hud-asset-notice')?.textContent === expected
      && !document.querySelector('.hud-asset-notice')?.classList.contains('hud-hidden'),
    loadingNoticeText,
  );

  await page2.getByRole('button', { name: 'Bắt đầu đợt', exact: true }).click();
  await page2.waitForFunction(async () => {
    const { Engine } = await import('/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js');
    const scene = Engine.LastCreatedScene;
    return scene && scene.meshes.some(m => m.name.startsWith('swarm-fallback-') && !m.isDisposed());
  });

  const pendingStats = await page2.evaluate(async () => {
    const { Engine } = await import('/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js');
    const scene = Engine.LastCreatedScene;
    return {
      fallbackCount: scene.meshes.filter(m => m.name.startsWith('swarm-fallback-') && !m.isDisposed()).length,
      skeletonCount: scene.skeletons.length,
    };
  });
  assert.ok(pendingStats.fallbackCount >= 1);
  assert.equal(pendingStats.skeletonCount, 0);

  // Now release the GLB request -> placeholders must be removed, real skeletons appear, notice hides
  releaseRoute();
  await page2.waitForFunction(() => document.querySelector('.hud-asset-notice')?.classList.contains('hud-hidden'));
  await page2.waitForFunction(async () => {
    const { Engine } = await import('/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js');
    const scene = Engine.LastCreatedScene;
    return scene && scene.skeletons.length >= 1 && scene.meshes.filter(m => m.name.startsWith('swarm-fallback-')).length === 0;
  });

  const recoveredStats = await page2.evaluate(async () => {
    const { Engine } = await import('/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js');
    const scene = Engine.LastCreatedScene;
    return {
      fallbackCount: scene.meshes.filter(m => m.name.startsWith('swarm-fallback-')).length,
      skeletonCount: scene.skeletons.length,
      noticeHidden: document.querySelector('.hud-asset-notice')?.classList.contains('hud-hidden'),
    };
  });
  assert.equal(recoveredStats.fallbackCount, 0, 'Expected 0 fallback primitives once real rig is ready');
  assert.ok(recoveredStats.skeletonCount >= 1, 'Expected real skeletons after GLB loads');
  assert.equal(recoveredStats.noticeHidden, true);
  assert.deepEqual(pageErrors2, []);
  await page2.close();

  const evidence = {
    browser: browser.version(),
    headless: true,
    abortStats,
    afterRestartStats,
    pendingStats,
    recoveredStats,
    pageErrors1,
    pageErrors2,
  };
  await writeFile('plan/evidence/cp08-degraded-browser.json', JSON.stringify(evidence, null, 2));
  console.log('CP08 degraded browser regression PASS', JSON.stringify(evidence));
} finally {
  await browser.close();
}
