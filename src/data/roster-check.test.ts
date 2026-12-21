import {test,expect} from 'vitest';
import {levels} from './campaign';
import {play} from './playthrough';

test('a fresh profile can win with the starting roster and no permanent upgrades',()=>{
  const run=play(levels[1],'A',['gatling','missile','pulse'],101);
  expect(run.phase).toBe('won');
},120000);
