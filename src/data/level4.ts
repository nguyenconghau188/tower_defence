import type {GameConfig} from '../sim/config';
import {detachedReadonly,type EnemyType,type Boss,type Cell} from '../sim/types';
import {buildWave,flashRunners,level1Config,roadCells,waveHealth} from './level1';

const left=[[0,6],[3,6],[3,1],[7,1],[7,11],[10,11],[10,6],[12,6]].map(([x,z])=>({x,z}));
const right=left.map(({x,z})=>({x:x===12?12:23-x,z}));
const center=({x,z}:Cell)=>({x:x+.5,z:z+.5});
const cargo=[[0,11],[0,0],[1,0],[0,1],[22,0],[23,0],[23,1],[0,5],[0,7],[23,5],[23,7],
  [4,9],[5,9],[18,9],[19,9],[11,2],[12,2],[11,3],[12,3],[12,5],[12,7],
  [2,12],[3,12],[20,12],[21,12],...Array.from({length:24},(_,x)=>[x,13])];

const group=(enemyType:EnemyType,intervalTicks:number)=>(count:number,startTick=0)=>({enemyType,count,startTick,intervalTicks});
const bugs=group('swarm',8),rush=group('runner',12),fly=group('wasp',19),mother=group('splitter',26);
const heavy=group('beast',25),armor=group('armored',34),heal=group('regenerator',25),shell=group('electricResistant',18);
const boss=(boss:Boss,startTick:number)=>({...group(boss==='queen'?'wasp':boss==='scorpion'?'armored':'beast',1)(1,startTick),boss});
const waves=[
  [bugs(16),rush(4,122)],
  [rush(8),bugs(16,84)],
  [bugs(14),heavy(4,86),rush(6,160)],
  [rush(8),fly(4,70),bugs(16,114)],
  [mother(4),bugs(18,72),rush(8,190)],
  [heavy(6),rush(12,102),fly(4,218)],
  [armor(2),bugs(20,64),mother(6,198)],
  [heavy(6),boss('scorpion',98),rush(14,113),bugs(14,227)],
  [fly(6),mother(8,64),rush(10,195)],
  [armor(4),shell(10,97),bugs(16,233)],
  [heal(6),rush(14,88),fly(6,218),bugs(12,292)],
  [mother(10),heavy(8,138),shell(8,282)],
  [bugs(26),armor(4,100),rush(16,211),fly(6,339)],
  [shell(12),heal(8,147),mother(8,266)],
  [fly(6),boss('queen',112),heavy(8,140),rush(16,275)],
  [armor(6),mother(10,125),bugs(24,312)],
  [rush(20),heavy(10,148),fly(8,330)],
  [heal(10),shell(12,149),mother(10,301)],
  [bugs(34),fly(8,114),armor(6,229),rush(14,356)],
  [heavy(10),mother(10,150),boss('scorpion',245),armor(6,348)],
  [rush(22),heal(10,156),bugs(26,289),fly(8,409)],
  [armor(8),heavy(12,188),shell(14,366)],
  [mother(14),rush(18,176),fly(10,315),heal(8,435)],
  [shell(16),armor(8,172),bugs(32,346),rush(16,478)],
  [fly(10),heavy(12,115),boss('queen',213),mother(12,315),bugs(20,488)],
  [heal(12),armor(8,166),rush(22,344),heavy(10,477)],
  [mother(16),bugs(36,184),shell(16,345),fly(12,520)],
  [armor(10),rush(24,162),heal(12,310),heavy(14,470)],
  [fly(12),mother(14,143),armor(10,338),bugs(36,498),rush(20,636)],
  [boss('breaker',24),mother(14,59),armor(8,236),fly(10,407),heavy(12,559),rush(20,703)]
];

export const level4Config:GameConfig=detachedReadonly({
  ...level1Config,id:'level-4-dawn',stage:4,startingMoney:490,
  grid:{...level1Config.grid,pathCells:[...roadCells(left),...roadCells(right).slice(0,-1)],
    blockedCells:cargo.map(([x,z])=>({x,z}))},
  path:left.map(center),secondaryPath:right.map(center),bottlenecks:[],
  flight:{start:{x:.5,z:11.5},arc:-5},
  enemies:level1Config.enemies.map(e=>e.type==='splitter' && e.splitOnDeath
    ? {...e,maxHp:360,splitOnDeath:{...e.splitOnDeath,count:4}} : e),
  waves:waves.map((groups,i)=>{
    const p=i/(waves.length-1);
    let side=i%2;
    const spawns=flashRunners(buildWave(groups).spawns,i+1,3).map(e=>{
      const atTick=Math.round(e.atTick*(1-.25*p));
      if(e.enemyType==='wasp') return {...e,atTick};
      return {...e,atTick,secondary:e.boss==='breaker'||side++%2===1};
    });
    return {spawns,...waveHealth(1+.48*p+2.7*p**2.6,i===waves.length-1,4),speedScale:.92+.17*p};
  })
});
