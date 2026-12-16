import type {GameConfig} from '../sim/config';
import {detachedReadonly,type EnemyType} from '../sim/types';
import {buildWave,flashRunners,level1Config,roadCells,waveHealth} from './level1';
import {level2Config} from './level2';

// The first hairpin spans distances 5–15. Burrowers emerge by the central firing line.
const route=[[0,5],[5,5],[5,2],[9,2],[9,8],[3,8],[3,11],[14,11],
  [14,2],[18,2],[18,9],[21,9],[21,5],[23,5]].map(([x,z])=>({x,z}));
const rocks=[[0,0],[1,0],[2,0],[6,0],[10,0],[11,0],[15,0],[19,0],[22,0],[23,0],
  [0,4],[0,6],[1,2],[2,2],[2,3],[7,4],[11,2],[12,2],[12,3],[20,2],[21,2],[22,2],
  [0,9],[2,10],[6,10],[11,9],[12,9],[16,8],[17,8],[23,7],[23,8],
  [0,12],[1,12],[0,13],[6,13],[10,13],[15,13],[18,12],[19,12],[20,12],[22,13],[23,13]];
const pack=(enemyType:EnemyType,intervalTicks:number)=>(count:number,startTick=0)=>({enemyType,count,startTick,intervalTicks});
const bugs=pack('swarm',7),rush=pack('runner',11),dig=pack('burrower',15),fly=pack('wasp',18);
const heavy=pack('beast',22),armor=pack('armored',28),heal=pack('regenerator',20);
const split=pack('splitter',21),shell=pack('electricResistant',16);
const elite=(boss:'scorpion'|'queen'|'guardian'|'hunter',tick:number)=>({
  ...pack(boss==='scorpion'?'armored':boss==='queen'?'wasp':'beast',1)(1,tick),boss
});
const waves=[
  [bugs(22),rush(6,115)],
  [rush(10),heavy(4,90),bugs(18,149)],
  [dig(6),bugs(20,71),rush(10,169)],
  [heavy(6),rush(12,94),fly(4,190)],
  [bugs(24),split(6,112),dig(8,213)],
  [fly(6),heavy(8,91),rush(14,208)],
  [armor(4),dig(10,82),bugs(26,197)],
  [rush(16),shell(12,104),split(8,215)],
  [elite('scorpion',0),heavy(8,36),dig(10,145),fly(7,258)],
  [heal(8),bugs(32,113),rush(16,284)],
  [split(10),fly(8,130),armor(6,245)],
  [dig(16),heavy(11,145),shell(14,303)],
  [bugs(36),armor(7,135),rush(18,291),fly(7,415)],
  [fly(10),elite('queen',116),dig(12,159),heal(10,307)],
  [shell(18),split(12,149),heavy(12,289)],
  [armor(8),bugs(36,123),dig(16,260),rush(20,426)],
  [fly(12),heal(12,121),shell(18,289),split(12,451)],
  [elite('guardian',0),armor(7,19),bugs(32,142),heavy(12,304),rush(18,473)],
  [rush(24),dig(18,134),fly(14,308),bugs(36,485)],
  [split(15),armor(10,176),heal(14,351),shell(18,525)],
  [heavy(16),rush(26,173),dig(20,348),fly(14,527)],
  [bugs(44),shell(22,168),split(16,358),armor(10,544)],
  [fly(16),heavy(16,157),heal(15,349),dig(20,528)],
  [armor(11),elite('hunter',94),split(15,193),rush(24,385),bugs(36,539)],
  [dig(22),shell(24,173),heal(16,357),fly(16,552)],
  [rush(28),armor(12,149),bugs(44,337),heavy(18,525)],
  [fly(18),elite('queen',145),dig(20,202),split(18,398),shell(20,592)],
  [heavy(18),heal(18,186),armor(13,378),rush(30,588)],
  [bugs(48),dig(24,167),fly(18,355),split(18,541),rush(22,728)],
  [elite('guardian',0),heavy(16,28),armor(12,208),heal(16,408),shell(22,607)],
  [split(20),rush(30,187),dig(24,382),fly(20,569),bugs(36,760)],
  [armor(14),shell(26,209),heavy(20,407),heal(18,614)],
  [fly(20),bugs(50,177),split(20,376),dig(24,586),rush(28,782)],
  [heal(20),armor(15,211),heavy(19,424),fly(18,618),shell(22,813)],
  [rush(34),split(22,198),dig(26,413),armor(15,623),bugs(48,827)],
  [elite('guardian',0),elite('hunter',16),armor(13,35),dig(22,215),fly(18,401),heal(18,593),rush(32,788)]
];

export const level7Config:GameConfig=detachedReadonly({
  ...level1Config,stage:7,id:'level-7-selene-relay',startingMoney:620,
  grid:{...level1Config.grid,pathCells:roadCells(route),blockedCells:rocks.map(([x,z])=>({x,z}))},
  path:route.map(({x,z})=>({x:x+.5,z:z+.5})),flight:{start:{x:.5,z:10.5},arc:-1.8},
  enemies:level2Config.enemies,bottlenecks:[{center:42,length:2,taper:1}],
  waves:waves.map((groups,i)=>{
    const p=i/(waves.length-1);
    const spawns=flashRunners(buildWave(groups).spawns,i+1,3)
      .map(e=>({...e,atTick:Math.round(e.atTick*(1-.31*p))}));
    return {spawns,...waveHealth(1+.8*p+3.4*p**2.5,i===waves.length-1,7),speedScale:1+.2*p};
  })
});
