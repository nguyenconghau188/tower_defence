import type {GameConfig} from '../sim/config';
import {detachedReadonly,type EnemyType} from '../sim/types';
import {buildWave,flashRunners,level1Config,roadCells,waveHealth} from './level1';

const route=[[0,2],[21,2],[21,7],[2,7],[2,11],[23,11]].map(([x,z])=>({x,z}));
const rocks=[[0,0],[1,0],[7,0],[8,0],[16,0],[22,0],[23,0],[23,1],
  [0,4],[1,4],[0,5],[5,5],[9,4],[10,4],[14,5],[15,5],[23,5],[23,6],
  [0,9],[6,9],[12,9],[17,9],[18,9],[22,9],[23,9],[23,10],
  [0,13],[1,13],[7,13],[8,13],[15,13],[20,13],[22,12],[23,12],[23,13]];
const pack=(enemyType:EnemyType,intervalTicks:number)=>(count:number,startTick=0)=>({enemyType,count,startTick,intervalTicks});
const bugs=pack('swarm',8),dash=pack('runner',12),heavy=pack('beast',26),armor=pack('armored',31);
const heal=pack('regenerator',22),split=pack('splitter',23),shell=pack('electricResistant',16);
const elite=(boss:'scorpion'|'hunter',tick:number)=>({...pack(boss==='scorpion'?'armored':'beast',1)(1,tick),boss});
const waves=[
  // Leg 1 · waves 1–11
  [bugs(16),dash(5,107)],
  [dash(8),bugs(18,92)],
  [heavy(3),bugs(17,58),dash(7,165)],
  [bugs(22),dash(12,113),heavy(3,219)],
  [split(5),bugs(20,75),dash(9,202)],
  [heavy(6),dash(10,90),bugs(20,195)],
  [armor(2),split(6,65),dash(13,170)],
  [bugs(26),heavy(6,102),split(5,221)],
  [dash(14),armor(3,104),bugs(20,194)],
  [split(7),heavy(6,117),dash(12,246)],
  [elite('scorpion',0),heavy(7,25),bugs(25,123),dash(11,268)],
  // Leg 2 · waves 12–22
  [bugs(23),dash(12,122),split(6,241)],
  [heavy(8),shell(10,129),bugs(24,244)],
  [split(9),dash(16,117),heal(7,256)],
  [armor(4),heavy(8,108),dash(16,261)],
  [shell(14),bugs(26,102),split(10,245)],
  [heal(10),armor(5,145),dash(19,256)],
  [bugs(34),heavy(11,133),split(10,315)],
  [shell(16),split(11,138),dash(18,297)],
  [heavy(11),heal(10,159),bugs(32,303)],
  [armor(6),dash(20,120),split(10,277),bugs(18,417)],
  [armor(6),elite('scorpion',85),heal(11,149),shell(14,311),dash(16,452)],
  [dash(18),bugs(30,110),heavy(9,278)],
  [split(12),heal(9,149),dash(18,285)],
  [armor(7),bugs(34,121),shell(17,320)],
  [heavy(13),dash(22,152),split(12,354)],
  [heal(14),armor(8,172),bugs(40,352)],
  [shell(20),split(14,147),heavy(11,345),dash(15,501)],
  [armor(10),bugs(38,193),heal(12,357),dash(22,506)],
  [dash(24),heavy(14,147),shell(18,332),split(12,524)],
  [bugs(42),armor(11,171),heal(14,364),dash(24,559)],
  [heavy(10),elite('hunter',109),armor(8,163),split(13,306),bugs(34,477),dash(22,650)]
];
export const level5Config:GameConfig=detachedReadonly({
  ...level1Config,stage:5,id:'level-5-lunar-convoy',startingMoney:540,
  grid:{...level1Config.grid,pathCells:roadCells(route),blockedCells:rocks.map(([x,z])=>({x,z}))},
  path:route.map(({x,z})=>({x:x+.5,z:z+.5})),flight:undefined,bottlenecks:[],
  waves:waves.map((groups,i)=>{
    const p=i/(waves.length-1);
    const spawns=flashRunners(buildWave(groups).spawns,i+1,3)
      .map(e=>({...e,atTick:Math.round(e.atTick*(1-.3*p))}));
    return {spawns,...waveHealth(1+.75*p+3.05*p**2.45,i===waves.length-1,5),speedScale:.92+.2*p};
  })
});
