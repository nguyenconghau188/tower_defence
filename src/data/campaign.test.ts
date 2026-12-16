import {expect,test} from 'vitest';
import {campaignWaveCount,stages} from '../sim/stages';
import {levels} from './campaign';

test('each campaign stage has two more waves from 24 up to the cap of 40',()=>{
  expect(Array.from({length:11},(_,i)=>campaignWaveCount(i+1)))
    .toEqual([24,26,28,30,32,34,36,38,40,40,40]);
  for(const stage of stages){
    expect(levels[stage].stage).toBe(stage);
    expect(levels[stage].waves).toHaveLength(campaignWaveCount(stage));
    expect(levels[stage].waves.at(-1)!.spawns.some(e=>e.boss)).toBe(true);
  }
});
