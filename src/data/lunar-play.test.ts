import {test,expect} from 'vitest';
import {levels} from './campaign';
import {play,upgradedRun} from './playthrough';

test.each(Object.values(levels).slice(8))('mixed defence holds $id',level=>{
  const stage=level.stage!;
  const run=play(upgradedRun(level,stage-1,stage===9?stage:stage-1),'M',stage===9?['gatling','missile','pulse']:['gatling','missile','pulse','flame','railgun','laser'],stage*100+1);
  expect(run.completed,JSON.stringify(run.escapes)).toBe(level.waves.length);
  expect(run.phase).toBe('won');
},150000);
