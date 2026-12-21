import { expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { allTowers } from '../data/towers';
import { prototypeConfig } from '../data/prototype';
import { createSimulation } from '../sim/simulation';
import { towerTrim } from './towerFinish';
import { createTowerView } from './towerView';
import { createWorld } from './world';
import type { TowerSnapshot } from '../sim/types';

for (const definition of allTowers) it(`${definition.type}: all levels have distinct modules and dispose without leaks`, () => {
  const engine = new NullEngine(), scene = new Scene(engine);
  const armor = new StandardMaterial('armor', scene), dark = new StandardMaterial('dark', scene);
  const counts: number[] = [];
  const vertices: number[] = [];
  for (const level of [1, 2, 3, 4] as const) {
    const tower: TowerSnapshot = { id: 1, towerType: definition.type, level, cell: { x: 1, z: 1 },
      position: { x: 2, z: 2 }, footprint: definition.footprint, state: 'ready', deployProgress: 1,
      cooldownTicks: 0, targetId: null, aimPoint: { x: 3, z: 2 } };
    const rig = createTowerView(scene, tower, armor, dark);
    rig.shot(10); rig.update(tower, 11);
    expect(rig.root.position.x).toBe(2);
    expect(scene.meshes.every(mesh => !mesh.isPickable)).toBe(true);
    if (definition.type !== 'tank' && definition.type !== 'gatling') {
      const foot = scene.getMeshByName('foundation-1')!;
      expect(foot.parent).toBe(rig.root);
      expect(rig.turret.rotation.y).toBeCloseTo(definition.type==='railgun'?0:Math.PI / 2);
      expect(scene.meshes).toHaveLength(1 + Math.min(3,level));
      for (const mesh of scene.meshes) {
        expect(mesh.getVerticesData('color')?.length).toBe(mesh.getTotalVertices() * 4);
        expect(mesh.getVerticesData('normal')?.every(Number.isFinite)).toBe(true);
        expect(mesh.getTotalIndices()).toBeGreaterThan(0);
      }
    }
    const paints=new Set<string>();
    for(const mesh of scene.meshes){
      const data=mesh.getVerticesData('color');
      if(!data) continue;
      for(let i=0;i<data.length;i+=4){
        const hex=[0,1,2].map(k=>Math.round(data[i+k]*255).toString(16).padStart(2,'0')).join('');
        paints.add('#'+hex);
      }
    }
    expect(paints.has(towerTrim(level).paint)).toBe(true);
    expect(paints.has(towerTrim(level===4?3:4).paint)).toBe(false);
    counts.push(scene.meshes.length);
    vertices.push(scene.meshes.reduce((sum,m)=>sum+m.getTotalVertices(),0));
    if (definition.type === 'tank') {
      expect(rig.supports).toHaveLength(4);
      expect(rig.barrel.position.z).toBeLessThan(.48);
    }
    const parts = [...scene.meshes];
    rig.dispose(); rig.dispose();
    expect(parts.every(mesh => mesh.isDisposed())).toBe(true);
    expect(scene.meshes).toHaveLength(0);
    expect(scene.transformNodes).toHaveLength(0);
    expect(scene.materials).toContain(armor);
  }
  expect(counts[1]).toBeGreaterThan(counts[0]);
  expect(counts[2]).toBeGreaterThan(counts[1]);
  expect(counts[3]).toBe(counts[2]);
  expect(vertices[3]).toBeGreaterThan(vertices[2]);
  armor.dispose(); dark.dispose(); scene.dispose(); engine.dispose();
});

it('world replaces upgraded modules, sells every type and disposes all owned meshes/materials', () => {
  const engine = new NullEngine(), scene = new Scene(engine);
  const baselineMaterials = new Set(scene.materials);
  const world = createWorld(scene, prototypeConfig);
  const staticCount = scene.meshes.length;
  for (const tower of allTowers) {
    const sim = createSimulation({ ...prototypeConfig, towers: allTowers, startingMoney: 10000 }, 1);
    let previous = sim.snapshot();
    sim.dispatch({ type: 'BuildTower', requestId: 'build', towerType: tower.type, cell: { x: 1, z: 1 } });
    sim.step();
    world.render(previous, sim.snapshot(), 1, sim.snapshot().tick, sim.drainEvents());
    const id = sim.snapshot().towers[0].id;
    for (const level of [2, 3]) {
      const oldParts = world.tanks.get(id)!.root.getChildMeshes();
      previous = sim.snapshot();
      sim.dispatch({ type: 'UpgradeTower', requestId: `up${level}`, towerId: id }); sim.step();
      world.render(previous, sim.snapshot(), 1, sim.snapshot().tick, sim.drainEvents());
      expect(oldParts.every(mesh => mesh.isDisposed())).toBe(true);
      const meshCount = scene.meshes.length;
      world.render(sim.snapshot(), sim.snapshot(), .5, sim.snapshot().tick, []);
      expect(scene.meshes.length).toBe(meshCount);
      expect(world.tanks.get(id)!.level).toBe(level);
    }
    previous = sim.snapshot();
    sim.dispatch({ type: 'SellTower', requestId: 'sell', towerId: id }); sim.step();
    world.render(previous, sim.snapshot(), 1, sim.snapshot().tick, sim.drainEvents());
    expect(world.tanks.size).toBe(0);
    expect(scene.meshes.length).toBe(staticCount);
  }
  world.dispose(); world.dispose();
  expect(scene.meshes).toHaveLength(0);
  expect(scene.transformNodes).toHaveLength(0);
  expect(scene.materials.filter(m => !baselineMaterials.has(m) && m.name !== 'default material')).toHaveLength(0);
  scene.dispose(); engine.dispose();
});

for(const type of ['gatling','tank','missile'] as const) {
  it(type + ' switches from one visual to two only at level 3',()=>{
    const engine = new NullEngine(), scene = new Scene(engine);
    const world = createWorld(scene,prototypeConfig);
    const base = createSimulation(prototypeConfig,1).snapshot();
    for (const level of [1,2,3] as const) {
      const position={x:2,z:2}, impactPoint={x:5,z:2};
      const tower:TowerSnapshot = {id:1,towerType:type,level,cell:{x:1,z:1},position,
        footprint:allTowers.find(t=>t.type===type)!.footprint,state:'ready',deployProgress:1,
        cooldownTicks:0,targetId:2,aimPoint:impactPoint};
      const projectile={id:3,sourceTowerId:1,position,impactPoint,flightProgress:0};
      const snap={...base,towers:[tower],projectiles:type==='gatling'?[]:type==='tank'?
        [{...projectile,kind:'shell' as const}]:
        [{...projectile,kind:'missile' as const,targetId:2,lostTarget:false}]};
      const tick=level*20;
      const firstFrame = {...snap,projectiles:snap.projectiles.map(q=>({
        ...q,position:{x:2.3,z:2},flightProgress:.1
      }))};
      world.render(base,firstFrame,0,tick,[{type:'ShotFired',id:level,tick,towerId:1,
        projectileId:3,from:position,impactPoint}]);
      const tips=world.tanks.get(1)!.tips();
      expect(world.tanks.get(1)!.root.scaling.x).toBe(type==='tank' ? .544 : .64);
      expect(tips).toHaveLength(level===3?2:1);
      expect(tips[0].x).toBeGreaterThan(position.x);
      if(level<3) expect(tips[0].z).toBeCloseTo(position.z);
      else expect(tips[0].z+tips[1].z).toBeCloseTo(position.z*2);
      const effect=world.weaponEffects.shotEffects.get(level)!;
      expect(!!effect.twin).toBe(level===3);
      expect(effect.mesh.position.subtract(tips[0]).length()).toBeCloseTo(0);
      if(level===3) expect(effect.twin!.position.subtract(tips[1]).length()).toBeCloseTo(0);
      if(type!=='gatling') {
        const shot=world.shells.get(3)!;
        expect(shot.position.subtract(tips[0]).length()).toBeCloseTo(0);
        expect(shot.getChildMeshes()).toHaveLength(level===3?1:0);
        const twin = shot.getChildMeshes()[0];
        if(twin) expect(twin.getAbsolutePosition().subtract(tips[1]).length()).toBeCloseTo(0);
        if(type==='missile'){
          const quarter=snap.projectiles.map(q=>({...q,position:{x:2.75,z:2},flightProgress:.25}));
          world.render(snap,{...snap,projectiles:quarter},1,tick+.6,[]);
          expect(Math.abs(shot.position.z-(2+(tips[0].z-2)*.75))).toBeGreaterThan(.1);
          expect(world.exhaust.samples.filter(p=>p.born===tick+.6)).toHaveLength(tips.length);
          if(twin) expect(twin.getAbsolutePosition().z).toBeLessThan(shot.position.z);
        }
        const halfway = snap.projectiles.map(q=>({...q,position:{x:3.5,z:2},flightProgress:.5}));
        world.render(snap,{...snap,towers:[],projectiles:halfway},1,tick+1,[]);
        expect(shot.position.y).toBeCloseTo((tips[0].y+.3)/2+(type==='tank'?0:.9));
        if(type==='missile') expect(shot.name).toBe('rocket-3');
        if(twin) expect(twin.getAbsolutePosition().z).toBeCloseTo((tips[1].z+2)/2);
        expect(shot.getChildMeshes()).toHaveLength(level===3?1:0);
      }
      world.render(snap,base,1,tick+10,[]);
      expect(world.shells.size).toBe(0);
      if(type==='missile'){
        expect(world.exhaust.samples.length).toBeGreaterThan(0);
        world.render(base,base,1,tick+18,[]);
        expect(world.exhaust.samples).toHaveLength(0);
      }
    }
    world.dispose();scene.dispose();engine.dispose();
  });
}

it('keeps the jet at the nozzle without recoil, reuses it and skips the cone impact sphere',()=>{
  const engine=new NullEngine(), scene=new Scene(engine);
  const world=createWorld(scene,prototypeConfig);
  const base=createSimulation(prototypeConfig,1).snapshot();
  const position={x:2,z:2};
  const tower:TowerSnapshot={id:1,towerType:'flame',level:1,cell:{x:1,z:1},position,
    footprint:{width:1,depth:1},state:'ready',deployProgress:1,cooldownTicks:0,
    targetId:5,aimPoint:{x:4,z:2}};
  const snap={...base,towers:[tower]};
  world.render(base,snap,1,9,[]);
  const rig=world.tanks.get(1)!;
  const start=rig.tips()[0];
  const fire=(tick:number)=>{
    world.render(snap,snap,1,tick,[
      {type:'ShotFired',id:tick,tick,towerId:1,projectileId:tick,from:position,impactPoint:position},
      {type:'Impact',id:tick+1,tick,projectileId:tick,position,radius:2.5,hitEnemyIds:[5]}]);
    return world.weaponEffects.shotEffects.get(tick)!.mesh;
  };
  const jet=fire(10);
  expect(rig.tips()[0].subtract(start).length()).toBeCloseTo(0);
  expect(jet.position.x-jet.scaling.z/2).toBeCloseTo(start.x);
  expect(jet.position.y).toBeCloseTo(start.y);
  expect(jet.position.x+jet.scaling.z/2).toBeCloseTo(4.5);
  expect(fire(16)).toBe(jet);
  expect(world.effects.size).toBe(0);
  world.render(snap,snap,1,26,[]);
  expect(jet.isDisposed()).toBe(true);
  world.dispose();scene.dispose();engine.dispose();
});

it('renders an airborne wasp, moving wings, frost crystals and the selection ring',()=>{
  const engine=new NullEngine(), scene=new Scene(engine);
  const world=createWorld(scene,prototypeConfig);
  const base=createSimulation(prototypeConfig,1).snapshot();
  const position={x:2,z:2};
  const tower:TowerSnapshot={id:1,towerType:'pulse',level:1,cell:{x:1,z:1},position,
    footprint:{width:1,depth:1},state:'ready',deployProgress:1,cooldownTicks:0,
    targetId:5,aimPoint:{x:4,z:2}};
  const wasp={id:5,enemyType:'wasp' as const,hp:80,maxHp:105,pathDistance:3,
    position:{x:4,z:2},direction:{x:1,z:0},status:{slow:{factor:.45,expiresTick:50}}};
  const snap={...base,tick:10,towers:[tower],enemies:[wasp]};
  world.render(base,snap,1,10,[
    {type:'ShotFired',id:11,tick:10,towerId:1,projectileId:10,from:position,impactPoint:position},
    {type:'Impact',id:12,tick:10,projectileId:10,position,radius:3,hitEnemyIds:[5]}],1);
  const model=world.creatures.roleVisuals.get(5)!;
  const wing=model.meshes[1].rotation.z;
  expect(model.root.position.y).toBeGreaterThan(.8);
  expect(world.creatures.statusCues.get(5)?.slow?.position.y).toBeGreaterThan(1);
  const snow=world.weaponEffects.shotEffects.get(11)!.snow!;
  const ring=scene.getMeshByName('selected-tower')!;
  expect(ring.isEnabled()).toBe(true);
  expect(world.effects.size).toBe(0);
  world.render(snap,snap,1,13,[],null);
  expect(model.meshes[1].rotation.z).not.toBe(wing);
  expect(ring.isEnabled()).toBe(false);
  world.render(snap,base,1,28,[]);
  expect(snow.isDisposed()).toBe(true);
  world.dispose();scene.dispose();engine.dispose();
});

for (const {type, footprint} of allTowers) it(type+' assembles once from the foundation and releases the rig', () => {
  const engine = new NullEngine(), scene = new Scene(engine);
  const surface = new StandardMaterial('surface', scene);
  const tower: TowerSnapshot = { id: 1, towerType: type, level: 1, cell: { x: 1, z: 1 },
    position: { x: 2, z: 2 }, footprint, state: 'deploying', deployProgress: 0,
    cooldownTicks: 0, targetId: null, aimPoint: null };
  const rig = createTowerView(scene,tower,surface,surface);
  const parts = scene.meshes.filter(m => !m.name.startsWith('build-'));
  expect(scene.getMeshByName('build-base')?.isEnabled()).toBe(true);
  expect(parts.every(m => !m.isEnabled())).toBe(true);
  const midway = {...tower, deployProgress:.45};
  rig.update(midway,40);
  expect(parts.some(m => m.isEnabled())).toBe(true);
  expect(parts.some(m => !m.isEnabled())).toBe(true);
  const pose = parts.map(m => m.position.clone());
  rig.update(midway,80);
  expect(parts.map(m => m.position)).toEqual(pose);
  rig.update({...tower,state:'ready',deployProgress:1},90);
  expect(scene.meshes.length).toBe(parts.length);
  rig.update({...tower,upgradingTo:2},91);
  expect(parts.every(m => m.isEnabled())).toBe(true);
  rig.dispose();
  expect(scene.meshes).toHaveLength(0);
  engine.dispose();
});
