import { level1Config } from './level1';
import { expect,test } from 'vitest';
import { mkdirSync,writeFileSync } from 'node:fs';
import { validateConfig } from '../sim/config';
import { level2Config as level } from './level2';
import { createSimulation } from '../sim/simulation';
import {play,upgradedRun} from './playthrough';

test('final boss loses 15% HP while the queen retains the 20% bonus',()=>{
  for (const i of [18,25]) {
    const wave=level.waves[i];
    const boss=wave.spawns.find(e=>e.boss)!;
    const sim=createSimulation({...level,waves:[{...wave,spawns:[{...boss,atTick:0}]}]},1);
    sim.dispatch({type:'StartWave',requestId:'guardian'});
    sim.step();
    const progress=i===25 ? 1 : 19.8/31;
    const oldHp=(i===25?6400:3100)*1.25*(1+.7*progress+4.7*progress**2.5);
    expect(sim.snapshot().enemies[0].maxHp).toBe(Math.round(oldHp*1.2*(i===25?0.85:1.2)));
  }
});
test('Blue Canyon has 26 waves and a valid separate layout',()=>{
  validateConfig(level);
  expect(level.waves).toHaveLength(26);
  expect(level.waves[25].spawns.some(s=>s.boss==='guardian')).toBe(true);
  expect(level.towers.map(t=>[t.type,t.unlockWave])).toEqual(level1Config.towers.map(t=>[t.type,t.unlockWave]));
});
test('mixed defences can clear Blue Canyon in 16–25 active minutes',()=>{
  const boosted=upgradedRun(level,1,2);
  const runs=[play(boosted,'C',['gatling','missile','pulse','flame','railgun','laser'],201),
    play(boosted,'D',['gatling','missile','pulse','railgun','laser'],202)];
  mkdirSync('plan/evidence/level2',{recursive:true});
  writeFileSync('plan/evidence/level2/playthroughs.json',JSON.stringify(runs,null,2));
  for(const run of runs){
    expect(run.phase).toBe('won');
    expect(run.completed).toBe(26);
    expect(run.activeMinutes).toBeGreaterThanOrEqual(16);
    expect(run.activeMinutes).toBeLessThanOrEqual(25);
  }
},120000);
