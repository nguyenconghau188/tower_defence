import { expect, test } from 'vitest';
import { createPath, LANE_OFFSET } from '../sim/path';
import { createSimulation } from '../sim/simulation';
import { level1Config as level } from './level1';

test('lanes merge smoothly, stay single and reopen after the choke',()=>{
  const road=createPath(level.path,level.bendRadius,level.bottlenecks);
  expect([10.8,12,12.5,13,14.2].map(road.laneSpread)).toEqual([1,0,0,0,1]);
  expect([28,30,31.5,33,35].map(road.laneSpread)).toEqual([1,0,0,0,1]);
  let maxStep=0, maxError=0;
  for(let i=1;i<=road.length*100;i++){
    const d=i/100;
    const a=road.sample(d,-LANE_OFFSET).position,b=road.sample(d,LANE_OFFSET).position;
    maxError=Math.max(maxError,Math.abs(Math.hypot(a.x-b.x,a.z-b.z)-2*LANE_OFFSET*road.laneSpread(d)));
    for(const lane of [-LANE_OFFSET,LANE_OFFSET]){
      const prev=road.sample(d-.01,lane).position,p=road.sample(d,lane).position;
      maxStep=Math.max(maxStep,Math.hypot(p.x-prev.x,p.z-prev.z));
    }
  }
  expect(maxError).toBeLessThan(1e-6);
  expect(maxStep).toBeLessThan(.012);
});

test('opening stats hold for seven waves then rise every wave',()=>{
  for(const [i,wave] of level.waves.entries()){
    for(const key of ['healthScale','speedScale'] as const){
      if(i<7) expect(wave[key]).toBe(key==="healthScale"?1.5:1);
      else expect(wave[key]).toBeGreaterThan(level.waves[i-1][key]!);
    }
    for(const spawn of wave.spawns) {
      expect(Math.abs(spawn.lane??0)).toBe(spawn.boss||spawn.enemyType==='wasp'?0:LANE_OFFSET);
    }
  }
});

test('final swarm enters at different times and speeds, boss stays centred',()=>{
  const final=level.waves.at(-1)!;
  const boss=final.spawns.find(e=>e.boss)!;
  const [first,second]=final.spawns;
  expect(second.atTick).toBeGreaterThan(first.atTick);
  const sim=createSimulation({...level,waves:[{...final,spawns:[first,{...boss,atTick:0},second]}]},1);
  sim.dispatch({type:'StartWave',requestId:'start'});
  sim.step();
  const [a,lord]=sim.snapshot().enemies;
  const swarm=level.enemies.find(e=>e.type==='swarm')!;
  expect(a.maxHp).toBe(Math.round(swarm.maxHp*5*1.5));
  for(let i=0;i<second.atTick;i++) sim.step();
  const b=sim.snapshot().enemies[2];
  for(const e of [a,b]){
    const ratio=e.pathDistance*30/(swarm.speed*1.24);
    expect(ratio).toBeGreaterThanOrEqual(.86);
    expect(ratio).toBeLessThanOrEqual(1.14);
  }
  expect(b.pathDistance).not.toBeCloseTo(a.pathDistance,5);
  expect(lord.maxHp).toBe(43563);
  expect(lord.position.z).toBe(level.path[0].z);
});

test('faster ground units wait at each merge and resume their lanes afterwards',()=>{
  for(const center of [12.5,31.5]){
    const sim=createSimulation({...level,waves:[{spawns:[
      {atTick:0,enemyType:'beast',lane:LANE_OFFSET},
      {atTick:Math.round((center-2)*20),enemyType:'runner',lane:-LANE_OFFSET}
    ]}]},1);
    sim.dispatch({type:'StartWave',requestId:'merge'});
    let queued=false,passed=false;
    for(let i=0;i<1500;i++){
      sim.step();
      const [front,back]=sim.snapshot().enemies;
      if(!back) continue;
      if(Math.abs(back.pathDistance-center)<.45){
        expect(front.pathDistance-back.pathDistance).toBeGreaterThan(.56);
        queued=true;
      }
      if(back.pathDistance>center+3.5){
        passed=true;
        break;
      }
    }
    expect(queued && passed).toBe(true);
  }
});
