import {test,expect} from 'vitest';
import {level4Config as level} from './level4';
import {validateConfig} from '../sim/config';
import {play,upgradedRun} from './playthrough';
import {roadCells} from './level1';
import {createPath} from '../sim/path';
import {splitEnemy,spawnEnemy} from '../sim/enemies';

test('two independent corridors lead to one reactor',()=>{
  validateConfig(level);
  const paths=[level.path,level.secondaryPath!].map(p=>roadCells(p.map(({x,z})=>({x:x-.5,z:z-.5}))));
  expect(paths[0].filter(a=>paths[1].some(b=>b.x===a.x && b.z===a.z))).toEqual([{x:12,z:6}]);
  expect(level.waves).toHaveLength(30);
  expect(level.waves[0].healthScale).toBeCloseTo(1.5*1.2**3);
  for(const wave of level.waves){
    expect(wave.spawns.some(e=>e.secondary)).toBe(true);
    expect(wave.spawns.some(e=>!e.secondary && e.enemyType!=='wasp')).toBe(true);
  }
  expect(level.waves.at(-1)!.spawns[0]).toMatchObject({boss:'breaker',secondary:true});
});
test('mother releases four children on her own corridor',()=>{
  const path=createPath(level.secondaryPath!,level.bendRadius);
  const def=level.enemies.find(e=>e.type==='splitter')!;
  const child=level.enemies.find(e=>e.type==='swarm')!;
  const mom={...spawnEnemy(def,1,path,.33),hp:0,secondary:true,pathDistance:10};
  let id=2;
  const children=splitEnemy(mom,def,child,()=>id++,path);
  expect(children).toHaveLength(4);
  expect(children.every(e=>e.secondary && e.position.x>15 && e.bounty===0)).toBe(true);
});
test('defend the reactor through the breach',()=>{
  const result=play(upgradedRun(level,3,5),'G',['gatling','missile','pulse','flame','railgun','laser'],401);
  console.log(result.phase,result.completed,result.durability,result.escapes,result.activeMinutes);
  expect(result.phase).toBe('won');
},120000);
