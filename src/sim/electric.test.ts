import {expect,it} from 'vitest';
import {prototypeConfig} from '../data/prototype';
import {allTowers} from '../data/towers';
import {createSimulation} from './simulation';
import {specialize} from './tactics';
import {LANE_OFFSET} from './path';

it('fires one volley across both lanes after upgrading',()=>{
  const sim=createSimulation({...prototypeConfig,towers:allTowers,startingMoney:3000,
    path:[{x:2.5,z:3.5},{x:11.5,z:3.5}],grid:{...prototypeConfig.grid,pathCells:prototypeConfig.grid.pathCells.slice(2)},
    waves:[{spawns:[LANE_OFFSET,-LANE_OFFSET].map(lane=>({atTick:0,lane,enemyType:'swarm' as const}))}]},17);
  sim.dispatch({type:'BuildTower',towerType:'railgun',cell:{x:1,z:3},requestId:'build'});
  sim.step();
  const id=sim.snapshot().towers[0].id;
  sim.dispatch({type:'UpgradeTower',towerId:id,requestId:'upgrade'});
  sim.dispatch({type:'StartWave',requestId:'start'});
  sim.step();
  expect(sim.snapshot().towers[0].level).toBe(2);
  const shots=sim.drainEvents().filter(e=>e.type==='ShotFired');
  expect(shots).toHaveLength(1);
  expect(shots[0].arcs).toHaveLength(2);
  expect(sim.snapshot().enemies).toHaveLength(0);
});

it('extends reach without changing the weapon',()=>{
  const stats=allTowers.find(t=>t.type==='railgun')!.levels[2].stats;
  const reach=specialize(stats,'railgun','reach');
  expect(reach.range).toBeCloseTo(stats.range+1);
  expect(reach.weapon).toEqual(stats.weapon);
});

it('keeps arcs on moving enemies between volleys without applying extra damage',()=>{
  const sim=createSimulation({...prototypeConfig,towers:allTowers,
    enemies:prototypeConfig.enemies.map(e=>({...e,maxHp:500})),
    waves:[{spawns:[{atTick:0,enemyType:'swarm'}]}]},17);
  sim.dispatch({type:'BuildTower',towerType:'railgun',cell:{x:1,z:2},requestId:'build'});
  sim.dispatch({type:'StartWave',requestId:'start'});
  sim.step();
  const first=sim.snapshot();
  expect(first.towers[0].electricEnds).toEqual([first.enemies[0].position]);
  for(let i=0;i<20;i++) sim.step();
  const next=sim.snapshot();
  expect(next.towers[0].electricEnds).toEqual([next.enemies[0].position]);
  expect(next.towers[0].electricEnds).not.toEqual(first.towers[0].electricEnds);
  expect(next.enemies[0].hp).toBe(first.enemies[0].hp);
  expect(sim.drainEvents().filter(e=>e.type==='ShotFired')).toHaveLength(1);
});
