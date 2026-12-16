import { chromium } from 'playwright';
import { readFile, writeFile } from 'node:fs/promises';
const file = process.argv[2];
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.route('**/cp08-inspection.glb', async route => route.fulfill({ contentType: 'model/gltf-binary', body: await readFile(file) }));
await page.goto(process.env.CP08_URL || 'http://127.0.0.1:3000');
const inventory = await page.evaluate(async () => {
  document.body.innerHTML = '<canvas id="inspection" style="width:1280px;height:900px"></canvas>';
  const { Engine, Scene, HemisphericLight, Vector3, LoadAssetContainerAsync } = await import('/plan/evidence/cp08-preview-imports.ts');
  const { createCamera } = await import('/src/view/camera.ts');
  const { prototypeConfig } = await import('/src/data/prototype.ts');
  const { createWorld } = await import('/src/view/world.ts');
  const engine = new Engine(document.querySelector('#inspection'), true);
  const scene = new Scene(engine);
  const camera = createCamera(scene, prototypeConfig.grid);
  new HemisphericLight('sky', new Vector3(.4, 1, -.3), scene).intensity = 1.15;
  createWorld(scene, prototypeConfig);
  const container = await LoadAssetContainerAsync('/cp08-inspection.glb', scene);
  container.addAllToScene();
  const root = container.meshes[0];
  const bounds = root.getHierarchyBoundingVectors(true);
  const size = bounds.max.subtract(bounds.min);
  root.scaling.scaleInPlace(1.05 / Math.max(size.x, size.z));
  root.position.set(7, -bounds.min.y * root.scaling.y, 4);
  root.rotation.y = Math.PI;
  window.inspection = { scene, engine, container, root, camera };
  engine.runRenderLoop(() => scene.render());
  return { meshes: container.meshes.length, bones: container.skeletons.map(s => s.bones.length), size: size.asArray(), animations: container.animationGroups.map(a => ({ name: a.name, from: a.from, to: a.to, targets: a.targetedAnimations.length })) };
});
await page.waitForTimeout(2500);
const poses = [];
for (const name of ['RUN', 'DEATH']) {
  for (const phase of [0, .5, 1]) {
    const pose = await page.evaluate(({ name, phase }) => {
      const { container, scene } = window.inspection;
      container.animationGroups.forEach(a => a.stop());
      const group = container.animationGroups.find(a => a.name === name);
      group.start(false); group.pause();
      group.goToFrame(group.from + (group.to - group.from) * phase);
      scene.render();
      return container.skeletons[0].bones.map(b => Array.from(b.getFinalMatrix().m));
    }, { name, phase });
    poses.push({ name, phase, pose });
    await page.screenshot({ path: `plan/evidence/cp08-shellbug-${name.toLowerCase()}-${phase}.png` });
  }
}
inventory.poseSamples = poses;
await writeFile('plan/evidence/cp08-shellbug-preview.json', JSON.stringify({ inventory, errors }, null, 2));
await page.screenshot({ path: 'plan/evidence/cp08-shellbug-camera.png' });
console.log(JSON.stringify({ inventory: { ...inventory, poseSamples: `${poses.length} full bone-matrix samples saved in JSON` }, errors }, null, 2));
await browser.close();
