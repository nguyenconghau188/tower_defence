import {test,expect} from 'vitest';
import {level5Config as level} from './level5';
import {createSimulation} from '../sim/simulation';
import {querySell} from '../sim/commands';
import {convoy,convoyLeg,rearDistance} from '../sim/convoy';
import {createPath} from '../sim/path';
import {play,upgradedRun} from './playthrough';

test('only a catch at the moving rear damages the convoy',()=>{
  const sim=createSimulation(level,1);
  expect(sim.snapshot().convoyRear).toBe(convoy.start);
  sim.dispatch({type:'StartWave',requestId:'start'});
  for(let i=0;i<600;i++){
    sim.step();
    const s=sim.snapshot();
    const hit=sim.drainEvents().find(e=>e.type==='EnemyEscaped');
    if(hit?.type==='EnemyEscaped'){
      expect(s.convoyRear!).toBeGreaterThan(convoy.start);
      expect(hit.position.x).toBeCloseTo(s.convoyRear!-.65+.5,0);
      expect(s.baseDurability).toBeLessThan(level.baseDurability);
      return;
    }
  }
  throw Error('no catch');
});
test('fresh ambushes stay behind the convoy and the lead rover finishes at the gate',()=>{
  expect(level.waves).toHaveLength(32);
  expect([11,12,22,23,32].map(convoyLeg)).toEqual([0,1,1,2,2]);
  expect(level.waves.at(-1)!.spawns.some(e=>e.boss==='hunter')).toBe(true);
  expect(level.waves[0].healthScale).toBeCloseTo(1.5*1.2**4);
  const length=createPath(level.path).length;
  for(let wave=1;wave<=level.waves.length;wave++){
    expect(rearDistance(length,level.waves.length,wave,0)-convoy.entries[convoyLeg(wave)]).toBeGreaterThan(9);
  }
  expect(rearDistance(length,level.waves.length,level.waves.length,convoy.travelTicks)+convoy.spacing*2).toBeCloseTo(length);
});
test('only sell during downtime to get the full build and upgrade cost',()=>{
  const sim=createSimulation(level,1);
  sim.dispatch({type:'BuildTower',towerType:'gatling',cell:{x:3,z:3},requestId:'build'});
  sim.step();
  const id=sim.snapshot().towers[0].id;
  sim.dispatch({type:'UpgradeTower',towerId:id,requestId:'up'});
  sim.step();
  const paid=level.startingMoney-sim.snapshot().money;
  expect(querySell(level,sim.snapshot(),id).refund).toBe(paid);
  sim.dispatch({type:'StartWave',requestId:'start'});
  sim.step();
  expect(querySell(level,sim.snapshot(),id).refund).toBeLessThan(paid);
});
test('escort convoy through three legs',()=>{
  const run=play(upgradedRun(level,4,6),'H',['gatling','missile','pulse','flame','railgun','laser'],501);
  console.log(run.phase,run.completed,run.durability,run.escapes,run.activeMinutes);
  expect(run.phase).toBe('won');
},120000);

test('clearing an ambush early does not teleport the convoy or trigger an early win',()=>{
  const sim=createSimulation({...level,waves:level.waves.map(()=>({spawns:[]}))},1);
  for(let i=1;i<=level.waves.length;i++){
    const start=sim.snapshot().convoyRear!;
    sim.dispatch({type:'StartWave',requestId:String(i)});
    sim.step();
    expect(sim.snapshot().phase).toBe('combat');
    expect(sim.snapshot().convoyRear!-start).toBeLessThan(.01);
    for(let t=1;t<convoy.travelTicks;t++) sim.step();
    expect(sim.snapshot().phase).toBe(i===level.waves.length?'won':'intermission');
    const rear=sim.snapshot().convoyRear;
    sim.step();
    expect(sim.snapshot().convoyRear).toBe(rear);
  }
  expect(sim.snapshot().convoyRear!+2*convoy.spacing).toBeCloseTo(createPath(level.path).length);
});
