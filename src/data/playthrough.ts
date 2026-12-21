import {stages} from '../sim/stages';
import {convoyLeg,convoy} from '../sim/convoy';
import {createProgress} from '../app/progress';
import { createSimulation } from '../sim/simulation';
import { queryBuild } from '../sim/grid';
import { queryUpgrade } from '../sim/commands';
import type { Command, TowerType } from '../sim/types';
import type { GameConfig } from '../sim/config';

// Deterministic player policy: no injected money, HP, enemies, unlocks or sim time.
// Every accepted/rejected intent is retained with its exact pre-step tick.
export function play(config:GameConfig,name: string, types: readonly TowerType[], seed: number) {
  types=types.filter(type=>config.towers.some(t=>t.type===type));
  const sim = createSimulation(config, seed);
  const commands: unknown[] = [], waves: unknown[] = [], escapes: Record<string, number> = {};
  let activeTicks = 0, serial = 0, sold = false;
  const opening=new Map<number,number>();
  let retiredCell: string | null = null;
  const actions: Record<string, number> = {};
  const builtTypes = new Set<string>(), levels = new Set<number>();
  const send = (intent: Command extends infer C ? C extends Command ? Omit<C, 'requestId'> : never : never) => {
    const command = { ...intent, requestId: `${name}-${++serial}` } as Command;
    commands.push({ beforeTick: sim.snapshot().tick, command }); sim.dispatch(command);
  };
  const {width,depth} = config.grid;
  const allCells = Array.from({length:width*depth},(_,i)=>({x:i%width,z:Math.floor(i/width)}));
  // Different priorities produce different footprints, coverage and damage mixtures.
  const cells = name === 'A' ? [ { x: 3, z: 4 }, { x: 7, z: 5 }, { x: 10, z: 3 }, { x: 10, z: 6 }, { x: 2, z: 4 } ]
    : [ { x: 5, z: 4 }, { x: 7, z: 5 }, { x: 10, z: 3 }, { x: 10, z: 6 }, { x: 2, z: 4 } ];
  // Extend the defence along the road before filling distant edge cells.
  for (const [x,z] of [[6,5],[7,6],[11,4],[12,2],[12,6],[15,7],[17,8],[18,8],[16,5],[18,5],[10,5],[5,3],[11,2],[8,2],[15,2],[19,7],[13,6],[15,5],[13,8],[15,9],[19,6],[21,7]])
    cells.push({x,z});
  if((config.stage??0)>=9){
    // Prefer bends with multiple firing angles and coverage of the air approach.
    const end=config.path.at(-1)!;
    const start=config.flight!.start;
    const ranked=allCells.map(cell=>{
      const nearby=config.grid.pathCells.filter(p=>Math.hypot(p.x-cell.x,p.z-cell.z)<=3).length;
      const air=Math.min(...Array.from({length:16},(_,i)=>Math.hypot(
        cell.x+.5-start.x-(end.x-start.x)*i/15,cell.z+.5-start.z-(end.z-start.z)*i/15)));
      return {cell,score:nearby+Math.max(0,4-air)+Math.max(0,6-Math.hypot(end.x-cell.x,end.z-cell.z))};
    }).sort((a,b)=>b.score-a.score);
    cells.splice(0,cells.length,...ranked.map(r=>r.cell));
  }
  const placement=(type:TowerType)=>{
    if((config.stage??0)>=9) return cells;
    if(type==='railgun' && config.stage===1) return [{x:9,z:0},{x:4,z:9},{x:14,z:11},...cells,...allCells];
    if(type==='railgun' && config.stage===8) return [{x:16,z:8},{x:21,z:11},...cells,...allCells];
    const nearBends=type==='railgun' ? [{x:6,z:7},{x:8,z:3},{x:13,z:3}]
      : type==='flame' ? [{x:5,z:7},{x:8,z:7},{x:10,z:2}] : [];
    if(config.stage===5) return [...cells,...allCells];
    if(config.stage===8 || config.stage===7 || config.stage===6 || config.stage===4 || config.stage===2) return [...cells,...allCells];
    return [...nearBends,...cells,...allCells];
  };
  if(config.stage===8){
    cells.splice(0,cells.length,...[[9,6],[11,5],[11,7],[9,5],[9,7],[12,5],[12,7],[14,6],[14,7],[15,6],[15,5],[15,7],[17,6],[17,5],[18,6],[18,5],[20,6],[20,7],[20,8],[18,8],[17,8],[15,8],[14,8],[14,9],[15,9],[20,4],[18,4],[17,4],[15,4],[11,6]].map(([x,z])=>({x,z})));
  }
  if(config.stage===7){
    cells.splice(0,cells.length,...[[8,6],[10,6],[8,7],[10,5],[7,6],[8,5],[6,6],[10,7],[12,6],[13,5],[15,6],[13,7],[15,7],[13,6],[15,5],[16,6],[17,6],[17,5],[19,5],[19,7],[16,4],[17,4],[19,6],[20,6],[12,5],[7,7],[6,7],[5,7]].map(([x,z])=>({x,z})));
  }
  if(config.stage===6){
    cells.splice(0,cells.length,...[[16,3],[18,8],[19,9],[14,10],[18,7],[19,6],[16,10],[15,8],[18,6],[20,8],[17,10],[19,8],[18,9],[19,7],[13,10],[15,10],[12,10],[10,3],[9,2],[7,3],[10,10],[9,11],[8,10],[6,3],[6,8],[4,9],[4,5],[8,5]].map(([x,z])=>({x,z})));
  }
  if(config.stage===4){
    cells.splice(0,cells.length,...[[9,8],[14,8],[8,6],[15,6],[9,5],[14,5],[11,8],[12,8],[11,7],[11,5],[8,9],[15,9],[9,10],[14,10],[6,7],[17,7],[8,4],[15,4],[6,3],[17,3],[5,5],[18,5],[4,3],[19,3],[6,10],[17,10],[11,9],[12,9]].map(([x,z])=>({x,z})));
  }
  if(config.stage===3){
    cells.splice(0,cells.length,...[[6,6],[7,6],[5,6],[8,5],[8,7],[9,6],[4,7],[7,4],[6,8],[11,6],[12,6],[12,5],[13,6],[11,7],[12,7],[14,6],[15,5],[17,4],[17,6],[18,6],[16,6],[17,7],[18,8],[20,8],[17,9],[15,7],[19,7],[9,9]].map(([x,z])=>({x,z})));
  }
  if(config.stage===2){
    cells.splice(0,cells.length,...[[6,6],[10,6],[5,6],[9,8],[9,4],[12,7],[12,5],[7,6],[10,8],[10,4],[13,7],[13,5],[14,8],[16,8],[16,5],[18,6],[17,9],[18,9],[19,8],[20,4],[16,3],[19,3],[20,6],[3,8],[3,4],[5,8],[5,3],[10,9],[10,3]].map(([x,z])=>({x,z})));
  }
  let relocated=0;
  while (!['won', 'lost'].includes(sim.snapshot().phase) && sim.snapshot().tick < Math.max(100000,config.waves.length*5000)) {
    const s = sim.snapshot();
    let redeploying=false;
    if(config.stage===5 && s.phase!=='combat'){
      const leg=convoyLeg(s.wave.next??1);
      const z=[2,7,11][leg];
      const x=[7,18,5][leg];
      const direction=leg===1?-1:1;
      cells.splice(0,cells.length,...Array.from({length:24},(_,i)=>({
        x:x+direction*(Math.floor(i/2)-3),z:z+(i%2?1:-1)
      })));
      if(s.phase==='intermission' && relocated!==leg){
        relocated=leg;
        redeploying=true;
        for(const tower of s.towers) send({type:'SellTower',towerId:tower.id});
        for(const [i,towerType] of (['gatling','missile','pulse','gatling','missile','gatling'] as const).entries()){
          send({type:'BuildTower',towerType,cell:cells[i]});
        }
      }
    }
    if (s.phase !== 'combat' && !s.towers.some(t=>t.state==='deploying') && !commands.length && !s.towers.length){
      const type=types.find(t=>config.towers.find(d=>d.type===t)!.unlockWave===1);
      const cell=type && placement(type).find(c=>queryBuild(config,s,type,c).verdict.accepted);
      if(type && cell) send({type:'BuildTower',towerType:type,cell});
      else send({type:'StartWave',manual:true});
    }else if(!redeploying && s.phase!=='combat'&&!s.towers.some(t=>t.state==='deploying')){
      const reserve=config.stage===1 && types.includes('missile') && (s.wave.next===5 || s.wave.next===6) && !s.towers.some(t=>t.towerType==='missile');
      const site=reserve && placement('missile').find(c=>queryBuild(config,s,'missile',c).verdict.accepted);
      // Save early-start bonuses, then spend extra slots before Shackleton's
      // last solo queen or the outpost finale.
      const saveSlots=(config.stage===1 && s.wave.next!==s.wave.total ||
        config.stage===8 && (s.wave.next??0)<26) &&
        s.towers.filter(t=>t.level===4).length>=3;
      // At Shackleton reserve the remaining specializations for the shared road.
      const up=s.towers.find(t=>(!saveSlots || t.level!==3) && (config.stage!==8 || t.level!==3 || t.id===s.towers[0].id || t.towerType==='missile') &&
        queryUpgrade(config,s,t.id).verdict.accepted);
      if(site) send({type:'BuildTower',towerType:'missile',cell:site});
      else if(up && !reserve) send({type:'UpgradeTower',towerId:up.id});
      else send({type:'StartWave',manual:true});
    }
    if (s.phase === 'combat' && s.tick % 30 === 0) {
      if(types.length>1 && (s.abilities?.nuclear??0)<=s.tick){
        const target=s.enemies.find(e=>e.boss) ??
          ((config.stage===1 || config.stage===3) && s.wave.current<=7 ? s.enemies.find(e=>e.enemyType==='armored' && e.pathDistance>7):undefined) ?? (config.waves[s.wave.current-1].spawns.some(e=>e.boss)?undefined:s.enemies.find(e=>e.enemyType!=='flash' &&
          s.enemies.filter(o=>Math.hypot(e.position.x-o.position.x,e.position.z-o.position.z)<2.6).length>=6));
        if(target) send({type:'UseAbility',ability:'nuclear',cell:{
          x:Math.floor(target.position.x-config.grid.origin.x),z:Math.floor(target.position.z-config.grid.origin.z)
        }});
      }
      // Trigger surge when the two Shackleton lanes merge at tile 22.
      const offset=config.stage===5?convoy.entries[convoyLeg(s.wave.current)]:config.stage===8?18:config.stage===1?2:0;
      // Concentrate damage when a boss or armoured column is in range.
      if (types.length>1 && (s.abilities?.surge ?? 0) <= s.tick &&
          s.enemies.some(e => (e.boss || e.enemyType==='armored') && e.pathDistance-offset > 4 && e.pathDistance-offset < 16)) {
        send({type:'UseAbility',ability:'surge'});
      }
      for (const t of s.towers) {
        if (t.level === 4 && !t.branch) send({ type: 'Specialize', towerId: t.id, branch: 'power' });
      }
      if (types.length>1 &&  (s.abilities?.freeze??0)<=s.tick &&
          s.enemies.some(e=>(e.boss || e.enemyType==='armored') && e.pathDistance-offset>9 && e.pathDistance-offset<22))
        send({type:'UseAbility',ability:'freeze'});
      const available = types.filter(type => config.towers.find(t => t.type === type)!.unlockWave <= s.wave.current);
      // Reserve one slot per role before extending coverage. Upgrades occur in combat.
      let built = false;
      for (const type of available) {
        if (s.towers.some(t => t.towerType === type)) continue;
        for (const cell of placement(type)) {
          if (`${cell.x},${cell.z}` !== retiredCell && queryBuild(config, s, type, cell).verdict.accepted) {
            send({ type: 'BuildTower', towerType: type, cell }); built = true; break;
          }
        }
        if (built) break;
      }
      // Without missiles, reserve funds to deploy and upgrade a railgun against heavy armour.
      const rail=config.towers.find(t=>t.type==='railgun')!;
      const piercer=s.towers.find(t=>t.towerType==='railgun');
      const prioritizeRail=types.includes('railgun') && !types.includes('missile') &&
        s.wave.current>=rail.unlockWave-1 && (!piercer || piercer.level<3);
      if(!built && prioritizeRail && piercer && queryUpgrade(config,s,piercer.id).verdict.accepted)
        send({type:'UpgradeTower',towerId:piercer.id});
      const savingForMissile=types.includes('missile') && !types.includes('tank') &&
        s.wave.current>=(config.stage===1?4:5) && !s.towers.some(t=>t.towerType==='missile');
      if (!built && !prioritizeRail && !savingForMissile) {
        const upgrade = s.towers.find(t => t.level<3 && s.towers.filter(v=>v.state==='ready').length>4 && queryUpgrade(config, s, t.id).verdict.accepted);
        if (upgrade) send({ type: 'UpgradeTower', towerId: upgrade.id });
        else if (s.towers.length < (s.wave.current >= 16 ? 27 : available.length===1 && config.stage!==1?3:15)) {
          const type = (config.stage??0)>=9 && s.towers.length%5===0 ? 'gatling'
            : config.stage===8 && available.includes('laser') && s.towers.length%4===2 ? 'laser'
            : available.includes('missile') && (config.stage===1 ? s.towers.length % 3 === 0 : s.wave.current>=6 && s.towers.length % 4 !== 3)
            ? 'missile' : available[s.towers.length % available.length];
          for (const cell of placement(type)) {
            if (`${cell.x},${cell.z}` !== retiredCell && queryBuild(config, s, type, cell).verdict.accepted) { send({ type: 'BuildTower', towerType: type, cell }); break; }
          }
        }
      }
      if (config.stage===1 && !sold && s.wave.current === 18 && s.towers.length > 5) {
        const spare=s.towers.slice(2).reduce((a,b)=>(a.damageDealt??0)<(b.damageDealt??0)?a:b);
        retiredCell = `${spare.cell.x},${spare.cell.z}`;
        send({ type: 'SellTower', towerId: spare.id }); sold = true;
      }
    }
    const results = sim.step();
    if (s.phase === 'combat' || sim.snapshot().phase === 'combat') activeTicks++;
    for (const result of results) commands.push({ result });
    for (const event of sim.drainEvents()) {
      actions[event.type] = (actions[event.type] ?? 0) + 1;
      if (event.type === 'TowerBuilt') builtTypes.add(event.towerType);
      if (event.type === 'TowerUpgraded') levels.add(event.level);
      if(event.type==='WaveEnded' && event.wave===1)
        for(const t of sim.snapshot().towers) opening.set(t.id,0);
      if(event.type==='WaveEnded' && event.wave===config.waves.length-10)
        for(const t of sim.snapshot().towers) if(opening.has(t.id)) opening.set(t.id,t.damageDealt??0);
      if (event.type === 'WaveEnded') waves.push({ wave: event.wave, activeTicks, money: sim.snapshot().money, durability: sim.snapshot().baseDurability });
      if (event.type === 'EnemyEscaped') escapes[`wave-${s.wave.current}`] = (escapes[`wave-${s.wave.current}`] ?? 0) + 1;
    }
  }
  const s = sim.snapshot();
  return { name, seed, phase: s.phase, completed: s.wave.completed, activeTicks, activeMinutes: activeTicks / 1800,
    openingTowersLastTen:s.towers.filter(t=>opening.has(t.id)).map(t=>({
      type:t.towerType,id:t.id,damage:Math.round((t.damageDealt??0)-opening.get(t.id)!)
    })),
    money: s.money, durability: s.baseDurability, towers: s.towers, waves, escapes, commands, actions,
    builtTypes: [...builtTypes], levels: [...levels] };
}


export function upgradedRun(config:GameConfig,gatling:number,missile:number){
  const progress=createProgress(()=>({getItem:()=>null,setItem:()=>{}}));
  for(const stage of stages){
    if(stage>=(config.stage??1)) break;
    progress.win(stage,20,20);
  }
  for(let i=0;i<gatling+missile;i++){
    if(!progress.upgrade(i<gatling?'gatling':'missile')) throw Error('Not enough stars from earlier stages');
  }
  return progress.apply(config);
}
