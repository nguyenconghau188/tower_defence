import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1280,height:900}}); const errors=[];
page.on('pageerror',e=>errors.push(String(e)));
await page.goto('http://127.0.0.1:3000');
const result=await page.evaluate(async()=>{
  const {Engine,Scene,HemisphericLight,Vector3}=await import('/plan/evidence/cp08-preview-imports.ts');
  const {createCamera}=await import('/src/view/camera.ts');
  const {createWorld}=await import('/src/view/world.ts');
  const {prototypeConfig}=await import('/src/data/prototype.ts');
  const {createSimulation}=await import('/src/sim/simulation.ts');
  document.body.innerHTML='<canvas id="runtime" style="width:1280px;height:900px"></canvas>';
  const engine=new Engine(document.querySelector('canvas'),true); const scene=new Scene(engine);
  createCamera(scene,prototypeConfig.grid); new HemisphericLight('sky',new Vector3(.4,1,-.3),scene).intensity=1.15;
  const world=createWorld(scene,prototypeConfig); await world.creatures.ready;
  const base=createSimulation(prototypeConfig,1).snapshot();
  const enemies=[1,2,3,4].map((id)=>({id,enemyType:'swarm',position:{x:4+id*1.5,z:4},direction:{x:Math.sin((id-1)*Math.PI/2),z:Math.cos((id-1)*Math.PI/2)},pathDistance:1,hp:10,maxHp:10}));
  const snapshot={...base,enemies};
  world.render(snapshot,snapshot,0,10,[]); await scene.whenReadyAsync(); scene.render();
  const rigs=[...world.creatures.rigs.values()];
  const matrices=()=>{scene.render();return rigs.map(r=>Array.from(r.entries.skeletons[0].getTransformMatrices(r.root.getChildMeshes().find(m=>m.skeleton))));};
  const start=matrices(); world.render(snapshot,snapshot,0,13,[]);const run=matrices();
  world.render(snapshot,snapshot,0,13,[]);const paused=matrices();
  window.check={engine,scene,world,snapshot,matrices}; engine.runRenderLoop(()=>scene.render());
  return {loaded:rigs.length,independent:rigs[0].entries.skeletons[0]!==rigs[1].entries.skeletons[0],changed:JSON.stringify(start)!==JSON.stringify(run),frozen:JSON.stringify(run)===JSON.stringify(paused),error:String(world.creatures.error)};
});
await page.waitForTimeout(300);await page.screenshot({path:'plan/evidence/cp08-runtime-run-headings.png'});
const death=await page.evaluate(()=>{
 const {world,snapshot,matrices}=window.check;const dead={...snapshot,enemies:snapshot.enemies.slice(1)};
 world.render(snapshot,dead,0,14,[{type:'EnemyDied',id:1,tick:14,enemyId:1,enemyType:'swarm',position:{x:5.5,z:4},bounty:1}]);
 const a=matrices();world.render(dead,dead,0,23,[]);const b=matrices();world.render(dead,dead,0,23,[]);const c=matrices();
 return {changed:JSON.stringify(a[0])!==JSON.stringify(b[0]),frozen:JSON.stringify(b[0])===JSON.stringify(c[0]),remaining:world.creatures.rigs.size};
});
await page.waitForTimeout(300);await page.screenshot({path:'plan/evidence/cp08-runtime-death-paused.png'});
const restart=await page.evaluate(async()=>{
 const {world,scene}=window.check;world.dispose();world.dispose();
 const {createWorld}=await import('/src/view/world.ts');const {prototypeConfig}=await import('/src/data/prototype.ts');
 for(let i=0;i<3;i++){const w=createWorld(scene,prototypeConfig);const ready=w.creatures.ready;w.dispose();await ready;}
 return {skeletons:scene.skeletons.length,groups:scene.animationGroups.length};
});
assert.equal(result.loaded,4);assert.ok(result.independent&&result.changed&&result.frozen);assert.ok(death.changed&&death.frozen);assert.equal(restart.skeletons,0);assert.equal(restart.groups,0);assert.deepEqual(errors,[]);
await writeFile('plan/evidence/cp08-runtime-browser.json',JSON.stringify({version:browser.version(),result,death,restart,errors},null,2));
console.log({result,death,restart,errors});await browser.close();
