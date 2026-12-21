import {towersForStage} from './roster';
import type {GameConfig} from '../sim/config';
import {detachedReadonly,type Boss,type EnemyType} from '../sim/types';
import {buildWave,flashRunners,level1Config,roadCells,waveHealth} from './level1';
import {silhouettes,terrain,type LunarStage} from './terrain';
import {campaignWaveCount} from '../sim/stages';

type Site = {
  stage:LunarStage;
  id:string;
  turns:[number,number][];
  flight:[number,number,number];
  escort:EnemyType;
  finale:Boss;
  gravity:number[];
};

// Coordinates are tile indices, including the cave and the defended outpost.
function mission({stage,id,turns,flight:[fx,fz,arc],escort,finale,gravity}:Site):GameConfig {
  const [width,rows]=silhouettes[stage],depth=rows.length;
  const tile=([x,z]:[number,number])=>({x:Math.round(x*(width-1)/23),z:Math.round(z*(depth-1)/13)});
  const {x,z}=tile([fx,fz]);
  const route=turns.map(tile);
  const pathCells=roadCells(route);
  // Keep the inside of bends free for towers. Scatter rock outcrops in the gaps.
  const blockedCells=Array.from({length:width*depth},(_,i)=>({x:i%width,z:Math.floor(i/width)}))
    .filter(c=>(c.x===x && c.z===z) || (c.x*13+c.z*7+stage*3)%17<8 &&
      !pathCells.some(p=>Math.abs(c.x-p.x)+Math.abs(c.z-p.z)<=1));
  const total=campaignWaveCount(stage);
  const pack=(enemyType:EnemyType,count:number,startTick:number,intervalTicks:number)=>({
    enemyType,count,startTick,intervalTicks
  });
  const elite=(boss:Boss,startTick:number)=>({
    ...pack(boss==='queen'?'wasp':boss==='scorpion'?'armored':'beast',1,startTick,1),boss
  });
  const encounters=new Map<number,Boss>([
    [6,'scorpion'],[10,'hunter'],[14,'queen'],[18,'guardian'],
    [22,'matriarch'],[Math.min(26,total-3),'breaker'],[Math.min(28,total-1),stage>=13?'eclipse':stage===12?'queen':'lord'],[total,finale]
  ]);
  const lines:EnemyType[]=['runner','beast','swarm','splitter','electricResistant','regenerator','armored'];
  const waves=Array.from({length:total},(_,i)=>{
    const n=i+1,p=i/(total-1);
    const line=n<9?'swarm':lines[(stage+i)%lines.length];
    const groups=[
      pack(n%3===0?'runner':'swarm',16+i,0,8),
      pack(line,line==='armored' && n<=10 ? 3 : 10+Math.floor(i*.32),90,21),
      pack(n<9?'runner':escort,5+Math.floor(i*.5),170+i*6,17)
    ];
    // Silverwing already sends a flight every wave from wave nine.
    if(n>=3 && (escort!=='wasp' || n<9) && (n%3===0 || n===14 || n===total)) groups.push(pack('wasp',4+Math.floor(i*.45),205+i*9,18));
    if(n>=9) groups.push(pack(n%2?'runner':'swarm',12+i,290+i*10,10));
    if(n>=16) groups.push(pack(n%2?'armored':'regenerator',Math.floor(i*.5),345+i*12,24));
    const boss=encounters.get(n);
    if(boss) groups.push(elite(boss,50));
    if(n===total) groups.push(elite(finale==='queen'?'guardian':'queen',340));
    const spawns=flashRunners(buildWave(groups).spawns,n,3);
    // Longer roads give more firing time. Ease the inherited exponential HP growth
    // on later missions where the player still has the same tower rank cap.
    const curve=(.61+.6*p+1.5*p**2.5)*.88**(stage-8);
    const health=waveHealth(curve,n===total,stage);
    return {spawns,...health,bossHealthScale:(health.bossHealthScale??health.healthScale)*(.34+.25*p)*(stage===9?.72:1),speedScale:1+.18*p,
      ...(gravity.includes(n)?{gravityTick:270}:{})};
  });
  return detachedReadonly({
    ...level1Config,towers:towersForStage(stage),stage,id:'level-'+stage+'-'+id,startingMoney:660+40*(stage-8),
    grid:terrain(stage,{...level1Config.grid,pathCells,blockedCells},[{x,z}]),
    path:route.map(({x,z})=>({x:x+.5,z:z+.5})),flight:{start:{x:x+.5,z:z+.5},arc},
    bottlenecks:[],waves
  });
}

export const lunarLevels={
  9:mission({stage:9,id:'prism',escort:'runner',finale:'hunter',gravity:[8,16,24],
    flight:[0,9,-2],turns:[[0,3],[5,3],[5,10],[9,10],[9,2],[14,2],[14,11],[19,11],[19,5],[22,5]]}),
  10:mission({stage:10,id:'quarry',escort:'armored',finale:'breaker',gravity:[7,13,19,25],
    flight:[22,12,2],turns:[[23,10],[16,10],[16,5],[20,5],[20,2],[10,2],[10,6],[13,6],[13,11],[3,11],[3,4],[7,4]]}),
  11:mission({stage:11,id:'terraces',escort:'splitter',finale:'matriarch',gravity:[5,10,15,20,25],
    flight:[1,1,-2],turns:[[3,13],[3,9],[8,9],[8,6],[13,6],[13,3],[21,3],[21,10],[17,10],[17,8],[12,8],[12,12],[6,12]]}),
  12:mission({stage:12,id:'wings',escort:'wasp',finale:'queen',gravity:[6,12,18,24,30],
    flight:[0,8,2],turns:[[12,0],[12,3],[3,3],[3,11],[8,11],[8,7],[16,7],[16,11],[21,11],[21,2],[16,2],[16,4]]}),
  13:mission({stage:13,id:'vault',escort:'electricResistant',finale:'guardian',gravity:[4,9,14,19,24,29],
    flight:[23,11,-2],turns:[[0,7],[4,7],[4,2],[20,2],[20,6],[10,6],[10,10],[15,10],[15,13],[2,13],[2,10],[6,10]]}),
  14:mission({stage:14,id:'furnace',escort:'regenerator',finale:'lord',gravity:[5,9,13,17,21,25,29],
    flight:[2,13,-2],turns:[[21,13],[21,4],[17,4],[17,10],[13,10],[13,1],[3,1],[3,5],[8,5],[8,9],[2,9],[2,12],[10,12]]}),
  15:mission({stage:15,id:'dawn',escort:'beast',finale:'eclipse',gravity:[4,8,12,16,20,24,28,32,35],
    flight:[0,7,-1.5],turns:[[0,11],[6,11],[6,6],[2,6],[2,2],[11,2],[11,10],[16,10],[16,13],[22,13],[22,3],[16,3],[16,6],[19,6]]})
};
