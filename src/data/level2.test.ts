import { level1Config } from './level1';
import { expect,test } from 'vitest';
import { mkdirSync,writeFileSync } from 'node:fs';
import { validateConfig } from '../sim/config';
import { level2Config as level } from './level2';
import { play } from './playthrough';

test('Blue Canyon has 32 waves and a valid separate layout',()=>{
  validateConfig(level);
  expect(level.waves).toHaveLength(32);
  expect(level.waves[31].spawns.some(s=>s.boss==='guardian')).toBe(true);
  expect(level.towers.map(t=>[t.type,t.unlockWave])).toEqual(level1Config.towers.map(t=>[t.type,t.unlockWave]));
});
test('mixed defences can clear Blue Canyon in 20–30 active minutes',()=>{
  const runs=[play(level,'C',['gatling','missile','pulse','flame','railgun','laser'],201),
    play(level,'D',['gatling','tank','missile','pulse','railgun','laser'],202)];
  mkdirSync('plan/evidence/level2',{recursive:true});
  writeFileSync('plan/evidence/level2/playthroughs.json',JSON.stringify(runs,null,2));
  for(const run of runs){
    expect(run.phase).toBe('won');
    expect(run.completed).toBe(32);
    expect(run.activeMinutes).toBeGreaterThanOrEqual(20);
    expect(run.activeMinutes).toBeLessThanOrEqual(30);
  }
},120000);
