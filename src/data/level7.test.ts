import {expect,test} from 'vitest';
import {level7Config as level} from './level7';
import {createSimulation} from '../sim/simulation';
import {play,upgradedRun} from './playthrough';

test('the relay finale starts with the Guardian shielding the escort but not the Hunter',()=>{
  expect(level.waves).toHaveLength(28);
  const sim=createSimulation({...level,waves:[level.waves.at(-1)!]},701);
  sim.dispatch({type:'StartWave',requestId:'final'});
  for(let i=0;i<100;i++) sim.step();
  const {enemies}=sim.snapshot();
  expect(enemies.find(e=>e.enemyType==='armored')?.shielded).toBe(true);
  expect(enemies.some(e=>e.boss==='hunter' && !e.shielded)).toBe(true);
});
test('mixed defence keeps the relay online',()=>{
  const run=play(upgradedRun(level,6,7),'K',['gatling','missile','pulse','flame','railgun','laser'],702);
  console.log(run.phase,run.completed,run.durability,run.escapes,run.activeMinutes);
  expect(run.completed).toBe(28);
  expect(run.phase).toBe('won');
},120000);
test('air waves break a ground-only defence',()=>{
  expect(play(level,'L',['tank','pulse','flame','railgun'],703).phase).toBe('lost');
},120000);
