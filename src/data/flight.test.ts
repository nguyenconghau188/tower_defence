import { expect,test } from 'vitest';
import { flightPath } from '../sim/path';
import { createSimulation } from '../sim/simulation';
import { selectTarget } from '../sim/targeting';
import { level1Config as level } from './level1';

test('the queen, her escorts and normal flyers share the marked arc from the air gate',()=>{
  const flight=flightPath(level)!;
  const {start,arc}=level.flight!,end=level.path.at(-1)!;
  expect(start).not.toEqual(level.path[0]);
  expect(flight.sample(0).position).toEqual(start);
  expect(flight.sample(flight.length).position.x).toBeCloseTo(end.x);
  expect(flight.sample(flight.length).position.z).toBeCloseTo(end.z);
  const sim=createSimulation({...level,waves:[{spawns:[
    {enemyType:'wasp',boss:'queen',atTick:0},
    {enemyType:'wasp',atTick:0},
    {enemyType:'swarm',atTick:0}
  ]}]},1);
  sim.dispatch({type:'StartWave',requestId:'fly'});
  for(let i=0;i<152;i++) sim.step();
  const enemies=sim.snapshot().enemies;
  const flyers=enemies.filter(e=>e.enemyType==='wasp');
  expect(flyers).toHaveLength(4);
  for(const e of flyers){
    expect(e.lane).toBeUndefined();
    const t=(e.position.x-start.x)/(end.x-start.x);
    expect(e.position.z).toBeCloseTo(start.z+t*(end.z-start.z)+4*arc*t*(1-t),3);
  }
  const ground=enemies.find(e=>e.enemyType==='swarm')!;
  const air={...flyers[0],pathDistance:flight.length*.8};
  const first=selectTarget([{...ground,pathDistance:30},air],start,100,'gatling');
  expect(first?.id).toBe(air.id);
});
