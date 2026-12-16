import {greenhouseBeds,waspNest} from './greenhouse';
import type {GameConfig} from '../sim/config';
import {detachedReadonly,type EnemyType,type Cell} from '../sim/types';
import {buildWave,flashRunners,level1Config,roadCells,waveHealth} from './level1';

const cells=(points:number[][])=>points.map(([x,z])=>({x,z}));
const center=({x,z}:Cell)=>({x:x+.5,z:z+.5});
// One continuous spiral. The two open rows between coils also fit a 2×2 tank.
const spiral=cells([[0,1],[21,1],[21,12],[3,12],[3,4],[17,4],[17,9],[7,9],[7,6],[11,6]]);
const rocks=cells([[0,0],[1,0],[6,0],[7,0],[14,0],[19,0],[22,0],[23,0],[23,1],
  [0,2],[1,2],[5,3],[11,2],[12,2],[18,3],[23,3],
  [0,5],[1,5],[0,6],[5,6],[5,7],
  [0,10],[1,10],[1,11],[6,10],[19,3],[22,11],[23,11],[23,12],
  [0,13],[1,13],[4,13],[8,13],[9,13],[15,13],[20,13],[23,13]]);

const pack=(enemyType:EnemyType,intervalTicks:number)=>(count:number,startTick=0)=>({enemyType,count,startTick,intervalTicks});
const bugs=pack('swarm',8),dash=pack('runner',12),heavy=pack('beast',25),armor=pack('armored',31);
const heal=pack('regenerator',22),split=pack('splitter',23),shell=pack('electricResistant',16),air=pack('wasp',20);
const elite=(boss:'scorpion'|'queen'|'matriarch',tick:number)=>({
  ...pack(boss==='scorpion'?'armored':boss==='queen'?'wasp':'beast',1)(1,tick),boss
});
const waves=[
  [bugs(20),dash(6,115)],
  [dash(10),heavy(4,85),bugs(16,154)],
  [bugs(22),dash(12,107),air(3,256)],
  [heavy(6),bugs(18,72),dash(10,192)],
  [split(6),dash(12,105),air(4,235)],
  [heavy(8),dash(12,133),bugs(22,225)],
  [armor(4),air(6,69),split(7,174)],
  [elite('scorpion',0),heavy(8,40),bugs(26,149),dash(14,287)],
  [split(8),dash(16,122),air(4,198),air(4,314)],
  [shell(14),bugs(28,125),armor(5,280)],
  [heal(8),dash(16,120),air(8,264)],
  [heavy(10),split(10,145),bugs(30,292)],
  [armor(6),shell(16,133),dash(18,301)],
  [bugs(32),heavy(9,120),elite('queen',271),air(6,359)],
  [heal(12),armor(7,162),split(10,329)],
  [dash(22),air(10,121),heavy(12,265),bugs(24,433)],
  [split(14),shell(18,178),heal(12,384)],
  [armor(9),dash(24,151),air(12,338)],
  [heavy(15),bugs(36,165),split(13,343),dash(18,523)],
  [elite('scorpion',0),armor(8,42),elite('scorpion',192),heal(14,248),air(12,438)],
  [shell(22),air(7,170),split(16,268),air(7,445),bugs(30,580)],
  [armor(12),heavy(16,203),dash(26,419),heal(12,602)],
  [bugs(44),air(14,164),split(16,354),dash(28,570)],
  [shell(24),armor(12,203),heal(16,415),heavy(14,612)],
  [split(18),air(8,184),bugs(44,315),armor(12,505),air(8,676),dash(20,822)],
  [heal(16),dash(28,175),air(14,369),heavy(16,573)],
  [split(18),shell(24,190),bugs(46,401),armor(12,606)],
  [armor(12),elite('scorpion',145),air(16,211),heavy(15,418),dash(26,631)],
  [air(18),bugs(48,178),heal(16,382),split(18,586)],
  [heavy(18),shell(26,206),armor(13,420),dash(30,642)],
  [bugs(48),elite('queen',142),split(18,199),heal(16,422),air(12,640)],
  [dash(30),armor(14,181),heavy(17,395),shell(24,614),bugs(30,814)],
  [air(18),heal(18,181),split(19,391),armor(12,612),dash(26,806)],
  [elite('matriarch',0),heavy(14,44),armor(10,226),air(6,348),heal(12,443),elite('queen',580),air(4,647),dash(24,701)]
];

export const level6Config:GameConfig=detachedReadonly({
  ...level1Config,stage:6,id:'level-6-lunar-greenhouse',startingMoney:580,
  grid:{...level1Config.grid,pathCells:roadCells(spiral),blockedCells:[...rocks,...greenhouseBeds,waspNest]},
  path:spiral.map(center),bottlenecks:[],
  flight:{start:center(waspNest),arc:4.5},
  waves:waves.map((groups,i)=>{
    const p=i/(waves.length-1);
    const spawns=flashRunners(buildWave(groups).spawns,i+1,3)
      .map(e=>({...e,atTick:Math.round(e.atTick*(1-.32*p))}));
    return {spawns,...waveHealth(1+.75*p+3.1*p**2.5,i===waves.length-1,6),speedScale:1.1+.2*p,
      ...((i+1)%4===0 || i===waves.length-1?{gravityTick:360}:{})};
  })
});
