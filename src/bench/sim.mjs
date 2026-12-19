// Node 24, no browser. Fixed workload independent of campaign wave counts.
import { registerHooks } from 'node:module';
registerHooks({resolve(specifier, context, next) {
  return next(/^\.{1,2}\/[^.]+$/.test(specifier) ? specifier+(specifier.endsWith('/weapons')?'/index.ts':'.ts') : specifier,context);
}});
const {levels}=await import('../data/campaign.ts');
const {createSimulation}=await import('../sim/simulation.ts');
const {queryBuild}=await import('../sim/grid.ts');
const base=levels[8];
const config={...base,startingMoney:99999,baseDurability:10000,
  towers:base.towers.map(t=>({...t,unlockWave:1})),
  waves:[{spawns:Array.from({length:120},(_,i)=>({enemyType:'armored',atTick:i*2,secondary:i%2===1})),healthScale:100}]};
function run() {
  const game=createSimulation(config,801);
  let count=0, events=0;
  for(let x=1;x<23 && count<40;x++) for(let z=1;z<13 && count<40;z+=2) {
    const cell={x,z},towerType=['gatling','railgun','laser','missile'][count%4];
    if(!queryBuild(config,game.snapshot(),towerType,cell).verdict.accepted) continue;
    game.dispatch({type:'BuildTower',towerType,cell,requestId:String(++count)});
    game.step();
  }
  for(let i=0;i<100;i++)game.step();
  game.drainEvents();
  game.dispatch({type:'StartWave',requestId:'wave'});
  const start=performance.now();
  for(let i=0;i<600;i++){
    game.step();events+=game.drainEvents().length;game.snapshot();
  }
  const s=game.snapshot();
  return {ms:Math.round(performance.now()-start),towers:s.towers.length,enemies:s.enemies.length,
    hp:s.enemies.reduce((sum,e)=>sum+e.hp,0),events};
}
run();
const runs=[run(),run(),run()];
console.log({runs,medianMs:runs.map(r=>r.ms).sort((a,b)=>a-b)[1]});
