import {getTowerLockInfo} from './introductions';
import {queryBuild} from '../sim/grid';
import {expect,test} from 'vitest';
import {campaignWaveCount,stages} from '../sim/stages';
import {createSimulation} from '../sim/simulation';
import {bosses} from '../sim/tactics';
import {levels} from './campaign';

test('each stage has its own wave schedule and retains its bosses',()=>{
  expect(stages.map(campaignWaveCount)).toEqual([24,26,28,30,27,29,28,30,26,31,27,32,29,33,35]);
  expect(stages.slice(4).map(n=>levels[n].waves.flatMap(w=>w.spawns).filter(e=>e.boss).length))
    .toEqual([3,8,8,9,9,9,9,9,9,9,9]);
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

test('new tower buttons stay in order and only appear at their campaign milestone',()=>{
  const order=['gatling','tank','missile','pulse','flame','railgun','laser','lance'];
  for(const stage of stages){
    const count=[4,4,4,4,4,5,5,6,6,7,7,8,8,8,8][stage-1];
    expect(levels[stage].towers.map(t=>t.type)).toEqual(order.slice(0,count));
    const level=levels[stage];
    const initial=createSimulation(level,stage).snapshot();
    expect(level.towers.map(t=>t.unlockWave)).toEqual([1,1,6,4,10,13,16,19].slice(0,count));
    if(stage<12) expect(getTowerLockInfo(level,initial,'lance').unlocked).toBe(false);
    const cell=Array.from({length:level.grid.width*level.grid.depth},(_,i)=>({
      x:i%level.grid.width,z:Math.floor(i/level.grid.width)
    })).find(c=>queryBuild(level,initial,'gatling',c).verdict.accepted)!;
    for(const tower of level.towers){
      const {type,unlockWave}=tower;
      expect(getTowerLockInfo(level,initial,type).unlocked).toBe(unlockWave===1);
      if(unlockWave===1) continue;
      const before={...initial,phase:'combat' as const,wave:{...initial.wave,current:unlockWave-1}};
      const ready={...initial,phase:'intermission' as const,wave:{...initial.wave,completed:unlockWave-1}};
      expect(queryBuild(level,before,type,cell).verdict).toEqual({accepted:false,reason:'LOCKED'});
      expect(getTowerLockInfo(level,ready,type).unlocked).toBe(true);
      expect(queryBuild(level,ready,type,cell).verdict.accepted).toBe(true);
    }
  }
});

test('every lunar platform has a distinctive footprint with unbuildable cutouts',()=>{
  const sizes=new Set<string>();
  for(const stage of stages.slice(4)){
    const level=levels[stage],{width,depth,cutouts}=level.grid;
    expect(width<=40 && depth<=30).toBe(true);
    sizes.add(width+'x'+depth);
    expect(cutouts!.length).toBeGreaterThan(0);
    const state=createSimulation(level,stage).snapshot();
    for(const cell of cutouts!){
      expect(queryBuild(level,state,'gatling',cell).verdict).toMatchObject({reason:'OUT_OF_BOUNDS'});
    }
  }
  expect(sizes.size).toBe(11);
});
