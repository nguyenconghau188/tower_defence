import {expect,test} from 'vitest';
import {level8Config as level} from './level8';
import {play,upgradedRun} from './playthrough';
import {createSimulation} from '../sim/simulation';
import {createPath} from '../sim/path';

test('both ice roads meet at the marker and share the route to the pumps',()=>{
  expect(level.path[0].z).toBe(level.grid.depth-.5);
  expect(level.secondaryPath![0].z).toBe(.5);
  const routes=[level.path,level.secondaryPath!].map(p=>createPath(p,level.bendRadius,level.bottlenecks));
  expect(routes[0].length).toBe(routes[1].length);
  expect(level.mergeDistance).toBe(22);
  for(const route of routes){
    expect(route.sample(22).position.x).toBeCloseTo(10.5,0);
    expect(route.sample(22).position.z).toBeCloseTo(6.5,0);
  }
  const pump=level.path.at(-1)!;
  const coil=level.path.slice(level.path.findIndex(p=>p.x===10.5 && p.z===6.5));
  expect(coil.some(p=>p.x>pump.x)).toBe(true);
  expect(coil.some(p=>p.z>pump.z)).toBe(true);
  expect(coil.some(p=>p.z<pump.z)).toBe(true);
  for(const distance of [level.mergeDistance!+1,routes[0].length]){
    expect(routes[0].sample(distance).position).toEqual(routes[1].sample(distance).position);
  }
  expect(level.waves.at(-1)!.spawns.filter(e=>e.boss).map(e=>e.boss)).toEqual(['guardian','queen']);
  for(const wave of level.waves){
    expect(new Set(wave.spawns.filter(e=>e.enemyType!=='wasp').map(e=>e.secondary))).toEqual(new Set([true,false]));
  }
});
test('the first ice storm lasts exactly ten seconds',()=>{
  const wave=level.waves[4];
  const sim=createSimulation({...level,waves:[wave]},800);
  sim.dispatch({type:'StartWave',requestId:'storm'});
  for(let i=0;i<wave.stormTick!;i++) sim.step();
  expect(sim.snapshot().stormTicks).toBe(0);
  sim.step();
  expect(sim.snapshot().stormTicks).toBe(300);
  for(let i=0;i<300;i++) sim.step();
  expect(sim.snapshot().stormTicks).toBe(0);
});
test('mixed defence holds Shackleton against both bosses',()=>{
  const run=play(upgradedRun(level,7,8),'M',['gatling','missile','pulse','flame','railgun','laser'],801);
  expect(run.completed).toBe(38);
  expect(run.builtTypes).toEqual(expect.arrayContaining(['gatling','missile','laser']));
  expect(run.phase).toBe('won');
},120000);
test('ground-only defence cannot hold the ice station',()=>{
  expect(play(upgradedRun(level,7,8),'N',['tank','pulse','flame','railgun'],802).phase).toBe('lost');
},120000);
