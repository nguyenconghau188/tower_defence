import {convoy,convoyLeg,rearDistance} from './convoy';
import { dig, effectiveRange, shieldAllies, stormDuration } from './canyon';
import { matchupFactor } from './matchups';
import { isCampaign } from './config';
import { abilities, bosses, bossPhase, earlyReward, priorities, promote, specialize } from './tactics';
import { validateConfig } from './config';
import type { GameConfig } from './config';
import { applyLeak, awardBounty, spendMoney } from './economy';
import { matchups } from './matchups';
import { splashDamage } from './damage';
import { advanceStatus, movementFactor } from './status';
import { advanceShell, advanceHomingMissile, missileSnapshot, shellSnapshot } from './projectiles';
import { fireWeapon } from './weapons';
import type { WeaponAttack } from './weapons';
import { detonateMissile } from './weapons/missile';
import { electricTargets, selectTarget } from './targeting';
import { advanceTower } from './towers';
import type { TowerTiming } from './towers';
import { moveEnemy, spawnEnemy, splitEnemy } from './enemies';
import { advanceLaserLock } from './weapons/laser';
import type { LaserLock } from './weapons/laser';
import { cellToWorld, queryBuild } from './grid';
import { querySell, queryUpgrade } from './commands';
import { createMatchRewards, matchStats, rewardRandom } from './rewards';
import { defaultCombat } from './rules';
import { createPath, flightPath } from './path';
import { dueSpawns, isWaveComplete } from './waves';
import { detachedReadonly } from './types';
import type { Command, CommandResult, EnemySnapshot, EventPayload, Phase, ProjectileSnapshot,
  RewardEvent, SimEvent, SimSnapshot, Simulation, TowerSnapshot } from './types';

// Only for internally created, readonly entity DTOs. Never freeze input objects.
function freezeRecord<T extends object>(record:T): T {
  if (Object.isFrozen(record)) return record;
  for (const key of Object.keys(record) as (keyof T)[]) {
    const value=record[key];
    if (value && typeof value==='object') freezeRecord(value);
  }
  return Object.freeze(record);
}

export function createSimulation(config: GameConfig, seed: number): Simulation {
  validateConfig(config);
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new Error('seed: expected uint32');
  }
  const data = detachedReadonly(config);
  const combat = data.rules?.combat ?? defaultCombat;
  const bossStats = data.rules?.bosses ?? bosses;
  const rewards = data.stage ? createMatchRewards(data, rewardRandom(seed)) : undefined;
  const damage = new Map<number,number>();
  function record(id:number|undefined, before:number, after:number) {
    if(id!==undefined && before>after) damage.set(id,(damage.get(id)??0)+before-Math.max(0,after));
  }
  const hasStorm=data.stage===2 || data.waves.some(w=>w.stormTick!==undefined);
  const hasGravity=data.stage===3 || data.waves.some(w=>w.gravityTick!==undefined);
  const hasGuardian=data.waves.some(w=>w.spawns.some(e=>e.boss==='guardian'));
  const state = {
    ...(rewards ? {rewards:rewards.state} : {}),
    ...(data.stage===5?{convoyRear:convoy.start}:{}),
    ...(hasStorm?{stormTicks:0}:{}),
    ...(hasGravity?{gravityTicks:0}:{}),
    strikeCenter:undefined as SimSnapshot["strikeCenter"],
    abilities:{freeze:0,surge:0,nuclear:0},intermissionTick:0,
    tick: 0, phase: 'preparing' as Phase, money: data.startingMoney, baseDurability: data.baseDurability,
    wave: { current: 0, completed: 0, total: data.waves.length, elapsedTicks: 0,
      pendingSpawns: 0, next: 1 as number | null },
    towers: [] as TowerSnapshot[], enemies: [] as EnemySnapshot[], projectiles: [] as ProjectileSnapshot[],
  };
  const path = createPath(data.path,data.bendRadius,data.bottlenecks);
  const south=data.secondaryPath?createPath(data.secondaryPath,data.bendRadius,data.bottlenecks):path;
  const roadFor=(e:EnemySnapshot)=>e.secondary?south:path;
  const air=flightPath(data)??path;
  const towersByType=new Map(data.towers.map(t=>[t.type,t]));
  const enemiesByType=new Map(data.enemies.map(e=>[e.type,e]));
  let spawnCursor = 0;
  let crossingTicks=convoy.travelTicks;
  const towerTiming = new Map<number, TowerTiming>();
  const laserLocks = new Map<number, LaserLock>();
  const settledDeaths = new Set<number>();
  type Flying = Exclude<WeaponAttack, { kind: 'instant' }>;
  let projectiles: Flying[] = [];
  let entityId = 1;
  let eventId = 1;
  let cachedSnapshot: SimSnapshot | undefined;
  let queue: Command[] = [];
  let events: SimEvent[] = [];
  const processed = new Set<string>();
  function snapshot(): SimSnapshot {
    if (cachedSnapshot) return cachedSnapshot;
    // Units and projectiles are replaced on change. Freeze those immutable records
    // once, but always detach the mutable lists, wave counters and reward state.
    const {towers,enemies,projectiles,...counters}=state;
    return cachedSnapshot=Object.freeze({
      ...detachedReadonly(counters),
      towers:Object.freeze(towers.map(freezeRecord)),
      enemies:Object.freeze(enemies.map(freezeRecord)),
      projectiles:Object.freeze(projectiles.map(freezeRecord)),
    });
  }
  function emit(payload: EventPayload) {
    events.push(detachedReadonly({ ...payload, id: eventId++, tick: state.tick }));
  }
  function endMatch(outcome: 'won' | 'lost') {
    state.phase = outcome;
    state.wave.next = null;
    emit({ type: 'MatchEnded', outcome });
  }
  function settleDeath(enemy: EnemySnapshot) {
    if (settledDeaths.has(enemy.id)) return [];
    settledDeaths.add(enemy.id);
    const definition = enemiesByType.get(enemy.enemyType)!;
    const bounty = enemy.bounty ?? definition.bounty;
    state.money = awardBounty(state.money, bounty);
    emit({ type: 'EnemyDied', enemyId: enemy.id, enemyType: enemy.enemyType,
      position: enemy.position, bounty });
    if(rewards){
      const drop=(event:RewardEvent)=>emit({...event,drop:enemy.position,airborne:enemy.enemyType==='wasp'});
      rewards.awardMilestone(state.wave.current,drop);
      rewards.onKill(!!enemy.boss && state.wave.current < state.wave.total,drop,state.wave.current);
    }
    const child = definition.splitOnDeath && enemiesByType.get(definition.splitOnDeath.enemyType);
    return child ? splitEnemy(enemy, definition, child, () => entityId++,roadFor(enemy)) : [];
  }
  return {
    dispatch(command) { queue.push(detachedReadonly(command)); },
    step() {
      const batch = queue;
      queue = [];
      const terminal = state.phase === 'won' || state.phase === 'lost';
      if (!terminal) { state.tick++; cachedSnapshot = undefined; }
      const results: CommandResult[] = batch.map(command => {
        const duplicate = processed.has(command.requestId);
        processed.add(command.requestId);
        const reject = (reason: Extract<CommandResult, { accepted: false }>['reason']): CommandResult =>
          ({ requestId: command.requestId, tick: state.tick, accepted: false, reason });
        if (duplicate) return reject('DUPLICATE_REQUEST');
        if (terminal) return reject('INVALID_PHASE');
        if (command.type==='SetPriority'||command.type==='Specialize') {
          const i=state.towers.findIndex(t=>t.id===command.towerId);
          if(i<0) return reject('NOT_FOUND');
          const t=state.towers[i];
          if(command.type==='Specialize') {
            if(t.level!==(data.stage?4:3) || t.branch || t.upgradingTo) return reject('LOCKED');
            if(command.branch!=='power'&&command.branch!=='reach') return reject('UNKNOWN_TYPE');
            state.towers[i]={...t,branch:command.branch};
          } else {
            if(!Object.hasOwn(priorities,command.priority)) return reject('UNKNOWN_TYPE');
            if(command.priority==='air' && !matchups[t.towerType].air) return reject('LOCKED');
            state.towers[i]={...t,priority:command.priority};
          }
          cachedSnapshot=undefined;
          return {requestId:command.requestId,tick:state.tick,accepted:true,entityId:t.id,action:command.type==='SetPriority'?command.priority:command.branch};
        }
        if(command.type==='UseAbility') {
          const key=command.ability;
          if(state.phase!=='combat') return reject('INVALID_PHASE');
          if(!Object.hasOwn(abilities,key)) return reject('UNKNOWN_TYPE');
          if(state.abilities[key]>state.tick) return reject('LOCKED');
          if(key==='nuclear'){
            const cell=command.cell;
            if(!cell || !Number.isInteger(cell.x)||!Number.isInteger(cell.z)||cell.x<0||cell.z<0||
              cell.x>=data.grid.width||cell.z>=data.grid.depth) return reject('OUT_OF_BOUNDS');
            state.strikeCenter=cellToWorld(data.grid,cell);
          }
          state.abilities[key]=state.tick+abilities[key].recharge;
          cachedSnapshot=undefined;
          return {requestId:command.requestId,tick:state.tick,accepted:true,action:key};
        }
        if (command.type === 'BuildTower') {
          const preview = queryBuild(data, snapshot(), command.towerType, command.cell);
          if (!preview.verdict.accepted) return reject(preview.verdict.reason);
          const definition = data.towers.find(tower => tower.type === command.towerType)!;
          const stats = definition.levels.find(level => level.level === 1)!.stats;
          const id = entityId++;
          const position = { x: data.grid.origin.x + command.cell.x + definition.footprint.width / 2,
            z: data.grid.origin.z + command.cell.z + definition.footprint.depth / 2 };
           state.money = spendMoney(state.money, preview.cost);
           towerTiming.set(id, { builtTick: state.tick, nextFireTick: state.tick });
          state.towers.push({ id, towerType: command.towerType, level: 1, cell: { ...command.cell },
            position, footprint: { ...definition.footprint }, state: stats.deployTicks === 0 ? 'ready' : 'deploying',
            deployProgress: stats.deployTicks === 0 ? 1 : 0, cooldownTicks: 0, targetId: null, aimPoint: null });
          cachedSnapshot = undefined;
          emit({ type: 'TowerBuilt', towerId: id, towerType: command.towerType, position });
          return { requestId: command.requestId, tick: state.tick, accepted: true, entityId: id };
        }
        if (command.type === 'UpgradeTower' || command.type === 'SellTower') {
          const preview = command.type === 'UpgradeTower'
            ? queryUpgrade(data, snapshot(), command.towerId) : querySell(data, snapshot(), command.towerId);
          if (!preview.verdict.accepted) return reject(preview.verdict.reason);
          const tower = state.towers.find(t => t.id === command.towerId)!;
          // Reset the ramp on upgrade; remove the entry on sale. Never touch flying payloads.
          laserLocks.delete(tower.id);
          if ('nextLevel' in preview) {
            state.money = spendMoney(state.money, preview.cost);
            const level = preview.nextLevel!;
            if(data.stage){
              towerTiming.set(tower.id,{builtTick:state.tick,nextFireTick:state.tick});
              state.towers=state.towers.map(t=>t.id===tower.id
                ? {...t,upgradingTo:level,state:'deploying',deployProgress:0,cooldownTicks:0,targetId:null,aimPoint:null}:t);
            }else{
              state.towers = state.towers.map(t => t.id === tower.id
                ? { ...t, level, targetId: null, aimPoint: null } : t);
              emit({ type: 'TowerUpgraded', towerId: tower.id, towerType: tower.towerType, level, cost: preview.cost });
            }
          } else {
            state.money = awardBounty(state.money, preview.refund);
            state.towers = state.towers.filter(t => t.id !== tower.id);
            towerTiming.delete(tower.id);
            emit({ type: 'TowerSold', towerId: tower.id, towerType: tower.towerType,
              level: tower.level, position: tower.position, refund: preview.refund });
          }
          cachedSnapshot = undefined;
          return { requestId: command.requestId, tick: state.tick, accepted: true, entityId: tower.id };
        }
        if (command.type === 'StartWave') {
          if ((state.phase !== 'preparing' && state.phase !== 'intermission') || state.wave.next === null) {
            return reject('INVALID_PHASE');
          }
          const bonus=command.manual && state.phase==='intermission' && isCampaign(data)
            ? earlyReward(state.tick-state.intermissionTick-1):0;
          state.money+=bonus;
          state.phase = 'combat';
          state.wave.current = state.wave.next;
          const {healthScale=1,speedScale=1,armorScale=1}=data.waves[state.wave.current-1];
          for(const def of data.enemies) enemiesByType.set(def.type,{...def,
            ...(def.armor && armorScale!==1 ? {armor:def.armor*armorScale} : {}),
            maxHp:healthScale===1?def.maxHp:Math.max(1,Math.round(def.maxHp*healthScale)),speed:def.speed*speedScale});
          state.wave.next = state.wave.current < state.wave.total ? state.wave.current + 1 : null;
          state.wave.elapsedTicks = 0;
          if(data.stage===5){
            const last=data.waves[state.wave.current-1].spawns.at(-1)?.atTick??0;
            crossingTicks=Math.max(convoy.travelTicks,last+90);
          }
          spawnCursor = 0;
          state.wave.pendingSpawns = data.waves[state.wave.current - 1].spawns.length;
          cachedSnapshot = undefined;
          return { requestId: command.requestId, tick: state.tick, accepted: true, ...(bonus?{bonus}:{}) };
        }
        return reject('UNSUPPORTED_COMMAND');
      });
      if (state.phase === 'combat') {
        const finalWave=state.wave.current===state.wave.total;
        const {spawns,healthScale,bossHealthScale=healthScale,speedScale=1,armorScale=1,stormTick,gravityTick} = data.waves[state.wave.current - 1];
        if(hasGravity){
          const age=state.wave.elapsedTicks-(gravityTick??Infinity);
          state.gravityTicks=age<0 ? 0 : Math.max(0,300-age);
        }
        if(hasStorm){
          const age=state.wave.elapsedTicks-(stormTick??Infinity);
          state.stormTicks=age<0 ? 0 : Math.max(0,stormDuration-age);
        }
        const due = dueSpawns(spawns, spawnCursor, state.wave.elapsedTicks);
        spawnCursor = due.cursor;
        state.wave.pendingSpawns = spawns.length - spawnCursor;
        if(data.stage===5) state.convoyRear=rearDistance(path.length,state.wave.total,state.wave.current,state.wave.elapsedTicks+1,crossingTicks);
        for (const entry of due.entries) {
          const definition = enemiesByType.get(entry.enemyType)!;
          const spawned=entry.enemyType==='wasp' ? spawnEnemy(definition,entityId++,air)
            : {...spawnEnemy(definition,entityId++,entry.secondary?south:path,entry.lane),...(entry.secondary?{secondary:true}:{})};
          if(data.stage===5){
            const distance=convoy.entries[convoyLeg(state.wave.current)];
            Object.assign(spawned,path.sample(distance,entry.lane),{pathDistance:distance});
          }
          state.enemies.push(entry.boss?promote(spawned,entry.boss,state.tick,bossHealthScale,finalWave,data.rules,armorScale):spawned);
        }
        // Resolve once before movement, using normal bounty and split handling.
        const strike=state.abilities.nuclear===state.tick+abilities.nuclear.recharge && state.strikeCenter;
        const survivors: EnemySnapshot[] = [];
        // Queue ground traffic front to back at the bottleneck. Flyers can pass overhead.
        let nextSlot=path.length;
        const traffic=data.bottlenecks===undefined ? state.enemies :
          [...state.enemies].sort((a,b)=>b.pathDistance-a.pathDistance || a.id-b.id);
        for (const enemy of traffic) {
          const definition = enemiesByType.get(enemy.enemyType)!;
          const hit=strike && enemy.enemyType!=='flash' &&
            Math.hypot(enemy.position.x-strike.x,enemy.position.z-strike.z)<=abilities.nuclear.radius;
          const target=hit?{...enemy,hp:Math.max(0,enemy.hp-enemy.maxHp*(enemy.boss ? .15 : .6))}:enemy;
          const updated = advanceStatus(target, definition, state.tick);
          record(enemy.status?.burn?.sourceId,target.hp,updated.hp);
          if (updated.hp <= 0) { survivors.push(...settleDeath(updated)); continue; }
          const frozen=state.abilities.freeze-state.tick>abilities.freeze.recharge-abilities.freeze.duration;
          const phase=bossPhase(updated);
          const flying=enemy.enemyType==='wasp';
          const pace=enemy.lane || (flying && air!==path) ? 1+((Math.imul(enemy.id,2654435761)>>>0)/4294967296-.5)*.28 : 1;
          const speed=updated.boss?bossStats[updated.boss].speed*speedScale*(finalWave ? combat.finalSpeed/100 : 1)*(1+combat.phaseSpeed/100*(phase-1)):definition.speed*pace;
          const age=state.tick-(enemy.born??state.tick);
          const road=roadFor(enemy);
          if(age>0 && ((enemy.boss==='matriarch' && age%180===0) ||
            (enemy.boss==='eclipse' && age%240===0))){
            const runner=enemiesByType.get(enemy.boss==='eclipse'?'flash':'runner');
            if(runner) for(const lane of [-.33,.33]){
              const distance=Math.max(0,enemy.pathDistance-.8);
              survivors.push({...spawnEnemy(runner,entityId++,road,lane),...road.sample(distance,lane),
                ...(enemy.secondary?{secondary:true}:{}),pathDistance:distance,bounty:0});
            }
          }
          if(enemy.boss==='queen' && age>0 && age%150===0) {
            for(const i of [0,1]) {
              const offset=air===path?i*.68:1.1+i*.86;
              const distance=Math.max(0,enemy.pathDistance-offset);
              survivors.push({...spawnEnemy(definition,entityId++,air),...air.sample(distance),pathDistance:distance,bounty:2});
            }
          }
          const moving=phase===2?{...updated,armor:combat.phaseTwoArmor*armorScale}:phase===3?{...updated,armor:combat.phaseThreeArmor*armorScale}:updated;
          const nimble=enemy.enemyType==='flash';
          const merging=!nimble && !flying && road.laneSpread(enemy.pathDistance)<1;
          const moved = moveEnemy(moving,frozen && !nimble?0:speed*movementFactor(updated,state.tick)*(state.gravityTicks && !flying?1.25:1),flying?air:road,merging?nextSlot:undefined);
          if(merging) nextSlot=moved.enemy.pathDistance-(enemy.boss ? .98 : .57);
          const caught=state.convoyRear!==undefined && moved.enemy.pathDistance>=state.convoyRear-.65;
          if (!caught && !moved.escaped) survivors.push(dig(moved.enemy,road));
          else {
            const leakDamage = enemy.leakDamage ?? definition.leakDamage;
            state.baseDurability = applyLeak(state.baseDurability, leakDamage);
            emit({ type: 'EnemyEscaped', enemyId: enemy.id, position: moved.enemy.position,
              leakDamage });
          }
        }
        state.enemies = (hasGuardian?shieldAllies(survivors):survivors).sort((a, b) => a.id - b.id);
        if (state.baseDurability === 0) endMatch('lost');
      }
      if (state.phase !== 'lost' && state.phase !== 'won') {
        state.towers = state.towers.map(tower => {
          const definition=towersByType.get(tower.towerType)!;
          const next=definition.levels.find(l=>l.level===(tower.upgradingTo??tower.level))!;
          const baseStats=matchStats(next.stats,tower.towerType,state);
          const normal=specialize(baseStats,tower.towerType,tower.branch);
          const surge=state.abilities.surge-state.tick>abilities.surge.recharge-abilities.surge.duration;
          const stats=surge||state.stormTicks ? {...normal,damage:normal.damage*(surge?1.5:1),
            range:effectiveRange(normal.range,state)}:normal;
          const timing = towerTiming.get(tower.id)!;
          let updated = advanceTower(tower, timing, stats.deployTicks, state.tick);
          if(tower.upgradingTo && updated.state==='ready'){
            updated={...updated,level:next.level,upgradingTo:undefined};
            emit({type:'TowerUpgraded',towerId:tower.id,towerType:tower.towerType,level:next.level,cost:next.cost});
          }
          const target = state.phase !== 'combat' || updated.state !== 'ready' ? null
              : selectTarget(state.enemies, updated.position, stats.range, tower.towerType,tower.priority);
          let laserMultiplier = 1;
          if (stats.weapon?.kind === 'laser') {
            const advanced = advanceLaserLock(laserLocks.get(tower.id) ?? { targetId: null, ticks: 0 },
              target, tower.position, stats.range, state.tick, stats.weapon.rampTicks, stats.weapon.maxMultiplier);
            laserLocks.set(tower.id, advanced.lock);
            laserMultiplier = advanced.multiplier;
          }
          if (stats.weapon?.kind==='electric') {
            updated={...updated,electricEnds:target && state.tick<timing.nextFireTick
              ? electricTargets(target,state.enemies,tower.position,stats.range,tower.priority).map(e=>e.position)
              : undefined};
          }
          if (!target) return updated;
          updated = { ...updated, targetId: target.id, aimPoint: { ...target.position } };
          if (state.tick >= timing.nextFireTick) {
            const attackId = entityId++;
            const attack = fireWeapon(attackId, tower.id, tower.position, target, state.enemies, data.stage ? {...stats,matchup:tower.towerType} : stats, state.tick, laserMultiplier,tower.priority);
            const arcs=attack.kind==='instant' && stats.weapon?.kind==='electric' ? attack.hits.map(e=>e.position) : undefined;
            if(arcs) updated={...updated,electricEnds:arcs};
            timing.nextFireTick = state.tick + stats.cooldownTicks;
            updated = { ...updated, cooldownTicks: stats.cooldownTicks };
            emit({ type: 'ShotFired', ...(target.enemyType === 'wasp' ? {airborne:true} : {}), towerId: tower.id, projectileId: attackId,
              from: tower.position,
              ...(arcs ? {arcs} : {}),
              impactPoint: attack.kind === 'instant' ? attack.point : attack.projectile.impactPoint });
            if (attack.kind !== 'instant') projectiles.push(attack);
            else {
              const hits = new Map(attack.hits.map(enemy => [enemy.id, enemy]));
              state.enemies = state.enemies.map(enemy => {
                const hit=hits.get(enemy.id);
                if(!hit) return enemy;
                record(tower.id,enemy.hp,hit.hp);
                const burn=hit.status?.burn;
                if(stats.weapon?.kind==='cone' && burn && burn.damage===stats.weapon.burn.damage*matchupFactor(data.stage?tower.towerType:undefined,enemy.enemyType))
                  return {...hit,status:{...hit.status,burn:{...burn,sourceId:tower.id}}};
                return hit;
              }).filter(enemy => enemy.hp > 0);
              emit({ type: 'Impact', ...(target.enemyType==='wasp' ? {airborne:true} : {}), projectileId: attackId, position: attack.point,
                radius: attack.radius, hitEnemyIds: attack.hits.map(enemy => enemy.id) });
              for (const enemy of attack.hits) if (enemy.hp <= 0) state.enemies.push(...settleDeath(enemy));
              if(attack.hits.some(e=>e.boss==='guardian' && e.hp<=0)) state.enemies=shieldAllies(state.enemies);
              state.enemies.sort((a, b) => a.id - b.id);
            }
          }
          return updated;
        });
        const flying: Flying[] = [];
        for (const previous of projectiles) {
          const projectile = previous.kind === 'shell'
            ? { kind: 'shell' as const, projectile: advanceShell(previous.projectile) }
            : { kind: 'missile' as const, projectile: advanceHomingMissile(previous.projectile, state.enemies) };
          if (projectile.kind === 'shell'
            ? projectile.projectile.elapsedTicks < projectile.projectile.travelTicks : !projectile.projectile.detonated) {
            flying.push(projectile); continue;
          }
          const payload = projectile.projectile;
          const impact = projectile.kind === 'missile'
            ? detonateMissile(projectile.projectile, state.enemies, state.tick)
            : splashDamage(state.enemies, payload.impactPoint, payload.blastRadius, payload.damage, payload, state.tick, true);
          const airborne = projectile.kind === 'missile' && state.enemies.some(e =>
            e.id === projectile.projectile.targetId && e.enemyType === 'wasp');
          const prior=new Map(state.enemies.map(e=>[e.id,e.hp]));
          for(const hit of [...impact.survivors,...impact.deaths]) record(payload.sourceTowerId,prior.get(hit.id)??0,hit.hp);
          state.enemies = impact.deaths.some(e=>e.boss==='guardian')?shieldAllies(impact.survivors):impact.survivors;
          emit({ type: 'Impact', ...(airborne ? {airborne:true} : {}), projectileId: payload.id, position: payload.impactPoint,
            radius: payload.blastRadius, hitEnemyIds: impact.hitEnemyIds });
          for (const enemy of impact.deaths) {
            state.enemies.push(...settleDeath(enemy));
          }
          state.enemies.sort((a, b) => a.id - b.id);
        }
        projectiles = flying;
        state.projectiles = projectiles.map(item => item.kind === 'shell'
          ? shellSnapshot(item.projectile) : missileSnapshot(item.projectile));
        // A later tower/projectile may kill a locked target during this same tick.
        // Clear immediately, but never call advance twice for a surviving lock (C=1 must ramp).
        state.towers = state.towers.map(tower => {
          const dealt=damage.get(tower.id);
          if(dealt!==undefined && dealt!==tower.damageDealt) tower={...tower,damageDealt:dealt};
          const lock = laserLocks.get(tower.id);
          if (!lock || lock.targetId === null || state.enemies.some(enemy => enemy.id === lock.targetId && enemy.hp > 0)) return tower;
          laserLocks.set(tower.id, { targetId: null, ticks: 0, lastTick: state.tick });
          return { ...tower, targetId: null, aimPoint: null };
        });
      }
      if (state.phase === 'combat') {
        if ((data.stage!==5 || state.wave.elapsedTicks+1>=crossingTicks) && isWaveComplete(state.wave.pendingSpawns, state.enemies.length, state.projectiles.length)) {
          rewards?.awardMilestone(state.wave.current,emit);
          emit({ type: 'WaveEnded', wave: state.wave.current });
          state.wave.completed++;
          if (state.wave.completed === state.wave.total) endMatch('won');
          else { state.phase = 'intermission'; state.intermissionTick=state.tick; }
        } else state.wave.elapsedTicks++;
      }
      if(state.phase!=='combat' && state.gravityTicks) state.gravityTicks=0;
      if(state.phase!=='combat' && state.stormTicks) state.stormTicks=0;
      if (!terminal) cachedSnapshot = undefined;
      return detachedReadonly(results);
    },
    snapshot,
    drainEvents() {
      const batch = events;
      events = [];
      return Object.freeze(batch);
    },
  };
}
