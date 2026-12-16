import {expect,it} from 'vitest';
import {level2Config as level} from '../data/level2';
import {level1Config} from '../data/level1';
import {createSimulation} from './simulation';
import {createPath} from './path';
import {damageEnemy,splashDamage} from './damage';
import {effectiveRange,shieldAllies} from './canyon';
import {selectTarget,lineTargets,coneTargets} from './targeting';
import {firePulse} from './weapons/pulse';
import type {GameConfig} from './config';

function begin(wave:GameConfig['waves'][number]){
  const sim=createSimulation({...level,waves:[wave]},42);
  sim.dispatch({type:'StartWave',requestId:'start'});
  sim.step();
  return sim;
}

it('has two separate approaches and identical lanes beyond the junction',()=>{
  const paths=[level.path,level.secondaryPath!].map(p=>createPath(p,level.bendRadius,level.bottlenecks));
  expect(paths[0].length).toBe(paths[1].length);
  expect(paths[0].sample(0)).not.toEqual(paths[1].sample(0));
  for(let d=level.mergeDistance!+1;d<=paths[0].length;d+=.5){
    for(const offset of [-.33,.33])expect(paths[0].sample(d,offset)).toEqual(paths[1].sample(d,offset));
  }
  for(const wave of level.waves){
    const ground=wave.spawns.filter(e=>e.enemyType!=='wasp');
    expect(ground.some(e=>e.secondary)).toBe(true);
    expect(ground.some(e=>!e.secondary)).toBe(true);
  }
  expect(level1Config.secondaryPath).toBeUndefined();
  expect(level1Config.waves.every(w=>w.stormTick===undefined)).toBe(true);
});

it('reduces actual range by 20% for 300 simulation ticks then restores it',()=>{
  const sim=begin({stormTick:3,spawns:[{enemyType:'armored',atTick:0}]});
  for(let i=0;i<306;i++){
    const s=sim.snapshot();
    expect(effectiveRange(4.5,s)).toBe(i>=3 && i<303 ? 3.6:4.5);
    sim.step();
  }
});

it('burrowers are untargetable only during their shortcut on either road',()=>{
  const sim=begin({spawns:[false,true].map(secondary=>({enemyType:'burrower',secondary,atTick:0}))});
  for(let i=0;i<110;i++)sim.step();
  const stats=level.towers.find(t=>t.type==='pulse')!.levels[0].stats;
  for(const e of sim.snapshot().enemies){
    expect(e.buried).toBe(true);
    expect(selectTarget([e],e.position,5,'gatling')).toBeNull();
    expect(lineTargets([e],e.position,e.direction,5)).toHaveLength(0);
    expect(coneTargets([e],e.position,e.direction,5,1)).toHaveLength(0);
    expect(firePulse([e],e.position,e.position,stats,{factor:.5,durationTicks:10},1)).toHaveLength(0);
    expect(splashDamage([e],e.position,1,200).hitEnemyIds).toHaveLength(0);
    expect(damageEnemy(e,100)).toBe(e);
  }
  for(let i=0;i<150;i++)sim.step();
  const [a,b]=sim.snapshot().enemies;
  expect(a.position.z).not.toBe(b.position.z);
  for(const e of [a,b]){
    expect(e.buried).toBe(false);
    expect(selectTarget([e],e.position,5,'gatling')).toBe(e);
  }
});

it('guardian protects nearby allies only until they leave or the guardian dies',()=>{
  const sim=begin({spawns:[{enemyType:'beast',boss:'guardian',atTick:0},{enemyType:'swarm',atTick:0},
    {enemyType:'swarm',secondary:true,atTick:0}]});
  const [boss,near,far]=sim.snapshot().enemies;
  expect(boss.shielded).toBeFalsy();
  expect(near.shielded).toBe(true);
  expect(far.shielded).toBeFalsy();
  expect(damageEnemy(near,20).hp).toBeCloseTo(near.hp-11);
  expect(shieldAllies([boss,{...near,position:far.position}])[1].shielded).toBe(false);
  expect(shieldAllies([near])[0].shielded).toBe(false);
});
