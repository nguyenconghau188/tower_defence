import type {GameConfig} from '../sim/config';
import {detachedReadonly, type EnemyType, type Boss} from '../sim/types';
import {buildWave,flashRunners,level1Config,roadCells,waveHealth} from './level1';
import {level2Config} from './level2';

const route=[[0,10],[5,10],[5,4],[10,4],[10,8],[14,8],[14,2],[19,2],[19,10],[23,10]]
  .map(([x,z])=>({x,z}));
const rocks=[[0,0],[0,1],[1,0],[1,1],[0,12],[0,13],[1,13],[2,13],
  [3,6],[3,7],[4,1],[5,1],[7,12],[8,12],[8,13],[8,8],[12,0],[13,0],
  [11,12],[12,12],[12,13],[16,12],[17,12],[18,12],[18,13],[16,5],[17,5],
  [21,3],[21,4],[22,0],[23,0],[23,1],[22,12],[23,12],[23,13],[22,13]]
  .map(([x,z])=>({x,z}));

const pack=(enemyType:EnemyType,intervalTicks:number)=>(count:number,startTick=0)=>({enemyType,count,startTick,intervalTicks});
const bugs=pack('swarm',7),dash=pack('runner',10),fly=pack('wasp',14),dig=pack('burrower',17);
const heavy=pack('beast',23),armor=pack('armored',28),split=pack('splitter',20);
const regen=pack('regenerator',22),resist=pack('electricResistant',15);
const elite=(boss:Boss,startTick:number)=>({...pack(boss==='queen'?'wasp':boss==='scorpion'?'armored':'beast',1)(1,startTick),boss});
const waves=[
  [bugs(14),dash(6,92)],
  [dash(8),bugs(16,70),dash(5,184)],
  [heavy(4),bugs(16,52),dash(8,156)],
  [bugs(18),fly(5,94),dash(9,175)],
  [dig(5),split(5,72),bugs(19,155)],
  [armor(3),dash(10,73),bugs(20,187)],
  [fly(6),dig(7,68),heavy(6,153)],
  [split(7),dash(13,112),elite('scorpion',185),bugs(14,239)],
  [resist(9),bugs(20,92),fly(8,217)],
  [armor(3),heavy(9,102),dash(15,213)],
  [dig(10),regen(7,112),bugs(24,214)],
  [split(8),fly(8,109),resist(10,190),dash(10,279)],
  [armor(4),dig(10,133),heavy(7,245)],
  [fly(8),dash(13,51),elite('queen',151),bugs(22,246)],
  [regen(9),resist(12,126),split(10,251)],
  [heavy(9),armor(6,116),dig(8,220),dash(10,320)],
  [bugs(30),dash(17,128),fly(9,241),dig(7,332)],
  [armor(7),regen(8,129),split(12,239),resist(9,353)],
  [dig(12),fly(12,105),heavy(9,233),bugs(20,374)],
  [armor(6),elite('guardian',142),dash(18,176),bugs(30,318)],
  [split(12),regen(9,128),dig(12,242),fly(9,388)],
  [resist(13),heavy(9,140),armor(9,260),dash(13,401)],
  [fly(12),bugs(32,97),dash(18,239),fly(10,392)],
  [dig(14),split(10,147),regen(10,272),heavy(9,385)],
  [armor(9),resist(14,155),fly(10,288),bugs(27,405)],
  [dash(20),heavy(10,140),dig(13,254),split(12,392)],
  [regen(12),armor(10,133),fly(11,253),resist(14,382),bugs(22,471)],
  [armor(10),dash(19,92),dig(10,172),elite('matriarch',269),heavy(11,295),fly(10,387),split(11,466),bugs(31,571)]
];

export const level3Config:GameConfig=detachedReadonly({
  ...level1Config,stage:3,id:'level-3-phobos',startingMoney:390,
  grid:{...level1Config.grid,pathCells:roadCells(route),blockedCells:rocks},
  path:route.map(({x,z})=>({x:x+.5,z:z+.5})),
  bottlenecks:[{center:12.5,length:1.4,taper:.8},{center:25,length:1.5,taper:.9},{center:38,length:2,taper:1}],
  flight:{start:{x:-.32,z:2.7},arc:2.6},
  enemies:level2Config.enemies,
  waves:waves.map((groups,i)=>{
    const p=i/(waves.length-1),number=i+1;
    const spawns=flashRunners(buildWave(groups).spawns,number,3)
      .map(e=>({...e,atTick:Math.round(e.atTick*(1-.3*p))}));
    return {spawns,...waveHealth(1+.6*p+5.1*p**2.65,number===waves.length,3),
      speedScale:1.09+.26*p,
      ...([4,7,11,14,17,19,22,24,26,28].includes(number)?{gravityTick:number<15?270:570}:{})};
  }),
});
