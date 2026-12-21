import {expect,test} from 'vitest';
import {createSimulation} from '../sim/simulation';
import {flightPath} from '../sim/path';
import {stages} from '../sim/stages';
import {levels} from './campaign';
import {lunarLevels} from './lunar';

test('new roads fit the board and have unique layouts even after reflection or reversal',()=>{
  const layouts=new Set<string>();
  for(const stage of stages){
    const level=levels[stage];
    for(const path of [level.path,level.secondaryPath]){
      if(!path) continue;
      const lengths=path.slice(1).map((p,i)=>Math.hypot(p.x-path[i].x,p.z-path[i].z));
      if(stage>=9) expect(layouts.has(lengths.join(','))).toBe(false);
      layouts.add(lengths.join(','));
      layouts.add(lengths.reverse().join(','));
    }
  }
  for(const level of Object.values(lunarLevels)){
    const {grid,path}=level;
    const flight=flightPath(level)!;
    for(let i=0;i<=100;i++){
      const {x,z}=flight.sample(flight.length*i/100).position;
      expect(x>=0 && x<grid.width && z>=0 && z<grid.depth).toBe(true);
    }
    expect(grid.width).toBeLessThanOrEqual(40);
    expect(grid.depth).toBeLessThanOrEqual(30);
    let length=0;
    for(const [i,p] of path.slice(1).entries()){
      const dx=p.x-path[i].x,dz=p.z-path[i].z;
      expect(Math.abs(dx*dz)).toBe(0);
      length+=Math.abs(dx)+Math.abs(dz);
    }
    expect(grid.pathCells).toHaveLength(length+1);
    const cells=[...grid.pathCells,...grid.blockedCells];
    expect(new Set(cells.map(c=>c.x+','+c.z)).size).toBe(cells.length);
    expect(cells.every(c=>c.x>=0 && c.x<grid.width && c.z>=0 && c.z<grid.depth)).toBe(true);
  }
});

test('the Empress summons a pair of Flash Bugs every eight seconds without extra bounty',()=>{
  const sim=createSimulation({...levels[15],waves:[{spawns:[{enemyType:'beast',boss:'eclipse',atTick:0}]}]},15);
  sim.dispatch({type:'StartWave',requestId:'summons'});
  for(let tick=0;tick<=480;tick++){
    sim.step();
    if([239,240,479,480].includes(tick)){
      const bugs=sim.snapshot().enemies.filter(e=>e.enemyType==='flash');
      expect(bugs.length).toBe(2*Math.floor(tick/240));
      expect(bugs.every(e=>e.bounty===0)).toBe(true);
    }
  }
});
