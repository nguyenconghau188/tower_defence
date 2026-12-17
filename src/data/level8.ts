import type {GameConfig} from '../sim/config';
import {detachedReadonly, type EnemyType} from '../sim/types';
import {buildWave,flashRunners,level1Config,roadCells,waveHealth} from './level1';

// Opposite rims of the crater feed the valve after 22 tiles. The shared
// road coils around the pump station, leaving a second line of defence inside.
const shared=[[10,6],[13,6],[13,10],[21,10],[21,3],[16,3],[16,7],[19,7]];
const road=(points:number[][])=>[...points,...shared].map(([x,z])=>({x,z}));
const north=road([[7,13],[7,11],[1,11],[1,8],[10,8]]);
const south=road([[4,0],[4,2],[2,2],[2,5],[7,5],[7,2],[10,2]]);
const roads=new Map([...roadCells(north),...roadCells(south)].map(c=>[c.x+','+c.z,c]));
const path=(cells:typeof north)=>cells.map(({x,z})=>({x:x+.5,z:z+.5}));
const rocks=[
  [0,0],[1,0],[0,1],[0,2],[6,0],[7,0],[12,0],[13,0],[14,0],[14,1],
  [18,0],[19,0],[22,0],[23,0],[23,1],[22,2],[23,2],[23,3],
  [0,4],[1,4],[4,3],[5,3],[12,3],[13,3],[13,4],[19,5],[23,6],[23,7],
  [3,9],[5,9],[8,10],[9,10],[11,11],[19,12],[20,12],[23,10],[23,11],
  [0,12],[0,13],[1,13],[3,13],[4,13],[9,13],[10,13],[11,13],[22,13],[23,13],
  // Fixed foundation under the three tanks.
  [12,12],[13,12],[14,12],[15,12],[12,13],[13,13],[14,13],[15,13]];
const pack=(enemyType:EnemyType,intervalTicks:number)=>(count:number,startTick=0)=>({enemyType,count,startTick,intervalTicks});
const swarm=pack('swarm',7),rush=pack('runner',10),air=pack('wasp',17),heavy=pack('beast',23);
const armor=pack('armored',27),heal=pack('regenerator',21),split=pack('splitter',20),shell=pack('electricResistant',17);
const elite=(boss:'scorpion'|'queen'|'guardian'|'hunter',tick=0)=>({
  ...pack(boss==='queen'?'wasp':boss==='scorpion'?'armored':'beast',1)(1,tick),boss
});
const waves=[
  // Learn the junction before the first whiteout.
  [swarm(24),rush(6,120)],
  [heavy(4),rush(12,80),swarm(16,165)],
  [rush(14),swarm(22,76),air(4,201)],
  [heavy(7),swarm(24,93),rush(10,193)],
  [split(6),rush(14,90),air(5,211)],
  [swarm(26),air(7,103),heavy(8,226)],
  [armor(4,100),shell(12),rush(16,240)],
  [air(8),swarm(28,106),split(8,234)],
  [elite('scorpion'),rush(16,115),armor(4,245),air(8,352)],
  [heal(9),swarm(34,130),heavy(9,291)],
  [shell(16),air(9,115),split(11,273)],
  [armor(8),rush(20,152),swarm(32,263),heal(8,389)],
  [heavy(13),split(11,130),air(10,294),shell(14,425)],
  [elite('guardian'),swarm(32,21),armor(8,155),rush(18,309)],
  [air(12),heal(12,129),heavy(14,284),split(12,429)],
  [armor(9),shell(18,150),swarm(38,285),rush(20,440)],
  [heavy(14),air(14,161),heal(12,306),shell(18,466)],
  [split(14),rush(22,145),armor(10,302),swarm(40,469)],
  // The queen tests coverage away from the two ground entrances.
  [air(12),elite('queen',121),rush(22,173),heavy(14,322),heal(12,475)],
  [swarm(42),shell(20,155),armor(11,313),split(16,499)],
  [heavy(17),heal(14,179),air(16,342),rush(26,510)],
  [armor(12),split(16,166),swarm(44,335),shell(22,520)],
  [rush(28),air(18,168),heal(16,354),heavy(18,539)],
  [elite('hunter'),armor(11,45),swarm(42,205),split(16,392),rush(24,558)],
  [shell(24),heavy(18,183),air(17,366),heal(16,554)],
  [split(18),armor(13,182),rush(30,375),swarm(46,565)],
  [air(20),shell(24,210),heavy(18,387),split(18,579)],
  [elite('guardian'),heal(14,25),armor(13,184),swarm(44,391),air(16,596)],
  [rush(32),split(18,183),heavy(20,360),shell(24,549),heal(15,727)],
  [armor(14),swarm(50,195),air(20,380),rush(32,596)],
  [heavy(20),heal(18,180),shell(26,386),split(20,584),air(18,773)],
  [elite('queen'),air(16,58),armor(14,204),rush(30,408),swarm(48,605)],
  [split(22),shell(28,209),heal(20,411),heavy(20,619),air(20,816)],
  [swarm(52),armor(15,198),rush(34,398),split(22,604),shell(24,805)],
  [heavy(22),elite('hunter',105),air(19,235),heal(18,435),rush(32,654)],
  [armor(16),split(22,213),swarm(54,413),air(21,632),heal(20,837)],
  [shell(30),rush(36,212),heavy(24,424),split(23,635),swarm(50,841)],
  [elite('guardian'),armor(14,30),swarm(48,190),elite('queen',304),air(18,365),heal(19,593),rush(34,808)]
];
export const level8Config:GameConfig=detachedReadonly({
  ...level1Config,stage:8,id:'level-8-shackleton',startingMoney:660,
  grid:{...level1Config.grid,pathCells:[...roads.values()],blockedCells:rocks.map(([x,z])=>({x,z}))},
  path:path(north),secondaryPath:path(south),mergeDistance:22,
  flight:{start:{x:.5,z:6.5},arc:-1.2},bottlenecks:[{center:23.5,length:1.2,taper:.6}],
  waves:waves.map((groups,i)=>{
    const p=i/(waves.length-1),number=i+1;
    let ground=0;
    const spawns=flashRunners(buildWave(groups).spawns,number,3).map(e=>({
      ...e,atTick:Math.round(e.atTick*(1-.3*p)),...(e.enemyType==='wasp'?{}:{secondary:ground++%2===1})
    }));
    return {spawns,...waveHealth(1+.7*p+2.95*p**2.5,number===waves.length,8),speedScale:1+.2*p,
      ...([5,10,14,18,22,26,30,34,38].includes(number)?{stormTick:number<14?240:360}:{})};
  })
});
