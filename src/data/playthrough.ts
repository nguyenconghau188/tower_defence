import { createSimulation } from '../sim/simulation';
import { queryBuild } from '../sim/grid';
import { queryUpgrade } from '../sim/commands';
import type { Command, TowerType } from '../sim/types';
import type { GameConfig } from '../sim/config';

// Deterministic player policy: no injected money, HP, enemies, unlocks or sim time.
// Every accepted/rejected intent is retained with its exact pre-step tick.
export function play(config:GameConfig,name: string, types: readonly TowerType[], seed: number) {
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
  const cells = name === 'A' ? [ { x: 3, z: 4 }, { x: 5, z: 6 }, { x: 8, z: 4 }, { x: 6, z: 6 }, { x: 8, z: 6 } ]
    : [ { x: 5, z: 4 }, { x: 7, z: 5 }, { x: 10, z: 3 }, { x: 10, z: 6 }, { x: 2, z: 4 } ];
  // Extend the defence along the road before filling distant edge cells.
  for (const [x,z] of [[6,5],[7,6],[11,4],[12,2],[12,6],[15,7],[17,8],[18,8],[16,5],[18,5],[10,5],[5,3],[11,2],[8,2],[15,2],[19,7],[13,6],[15,5],[13,8],[15,9],[19,6],[21,7]])
    cells.push({x,z});
  const placement=(type:TowerType)=>{
    const nearBends=type==='railgun' ? [{x:6,z:7},{x:8,z:3},{x:13,z:3}]
      : type==='flame' ? [{x:5,z:7},{x:8,z:7},{x:10,z:2}] : [];
    if(config.stage===2) return [...cells,...allCells];
    return [...nearBends,...cells,...allCells];
  };
  if(config.stage===2){
    cells.splice(0,cells.length,...[[6,6],[10,6],[5,6],[9,8],[9,4],[12,7],[12,5],[7,6],[10,8],[10,4],[13,7],[13,5],[14,8],[16,8],[16,5],[18,6],[17,9],[18,9],[19,8],[20,4],[16,3],[19,3],[20,6],[3,8],[3,4],[5,8],[5,3],[10,9],[10,3]].map(([x,z])=>({x,z})));
  }
  while (!['won', 'lost'].includes(sim.snapshot().phase) && sim.snapshot().tick < 100000) {
    const s = sim.snapshot();
    if (s.phase !== 'combat') send({ type: 'StartWave' });
    if (s.phase === 'combat' && s.tick % 30 === 0 && !(name === 'B' && s.wave.current >= 4 && s.wave.current <= 6)) {
      // Concentrate damage when a boss or armoured column is in range.
      if (s.wave.current >= 10 && (s.abilities?.surge ?? 0) <= s.tick &&
          s.enemies.some(e => (e.boss || e.enemyType==='armored') && e.pathDistance > 4 && e.pathDistance < 16)) {
        send({type:'UseAbility',ability:'surge'});
      }
      for (const t of s.towers) {
        if (t.level === 3 && !t.branch) send({ type: 'Specialize', towerId: t.id, branch: 'power' });
      }
      if (types.length>1 && s.wave.current<=9 && (s.abilities?.freeze??0)<=s.tick &&
          s.enemies.some(e=>e.enemyType==='armored' && e.pathDistance>9 && e.pathDistance<16))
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
        s.wave.current>=5 && !s.towers.some(t=>t.towerType==='missile');
      if (!built && !prioritizeRail && !savingForMissile) {
        const upgrade = s.towers.find(t => queryUpgrade(config, s, t.id).verdict.accepted
          && !(name === 'B' && s.wave.current >= 4 && s.wave.current <= 6 && s.money < 500));
        if (upgrade) send({ type: 'UpgradeTower', towerId: upgrade.id });
        else if (s.towers.length < (s.wave.current >= 16 ? 27 : 15)) {
          const type = available[s.towers.length % available.length];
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

