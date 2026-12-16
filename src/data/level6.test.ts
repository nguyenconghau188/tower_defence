import {test,expect} from 'vitest';
import {level6Config as level} from './level6';
import {play,upgradedRun} from './playthrough';
import {createSimulation} from '../sim/simulation';
import {queryBuild} from '../sim/grid';
import {greenhouseBeds,waspNest} from './greenhouse';
import {createPath,flightPath} from '../sim/path';

test('one spiral wraps the central greenhouse and wasps take a shortcut from the opposite edge',()=>{
  expect(level.secondaryPath).toBeUndefined();
  expect(level.mergeDistance).toBeUndefined();
  expect(level.waves.every(w=>w.spawns.every(e=>!e.secondary))).toBe(true);
  const road=createPath(level.path,level.bendRadius),air=flightPath(level)!;
  expect(level.path[0].x).toBe(.5);
  expect(air.sample(0).position.x).toBe(level.grid.width-.5);
  expect(air.length).toBeLessThan(road.length/4);
  expect(road.sample(road.length).position).toEqual({x:11.5,z:6.5});
  expect(air.sample(air.length).position.x).toBeCloseTo(11.5);
  expect(air.sample(air.length).position.z).toBeCloseTo(6.5);
  expect(level.waves).toHaveLength(34);
  expect(level.waves.at(-1)!.spawns.filter(e=>e.boss).map(e=>e.boss)).toEqual(['matriarch','queen']);
});
test('the beds and nest block construction but a tank fits between both coils',()=>{
  const state=createSimulation(level,605).snapshot();
  for(const cell of [...greenhouseBeds,waspNest]){
    expect(queryBuild(level,state,'gatling',cell).verdict).toEqual({accepted:false,reason:'BLOCKED_CELL'});
  }
  expect(queryBuild(level,state,'tank',{x:14,z:2}).verdict.accepted).toBe(true);
  expect(level.waves.findIndex(w=>w.spawns.some(e=>e.enemyType==='wasp'))).toBe(2);
});
test('the Matriarch summons runners on the outer coil',()=>{
  const sim=createSimulation({...level,waves:[level.waves.at(-1)!]},603);
  sim.dispatch({type:'StartWave',requestId:'final'});
  for(let i=0;i<190;i++) sim.step();
  const runners=sim.snapshot().enemies.filter(e=>e.enemyType==='runner');
  expect(runners).toHaveLength(2);
  for(const e of runners){
    expect(e.secondary).toBeFalsy();
    expect(Math.abs(e.position.z-1.5)).toBeLessThan(.5);
  }
});
test('mixed defence holds the greenhouse',()=>{
  const run=play(upgradedRun(level,5,6),'I',['gatling','missile','pulse','flame','railgun','laser'],601);
  expect(run.completed).toBe(34);
  expect(run.phase).toBe('won');
},120000);
test('ground-only defence loses to the airborne waves',()=>{
  expect(play(level,'J',['tank','pulse','flame','railgun'],602).phase).toBe('lost');
},120000);

test('low gravity starts on the configured tick in the greenhouse',()=>{
  const wave=level.waves[3];
  const sim=createSimulation({...level,waves:[wave]},604);
  sim.dispatch({type:'StartWave',requestId:'gravity'});
  for(let i=0;i<wave.gravityTick!;i++) sim.step();
  expect(sim.snapshot().gravityTicks).toBe(0);
  sim.step();
  expect(sim.snapshot().gravityTicks).toBe(300);
});
