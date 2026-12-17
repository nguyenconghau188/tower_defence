import {expect,it} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {level1Config} from '../data/level1';
import type {TowerSnapshot} from '../sim/types';
import {towerFinish} from './towerFinish';
import {createTowerView} from './towerView';
import {previewFire} from './previewFire';

it('previews all tower levels without leaving shots or materials after switching',()=>{
  const engine=new NullEngine();
  const scene=new Scene(engine);
  const finish=towerFinish(scene);
  const baseline=scene.materials.length;
  for(const def of level1Config.towers) for(const {level} of def.levels){
    const tower:TowerSnapshot={id:1,towerType:def.type,level,position:{x:0,z:0},cell:{x:0,z:0},
      footprint:def.footprint,state:'ready',deployProgress:1,cooldownTicks:0,targetId:null,aimPoint:null};
    const rig=createTowerView(scene,tower,finish,finish);
    const before=scene.meshes.length;
    const fire=previewFire(scene,rig,tower,finish);
    expect(scene.meshes.length).toBeGreaterThan(before);
    const count=scene.meshes.length;
    for(const t of [0,65,120,480,1050,1540,2100,4600]) fire.update(t,false);
    fire.update(0,true);
    expect(scene.meshes.length).toBe(count);
    if(def.type!=='pulse' && def.type!=='flame'){
      const cores=scene.meshes.filter(m=>m.name==='preview-core');
      expect(cores.length).toBe(rig.tips().length);
      expect(cores.every(m=>m.visibility>0)).toBe(true);
    }
    rig.dispose();
    fire.dispose();
    expect(scene.meshes).toHaveLength(0);
    expect(scene.transformNodes).toHaveLength(0);
    expect(scene.materials).toHaveLength(baseline);
  }
  scene.dispose();
  engine.dispose();
});
