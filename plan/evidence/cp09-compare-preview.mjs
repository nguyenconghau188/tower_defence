import { chromium } from 'playwright';
import { readFile, writeFile } from 'node:fs/promises';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on('console', m => { if(m.text().startsWith('POSE')) console.log(m.text()); });
page.on('pageerror', e => errors.push(String(e)));
await page.route('**/cp08-inspection.glb', async route => route.fulfill({ contentType: 'model/gltf-binary', body: await readFile(process.argv[2]) }));
await page.goto('http://127.0.0.1:3000');
const result = await page.evaluate(async () => {
  document.body.innerHTML = '<canvas id="inspection" style="width:1280px;height:900px"></canvas>';
  const { Engine, Scene, HemisphericLight, Vector3, LoadAssetContainerAsync } = await import('/plan/evidence/cp08-preview-imports.ts');
  const { createCamera } = await import('/src/view/camera.ts');
  const { prototypeConfig } = await import('/src/data/prototype.ts');
  const { createWorld } = await import('/src/view/world.ts');
  const engine = new Engine(document.querySelector('#inspection'), true);
  const scene = new Scene(engine);
  createCamera(scene, prototypeConfig.grid);
  new HemisphericLight('sky', new Vector3(.4, 1, -.3), scene).intensity = 1.15;
  createWorld(scene, prototypeConfig);
  const container = await LoadAssetContainerAsync('/cp08-inspection.glb', scene);
   container.addAllToScene();
   container.meshes.forEach(m => { m.alwaysSelectAsActiveMesh = true; });
   container.materials.forEach(m => { m.backFaceCulling = false; });
   const root = container.meshes[0];
  const bounds = root.getHierarchyBoundingVectors(true);
  const size = bounds.max.subtract(bounds.min);
  window.inspection = { scene, engine, container, root, bounds, size };
  engine.runRenderLoop(() => scene.render());
  return { size: size.asArray(), actions: container.animationGroups.map(a => a.name) };
});
for (const length of [1.05, 1.5]) {
  for (const yaw of [0, 90, 180, 270]) {
    await page.evaluate(({length, yaw}) => {
      const {root, bounds, size, container, scene} = window.inspection;
      root.scaling.setAll(length / Math.max(size.x, size.z));
      root.position.set(7, -bounds.min.y * root.scaling.y, 4);
      root.rotationQuaternion = null;
      root.rotation.set(0, yaw * Math.PI / 180, 0);
      container.animationGroups.forEach(a => a.stop());
      const group = container.animationGroups.find(a => /run|walk/i.test(a.name));
      group.start(false); group.pause(); group.goToFrame((group.from + group.to) / 2);
      scene.render();
      container.meshes.forEach(m => { if(m.skeleton) m.refreshBoundingInfo(true); });
      console.log('POSE', yaw, root.position.asArray(), root.getHierarchyBoundingVectors(true).min.asArray(),root.getHierarchyBoundingVectors(true).max.asArray());
    }, {length, yaw});
    await page.evaluate(async () => { await window.inspection.scene.whenReadyAsync(); await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); });
    await page.waitForTimeout(150);
    await page.screenshot({ path: `plan/evidence/cp09-compare-${process.argv[3] || 'shellbug'}-${length}-${yaw}.png` });
  }
}
await writeFile(`plan/evidence/cp09-compare-${process.argv[3] || 'shellbug'}.json`, JSON.stringify({ result, errors }, null, 2));
console.log(JSON.stringify({result,errors}));
await browser.close();
