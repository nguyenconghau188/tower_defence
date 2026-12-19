import {expect,test} from 'vitest';
import {campaignWaveCount,stages} from '../sim/stages';
import {createSimulation} from '../sim/simulation';
import {bosses} from '../sim/tactics';
import {levels} from './campaign';

test('each stage has its own wave schedule and retains its bosses',()=>{
  expect(stages.map(campaignWaveCount)).toEqual([24,26,28,30,30,29,28,30]);
  expect(stages.slice(4).map(n=>levels[n].waves.flatMap(w=>w.spawns).filter(e=>e.boss).length))
    .toEqual([3,8,8,9]);
  for(const stage of stages){
    expect(levels[stage].stage).toBe(stage);
    for(const tower of levels[stage].towers){
      expect(tower.levels.map(level=>level.stats.deployTicks)).toEqual([90,240,390,540]);
    }
    expect(levels[stage].waves).toHaveLength(campaignWaveCount(stage));
    expect(levels[stage].waves.at(-1)!.spawns.some(e=>e.boss)).toBe(true);
  }
});

test.each(stages)('stage %i reduces only finale and queen armor once, preserving HP',stage=>{
  const level=levels[stage];
  for(const [index,wave] of level.waves.entries()){
    const finale=index===level.waves.length-1;
    for(const spawn of wave.spawns){
      if(!spawn.boss) continue;
      // Keep a following wave for mid-stage encounters so they are not treated as finales.
      const encounter={...wave,spawns:[{...spawn,atTick:0}]};
      const sim=createSimulation({...level,waves:finale?[encounter]:[encounter,level.waves[index+1]]},stage);
      sim.dispatch({type:'StartWave',requestId:'boss'});
      sim.step();
      const enemy=sim.snapshot().enemies[0];
      const base=bosses[spawn.boss];
      const hp=Math.round(base.hp*(wave.bossHealthScale??wave.healthScale??1));
      expect(enemy).toMatchObject({boss:spawn.boss,hp,maxHp:hp});
      expect(enemy.armor).toBeCloseTo(base.armor*(finale || spawn.boss==='queen' ? .8 : 1));
    }
  }
});
