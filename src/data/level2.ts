import type { GameConfig } from '../sim/config';
import { detachedReadonly, type EnemyType, type Boss } from '../sim/types';
import { flashRunners, buildWave, level1Config, roadCells } from './level1';

const shared=[[11,6],[15,6],[15,10],[19,10],[19,5],[17,5],[17,2],[21,2],[21,7],[23,7]];
const approach=[[0,10],[4,10],[4,7],[8,7],[8,10],[11,10]];
const cells=(points:number[][])=>points.map(([x,z])=>({x,z}));
const route=cells([...approach,...shared]);
const south=cells([...approach.map(([x,z])=>[x,12-z]),...shared]);
const bothRoads=new Map([...roadCells(route),...roadCells(south)].map(c=>[c.x+','+c.z,c]));
const ridges = [
  [0,0],[0,1],[1,0],[1,1],[0,12],[0,13],[1,13],[2,13],
  [3,8],[7,12],[8,12],[8,13],[9,13],[7,3],[6,9],[9,6],
  [5,0],[6,0],[7,0],[13,8],[14,8],[14,7],[13,9],
  [12,0],[13,0],[16,12],[17,12],[18,12],[19,13],[18,8],[18,7],
  [22,0],[23,0],[23,1],[22,12],[23,12],[23,13],[22,13],
].map(([x,z])=>({x,z}));

// Each packet specifies species, count, start, interval and optional boss.
type Packet=[EnemyType,number,number,number,Boss?];
const swarm=(n:number,t=0,gap=7):Packet=>['swarm',n,t,gap];
const rush=(n:number,t=0,gap=10):Packet=>['runner',n,t,gap];
const air=(n:number,t:number):Packet=>['wasp',n,t,13];
const brood=(n:number,t:number):Packet=>['splitter',n,t,21];
const guard=(n:number,t=0):Packet=>['armored',n,t,29];
const brute=(n:number,t=0):Packet=>['beast',n,t,24];
const heal=(n:number,t:number):Packet=>['regenerator',n,t,23];
const shock=(n:number,t:number):Packet=>['electricResistant',n,t,15];
const boss=(name:Boss,t:number):Packet=>[
  name==='queen'?'wasp':(name==='lord'||name==='guardian')?'beast':'armored',1,t,1,name
];
const groups:Packet[][]=[
  // First hairpin: rushes catch the slower front line.
  [swarm(12),rush(5,103)],
  [rush(7),swarm(14,70),rush(4,190)],
  [brute(3),swarm(19,46),rush(6,202)],
  [swarm(12),air(4,75),rush(9,145)],
  [brood(5,0),rush(10,83),swarm(13,191)],
  [guard(3),swarm(19,55),rush(9,217)],
  [air(5,0),brute(6,64),rush(12,190)],
  [shock(7,0),brood(6,95),swarm(17,208)],
  [guard(4),rush(12,70),air(6,158),swarm(16,241)],
  [brute(5),boss('scorpion',118),rush(14,156),brood(5,283)],
  // Break up the ground columns with staggered flights.
  [rush(12),air(7,84),rush(13,193),air(4,292)],
  [heal(6,0),swarm(20,104),shock(8,252)],
  [guard(5),rush(16,86),brood(8,235)],
  [swarm(24),air(8,120),brute(8,216)],
  [shock(10,0),heal(7,122),rush(14,273)],
  [brood(9,0),air(6,100),swarm(26,206),rush(7,368)],
  [guard(7),brute(6,140),rush(15,265)],
  [swarm(26),shock(11,114),air(8,226),rush(15,310)],
  [heal(8,0),brood(9,130),guard(5,268),swarm(12,362)],
  [air(8,0),rush(15,80),boss('queen',179),shock(10,207),air(8,355)],
  // Late rushes hit both ends of the defensive line.
  [rush(19),brood(10,122),swarm(24,280)],
  [guard(8),air(9,92),heal(8,210),rush(13,366)],
  [brute(9),swarm(28,99),shock(13,257),air(6,401)],
  [brood(11,0),rush(15,96),air(8,215),swarm(28,312)],
  [guard(7),heal(9,102),shock(10,256),brute(7,377)],
  [air(10,0),rush(19,66),air(9,225),rush(16,326,8)],
  [swarm(30),brood(10,145),brute(8,310),rush(10,428)],
  [guard(9),shock(10,109),heal(9,223),air(10,372),rush(9,461)],
  [brute(10),brood(10,129),swarm(28,259),air(9,389),rush(12,466)],
  [guard(8),boss('guardian',136),rush(17,193),heal(8,339),shock(10,457)],
  [air(11,0),boss('queen',125),rush(18,64),swarm(32,183),brood(10,340),air(10,478)],
  [guard(12),rush(18,68),shock(12,160),boss('guardian',262),brute(6,269),air(12,292),
    brood(11,360),heal(9,464),swarm(30,572,5)],
];
export const level2Config:GameConfig=detachedReadonly({
  ...level1Config,id:'level-2-blue-canyon',stage:2,
  grid:{...level1Config.grid,pathCells:[...bothRoads.values()],blockedCells:ridges},
  path:route.map(({x,z})=>({x:x+.5,z:z+.5})),
  secondaryPath:south.map(({x,z})=>({x:x+.5,z:z+.5})),
  mergeDistance:21,
  bottlenecks:[{center:23,length:1.2,taper:.56},{center:31,length:1.2,taper:.55},
    {center:35.5,length:1.5,taper:.85}],
  flight:{start:{x:-.32,z:6.35},arc:4.4},
  enemies:[...level1Config.enemies,{type:'burrower',maxHp:185,speed:1.85,bounty:14,leakDamage:2}],
  startingMoney:360,
  waves:groups.map((packets,i)=>{
    const progress=i/31;
    const wave=buildWave(packets.map(([enemyType,count,startTick,intervalTicks,boss])=>
      ({enemyType,count,startTick,intervalTicks,boss})));
    const number=i+1;
    let ground=0,diggers=0;
    const spawns=flashRunners(wave.spawns,number,3).map(e=>{
      const atTick=Math.round(e.atTick*(1-.29*progress));
      if(e.enemyType==='wasp') return {...e,atTick};
      const secondary=ground++%2===1;
      const dig=number>=5 && (e.enemyType==='swarm'||e.enemyType==='runner') && diggers++%7===2;
      return {...e,atTick,secondary,enemyType:dig?'burrower' as const:e.enemyType};
    });
    return {
      spawns,
      ...([6,11,15,19,23,27,30,32].includes(number)?{stormTick:number>=30?540:240}:{}),
      healthScale:1+.7*progress+4.7*progress**2.5,
      speedScale:1.08+.29*progress,
    };
  }),
});
