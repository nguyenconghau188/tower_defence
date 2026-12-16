import {expect,it} from 'vitest';
import {level1Config} from '../data/level1';
import {level2Config} from '../data/level2';
import {createSimulation} from './simulation';
import {selectTarget} from './targeting';
import {splashDamage} from './damage';
import {fireWeapon} from './weapons';
import type {EnemySnapshot} from './types';

const flash:EnemySnapshot={id:1,enemyType:'flash',position:{x:1,z:0},hp:36,maxHp:36,
  pathDistance:1,direction:{x:1,z:0}};
const runner:EnemySnapshot={...flash,id:2,enemyType:'runner',pathDistance:2};
const origin={x:0,z:0};
it('Gatling overrides every targeting order only while a flash is in range',()=>{
  for(const order of ['first','strong','weak','air'] as const){
    for(const group of [[runner,flash],[flash,runner]]){
      expect(selectTarget(group,origin,3,'gatling',order)).toBe(flash);
      expect(selectTarget(group,origin,3,'laser',order)).toBe(runner);
    }
    expect(selectTarget([runner,{...flash,position:{x:4,z:0}}],origin,3,'gatling',order)).toBe(runner);
  }
});
it('flash dodges splash, lines, cones, pulses and locks',()=>{
  for(const t of level1Config.towers){
    const stats={...t.levels[2].stats,matchup:t.type};
    const target=selectTarget([flash],origin,stats.range,t.type);
    expect(!!target).toBe(t.type==='gatling');
    const shot=fireWeapon(3,4,origin,target??runner,[flash,runner],stats,1);
    const hits=shot.kind==='instant'?shot.hits.map(e=>e.id):
      splashDamage([flash,runner],runner.position,2,shot.projectile.damage,shot.projectile).hitEnemyIds;
    expect(hits.includes(flash.id)).toBe(t.type==='gatling');
  }
});
for(const stage of [level1Config,level2Config]) it('flash telegraph and freeze immunity in '+stage.id,()=>{
  const flagged=stage.waves.map(w=>w.spawns.some(s=>s.enemyType==='flash'));
  expect(flagged.indexOf(true)+1).toBe(stage.stage===1?5:3);
  expect(flagged.at(-1)).toBe(true);
  const sim=createSimulation({...stage,waves:[{spawns:[
    {atTick:0,enemyType:'flash'},{atTick:0,enemyType:'runner'}
  ]}]},1);
  sim.dispatch({type:'StartWave',requestId:'start'});sim.step();
  const before=sim.snapshot().enemies;
  sim.dispatch({type:'UseAbility',ability:'freeze',requestId:'freeze'});sim.step();
  const after=sim.snapshot().enemies;
  expect(after[0].pathDistance).toBeGreaterThan(before[0].pathDistance);
  expect(after[1].pathDistance).toBe(before[1].pathDistance);
});
