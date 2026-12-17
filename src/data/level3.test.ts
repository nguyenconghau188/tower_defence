import {expect,test} from 'vitest';
import {level3Config as level} from './level3';
import {level1Config} from './level1';
import {validateConfig} from '../sim/config';
import {createSimulation} from '../sim/simulation';
import {play,upgradedRun} from './playthrough';

test('Phobos keeps the unlocks and has a unique 28-wave route',()=>{
  validateConfig(level);
  expect(level.towers).toEqual(level1Config.towers);
  expect(level.waves).toHaveLength(28);
  expect(level.path).not.toEqual(level1Config.path);
  expect(level.waves.at(-1)!.spawns.some(e=>e.boss==='matriarch')).toBe(true);
});
test('gravity accelerates ground units for ten seconds only',()=>{
  const run=(gravityTick?:number)=>{
    const sim=createSimulation({...level,waves:[{gravityTick,spawns:[
      {enemyType:'beast',atTick:0},{enemyType:'wasp',atTick:0}
    ]}]},1);
    sim.dispatch({type:'StartWave',requestId:'gravity'});
    for(let i=0;i<300;i++) sim.step();
    const snapshot=sim.snapshot();
    sim.step();
    expect(sim.snapshot().gravityTicks).toBe(0);
    return snapshot;
  };
  const a=run(0),b=run();
  expect(a.gravityTicks).toBe(1);
  expect(a.enemies[0].pathDistance).toBeCloseTo(b.enemies[0].pathDistance*1.25);
  expect(a.enemies[1].pathDistance).toBeCloseTo(b.enemies[1].pathDistance);
});
test('matriarch releases two runners at her position after 6 seconds',()=>{
  const sim=createSimulation({...level,waves:[{spawns:[{enemyType:'beast',boss:'matriarch',atTick:0}]}]},1);
  sim.dispatch({type:'StartWave',requestId:'brood'});
  for(let i=0;i<180;i++) sim.step();
  expect(sim.snapshot().enemies).toHaveLength(1);
  const mother=sim.snapshot().enemies[0];
  expect(mother.pathDistance).toBeCloseTo(.94*.7*6);
  expect(mother.armor).toBeCloseTo(16*1.2*.8);
  sim.step();
  const runners=sim.snapshot().enemies.filter(e=>e.enemyType==='runner');
  expect(runners).toHaveLength(2);
  for(const runner of runners){
    expect(runner.pathDistance).toBeCloseTo(mother.pathDistance-.8);
    expect(runner.bounty).toBe(0);
  }
});
test('mixed defenses can complete Phobos',()=>{
  // First formation spends six stars. The second uses two more from replays.
  const runs=[play(upgradedRun(level,1,5),'E',['gatling','missile','pulse','flame','railgun','laser'],301),
    play(upgradedRun(level,1,7),'F',['gatling','missile','pulse','railgun','laser'],302)];
  for(const r of runs) console.log(r.name,r.phase,r.activeMinutes,r.escapes,r.durability);
  for(const r of runs) expect(r.completed).toBe(28);
},120000);
