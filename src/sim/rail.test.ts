import {expect,it} from 'vitest';
import {prototypeConfig} from '../data/prototype';
import {allTowers} from '../data/towers';
import {railTrack,type RailSetting} from './rail';
import {createSimulation} from './simulation';
import {specialize} from './tactics';
import {LANE_OFFSET} from './path';

it.each([
  ['up',0,1],['right',1,0],['down',0,-1],['left',-1,0],
] as const)('locks the barrel %s with lanes relative to the barrel',(direction,x,z)=>{
  const left=railTrack({x:0,z:0},{direction,lane:'left'},4);
  const right=railTrack({x:0,z:0},{direction,lane:'right'},4);
  expect(left.heading).toEqual({x,z});
  expect(left.origin.x).toBeCloseTo(-z*LANE_OFFSET);
  expect(left.origin.z).toBeCloseTo(x*LANE_OFFSET);
  expect(right.origin.x).toBeCloseTo(-left.origin.x);
  expect(right.origin.z).toBeCloseTo(-left.origin.z);
  expect(right.end.x).toBeCloseTo(right.origin.x+4*x);
  expect(right.end.z).toBeCloseTo(right.origin.z+4*z);
});

function encounter(rail:RailSetting){
  const sim=createSimulation({...prototypeConfig,towers:allTowers,startingMoney:3000,
    path:[{x:2.5,z:3.5},{x:11.5,z:3.5}],grid:{...prototypeConfig.grid,pathCells:prototypeConfig.grid.pathCells.slice(2)},
    waves:[{spawns:[LANE_OFFSET,-LANE_OFFSET].map(lane=>({atTick:0,lane,enemyType:'swarm' as const}))}]},17);
  sim.dispatch({type:'BuildTower',towerType:'railgun',cell:{x:1,z:3},rail,requestId:'build'});
  sim.step();
  const id=sim.snapshot().towers[0].id;
  sim.dispatch({type:'UpgradeTower',towerId:id,requestId:'upgrade'});
  sim.dispatch({type:'StartWave',requestId:'start'});
  sim.step();
  expect(sim.snapshot().towers[0]).toMatchObject({level:2,rail});
  return sim;
}

it.each(['left','right'] as const)('only hits the chosen %s lane after upgrading',lane=>{
  const sim=encounter({direction:'right',lane});
  const survivors=sim.snapshot().enemies;
  expect(survivors).toHaveLength(1);
  expect(survivors[0].lane).toBe(lane==='left'?-LANE_OFFSET:LANE_OFFSET);
  const shot=sim.drainEvents().find(e=>e.type==='ShotFired')!;
  if(shot.type!=='ShotFired') throw Error('Expected a shot');
  expect(shot.from.z).toBe(shot.impactPoint.z);
  expect(shot.impactPoint.x).toBeGreaterThan(shot.from.x);
});
it('does not rotate towards enemies behind or beside the tower',()=>{
  for(const direction of ['left','up','down'] as const){
    const sim=encounter({direction,lane:'right'});
    expect(sim.drainEvents().some(e=>e.type==='ShotFired')).toBe(false);
    expect(sim.snapshot().towers[0].targetId).toBeNull();
  }
});
it('extends reach by one without widening the beam',()=>{
  const stats=allTowers.find(t=>t.type==='railgun')!.levels[2].stats;
  const reach=specialize(stats,'railgun','reach');
  expect(reach.range).toBeCloseTo(stats.range+1);
  expect(reach.weapon).toEqual(stats.weapon);
});
