import { expect,it } from 'vitest';
import { prototypeConfig } from '../data/prototype';
import { allTowers } from '../data/towers';
import { allEnemies } from '../data/enemies';
import { level1Config } from '../data/level1';
import { createSimulation } from './simulation';
import { selectTarget } from './targeting';
import { specialize, bossPhase, earlyReward } from './tactics';

const config={...prototypeConfig,startingMoney:1000,towers:allTowers,enemies:allEnemies};

it('schedules unique bosses, summons airborne escorts and enters three lord phases',()=>{
  const waves=level1Config.waves.flatMap((w,i)=>w.spawns.filter(e=>e.boss).map(e=>[i+1,e.boss]));
  expect(waves).toEqual([[10,'scorpion'],[18,'queen'],[24,'lord']]);
  const sim=createSimulation({...config,waves:[{spawns:[
    {enemyType:'wasp',atTick:0,boss:'queen'}, {enemyType:'beast',atTick:0,boss:'lord'}
  ]}]},1);
  sim.dispatch({type:'StartWave',requestId:'start'});
  for(let i=0;i<151;i++)sim.step();
  const alive=sim.snapshot().enemies;
  expect(alive.filter(e=>e.enemyType==='wasp')).toHaveLength(3);
  const lord=alive.find(e=>e.boss==='lord')!;
  expect([1,.55,.2].map(f=>bossPhase({...lord,hp:lord.maxHp*f}))).toEqual([1,2,3]);
  expect(selectTarget(alive,{x:4,z:3},8,'gatling','strong')?.boss).toBe('lord');
  expect(selectTarget(alive,{x:4,z:3},8,'gatling','weak')?.boss).toBeUndefined();
});

it('applies freeze once, rejects a second cast and records amplified damage',()=>{
  const sim=createSimulation({...config,waves:[{spawns:[{enemyType:'beast',atTick:0}]}]},1);
  sim.dispatch({type:'BuildTower',requestId:'1',towerType:'gatling',cell:{x:1,z:2}});
  sim.dispatch({type:'StartWave',requestId:'2'});
  sim.dispatch({type:'UseAbility',requestId:'3',ability:'freeze'});
  sim.dispatch({type:'UseAbility',requestId:'4',ability:'surge'});
  sim.dispatch({type:'UseAbility',requestId:'5',ability:'freeze'});
  expect(sim.step().at(-1)).toMatchObject({accepted:false,reason:'LOCKED'});
  expect(sim.snapshot().towers[0].damageDealt).toBe(6);
  for(let i=1;i<90;i++)sim.step();
  expect(sim.snapshot().enemies[0].pathDistance).toBe(0);
  sim.step();
  expect(sim.snapshot().enemies[0].pathDistance).toBeGreaterThan(0);
});

it('locks one free specialization per level 3 tower and retains target priority',()=>{
  const sim=createSimulation(config,2);
  sim.dispatch({type:'BuildTower',requestId:'1',towerType:'tank',cell:{x:1,z:1}});
  sim.dispatch({type:'Specialize',requestId:'2',towerId:1,branch:'power'});
  sim.dispatch({type:'SetPriority',requestId:'3',towerId:1,priority:'strong'});
  for(const requestId of ['4','5'])sim.dispatch({type:'UpgradeTower',towerId:1,requestId});
  sim.dispatch({type:'Specialize',requestId:'6',towerId:1,branch:'reach'});
  sim.dispatch({type:'Specialize',requestId:'7',towerId:1,branch:'power'});
  expect(sim.step().map(r=>r.accepted)).toEqual([true,false,true,true,true,true,false]);
  expect(sim.snapshot().towers[0]).toMatchObject({priority:'strong',level:3,branch:'reach'});
  for(const def of allTowers){
    const base=def.levels[2].stats;
    const a=specialize(base,def.type,'power'),b=specialize(base,def.type,'reach');
    expect(a).not.toEqual(b);expect(a).not.toEqual(base);expect(b).not.toEqual(base);
  }
});
it('awards early calls only between waves and never twice',()=>{
  const sim=createSimulation({...config,id:level1Config.id,waves:[0,1].map(()=>({spawns:[{enemyType:'swarm' as const,atTick:0}]}))},2);
  sim.dispatch({type:'StartWave',manual:true,requestId:'1'});
  sim.step();
  for(let i=0;i<300&&sim.snapshot().phase==='combat';i++)sim.step();
  expect(sim.snapshot().money).toBe(1000);
  sim.dispatch({type:'StartWave',manual:true,requestId:'2'});
  sim.dispatch({type:'StartWave',manual:true,requestId:'3'});
  expect(sim.step().map(r=>r.accepted)).toEqual([true,false]);
  expect(sim.snapshot().money).toBe(1020);
  expect(earlyReward(300)).toBe(0);
});

it('strikes ground, air and bosses once, except flash bugs, with a 90s cooldown',()=>{
  const sim=createSimulation({...config,waves:[{spawns:[
    {enemyType:'beast',atTick:0},{enemyType:'wasp',atTick:0},
    {enemyType:'beast',boss:'lord',atTick:0},{enemyType:'flash',atTick:0}
  ]}]},1);
  sim.dispatch({type:'StartWave',requestId:'start'});
  sim.step();
  sim.dispatch({type:'UseAbility',requestId:'a',ability:'nuclear',cell:{x:0,z:3}});
  sim.dispatch({type:'UseAbility',requestId:'b',ability:'nuclear',cell:{x:0,z:3}});
  expect(sim.step().at(-1)).toMatchObject({accepted:false,reason:'LOCKED'});
  expect(sim.snapshot().abilities!.nuclear-sim.snapshot().tick).toBe(90*30);
  sim.step();
  expect(sim.snapshot().enemies).toHaveLength(4);
  for(const e of sim.snapshot().enemies)
    expect(e.hp/e.maxHp).toBeCloseTo(e.boss ? .85 : e.enemyType==='flash' ? 1 : .4);
});

it('rejects invalid strike cells and leaves enemies outside the three-tile radius untouched',()=>{
  const sim=createSimulation({...config,waves:[{spawns:[{enemyType:'beast',atTick:0}]}]},1);
  sim.dispatch({type:'StartWave',requestId:'start'});
  sim.step();
  sim.dispatch({type:'UseAbility',requestId:'a',ability:'nuclear',cell:{x:-1,z:3}});
  expect(sim.step().at(-1)).toMatchObject({accepted:false,reason:'OUT_OF_BOUNDS'});
  expect(sim.snapshot().abilities?.nuclear).toBe(0);
  sim.dispatch({type:'UseAbility',requestId:'b',ability:'nuclear',cell:{x:4,z:3}});
  expect(sim.step().at(-1)).toMatchObject({accepted:true});
  const e=sim.snapshot().enemies[0];
  expect(e.hp).toBe(e.maxHp);
  expect(sim.snapshot().strikeCenter).toEqual({x:4.5,z:3.5});
});
