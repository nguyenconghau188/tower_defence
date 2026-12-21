import type {Stage} from './stages';
import type {BattleRules} from './rules';
import type { Cell, EnemyType, Level, TowerType, VecXZ } from './types';

export interface Footprint { readonly width: number; readonly depth: number }
export interface TankStats {
  readonly damageBonusPercent?: number;
  readonly matchup?:TowerType;
  readonly damage: number; readonly range: number; readonly cooldownTicks: number;
  readonly shellSpeed: number; readonly blastRadius: number; readonly deployTicks: number;
  readonly armorPierce?: number; readonly minDamageRatio?: number; readonly minDamage?: number;
  readonly weapon?: WeaponSpec;
}
export interface SlowSpec { readonly factor: number; readonly durationTicks: number }
export interface BurnSpec { readonly damage: number; readonly durationTicks: number; readonly intervalTicks: number }
/** Shared payload contracts; CP-11/12 supply unit definitions and dispatch. */
export type WeaponSpec =
  | Readonly<{ kind: 'shell' | 'homing' | 'direct' }>
  | Readonly<{ kind: 'pulse'; slow: SlowSpec }>
  | Readonly<{ kind: 'electric' }>
  | Readonly<{ kind: 'line'; width: number; pierceLimit?: number }>
  | Readonly<{ kind: 'cone'; halfAngle: number; burn: BurnSpec }>
  | Readonly<{ kind: 'laser'; rampTicks: number; maxMultiplier: number }>;
export interface TowerDefinition {
  readonly type: TowerType; readonly footprint: Footprint; readonly unlockWave: number;
  readonly levels: readonly Readonly<{ level: Level; cost: number; refund: number; stats: TankStats }>[];
}
export interface EnemyDefinition {
  readonly type: EnemyType; readonly maxHp: number; readonly speed: number;
  readonly bounty: number; readonly leakDamage: number;
  readonly armor?: number; readonly slowResist?: number;
  readonly regenRate?: number; readonly regenDelayTicks?: number;
  readonly splitOnDeath?: Readonly<{ enemyType: EnemyType; count: number;
    childBounty?: number; childLeakDamage?: number }>;
}
export interface SpawnDefinition { readonly secondary?:boolean; readonly lane?:number; readonly boss?:import('./types').Boss; readonly atTick: number; readonly enemyType: EnemyType }
export interface GameConfig {
  readonly stage?:Stage;
  readonly rules?: BattleRules;
  readonly id: string;
  readonly grid: Readonly<{ origin: VecXZ; width: number; depth: number;
    pathCells: readonly Cell[]; blockedCells: readonly Cell[]; cutouts?: readonly Cell[] }>;
  readonly path: readonly VecXZ[];
  readonly bottlenecks?:readonly Readonly<{center:number;length:number;taper:number}>[];
  readonly flight?:Readonly<{start:VecXZ; arc:number}>;
  readonly secondaryPath?:readonly VecXZ[];
  readonly mergeDistance?:number;
  readonly bendRadius?:number;
  readonly towers: readonly TowerDefinition[];
  readonly enemies: readonly EnemyDefinition[];
  readonly waves: readonly Readonly<{ spawns: readonly SpawnDefinition[]; stormTick?:number; gravityTick?:number; healthScale?:number; bossHealthScale?:number; speedScale?:number; armorScale?:number }>[];
  readonly startingMoney: number; readonly baseDurability: number;
}

export function isCampaign(config:GameConfig):boolean {
  return config.stage!==undefined || config.id==='level-1-mining-outpost';
}

const towerTypes = ['gatling', 'tank', 'missile', 'pulse', 'railgun', 'flame', 'laser', 'lance'];
const enemyTypes = ['burrower','flash', 'swarm', 'runner', 'beast', 'armored', 'regenerator', 'electricResistant', 'splitter', 'wasp'];
function fail(path: string, detail: string): never { throw new Error(`${path}: ${detail}`); }
function object(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(path, 'expected object');
  return value as Record<string, unknown>;
}
function array(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) fail(path, 'expected array');
  for (let i = 0; i < value.length; i++) {
    if (!(i in value) || !Object.prototype.hasOwnProperty.call(value, i)) fail(`${path}[${i}]`, 'missing entry');
  }
  return value;
}
function number(value: unknown, path: string, minimum: number, integer = false): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum ||
      (integer && !Number.isSafeInteger(value))) fail(path, `expected finite ${integer ? 'integer ' : ''}>= ${minimum}`);
  return value;
}
function positive(value: unknown, path: string): number {
  const result = number(value, path, 0);
  if (result === 0) fail(path, 'expected positive number');
  return result;
}
function ratio(value: unknown, path: string): void {
  if (number(value, path, 0) > 1) fail(path, 'expected 0..1');
}
function point(value: unknown, path: string): VecXZ {
  const p = object(value, path);
  for (const axis of ['x', 'z']) {
    if (typeof p[axis] !== 'number' || !Number.isFinite(p[axis])) fail(`${path}.${axis}`, 'expected finite number');
  }
  return p as unknown as VecXZ;
}
function unique(value: unknown, set: Set<unknown>, path: string): void {
  if (set.has(value)) fail(path, 'duplicate value');
  set.add(value);
}

/** Runtime validation accepts unknown so malformed external content fails with a field path. */
export function validateConfig(value: unknown): asserts value is GameConfig {
  const c = object(value, 'config');
  if (typeof c.id !== 'string' || !c.id.trim()) fail('config.id', 'expected nonempty ID');
  number(c.startingMoney, 'config.startingMoney', 0, true);
  positive(c.baseDurability, 'config.baseDurability');
  const g = object(c.grid, 'config.grid');
  const origin = point(g.origin, 'config.grid.origin');
  const width = number(g.width, 'config.grid.width', 1, true);
  const depth = number(g.depth, 'config.grid.depth', 1, true);
  const pathCells = new Set<string>();
  const blocked = new Set<string>();
  for (const [field, cells] of [['pathCells', pathCells], ['blockedCells', blocked], ['cutouts', blocked]] as const) {
    if(field==='cutouts' && g[field]===undefined) continue;
    array(g[field], `config.grid.${field}`).forEach((entry, i) => {
      const p = point(entry, `config.grid.${field}[${i}]`);
      number(p.x, `config.grid.${field}[${i}].x`, 0, true);
      number(p.z, `config.grid.${field}[${i}].z`, 0, true);
      if (p.x >= width || p.z >= depth) fail(`config.grid.${field}[${i}]`, 'out of bounds');
      unique(`${p.x},${p.z}`, cells, `config.grid.${field}[${i}]`);
      if (field !== 'pathCells' && pathCells.has(`${p.x},${p.z}`)) fail(`config.grid.${field}[${i}]`, 'overlaps path');
    });
  }
  function validateRoad(raw:unknown){
    const path = array(raw, 'config.path').map((p, i) => point(p, `config.path[${i}]`));
    if (path.length < 2) fail('config.path', 'requires at least two waypoints');
    const covered = (p: VecXZ, field: string) => {
      const x = Math.floor(p.x - origin.x), z = Math.floor(p.z - origin.z);
      if (!pathCells.has(`${x},${z}`)) fail(field, 'path not covered by grid.pathCells');
    };
    path.forEach((p, i) => {
      covered(p, `config.path[${i}]`);
      if (i === 0) return;
      const a = path[i - 1], dx = p.x - a.x, dz = p.z - a.z;
      if (!Number.isFinite(Math.hypot(dx, dz)) || (dx === 0 && dz === 0)) fail(`config.path[${i}]`, 'invalid/zero length segment');
      // Partition at grid crossings: every open segment must lie in a declared path cell.
      const cuts = [0, 1];
      for (const [start, delta, offset, size] of [[a.x, dx, origin.x, width], [a.z, dz, origin.z, depth]]) {
        if (delta === 0) continue;
        const minCoord = Math.min(start, start + delta);
        const maxCoord = Math.max(start, start + delta);
        const minLine = Math.max(0, Math.floor(minCoord - offset));
        const maxLine = Math.min(size, Math.ceil(maxCoord - offset));
        for (let line = minLine; line <= maxLine; line++) {
          const t = (offset + line - start) / delta;
          if (t > 0 && t < 1) cuts.push(t);
        }
      }
      cuts.sort((a, b) => a - b);
      for (let j = 1; j < cuts.length; j++) {
        const t = (cuts[j - 1] + cuts[j]) / 2;
        covered({ x: a.x + dx * t, z: a.z + dz * t }, `config.path[${i}]`);
      }
    });
  }
  validateRoad(c.path);
  if(c.secondaryPath!==undefined){
    validateRoad(c.secondaryPath);
    if(c.stage!==4 || c.mergeDistance!==undefined) positive(c.mergeDistance,'config.mergeDistance');
  }
  const towerIds = new Set<unknown>();
  array(c.towers, 'config.towers').forEach((entry, i) => {
    const f = `config.towers[${i}]`, t = object(entry, f);
    if (!towerTypes.includes(t.type as string)) fail(`${f}.type`, 'unknown tower type');
    unique(t.type, towerIds, `${f}.type`);
    number(t.unlockWave, `${f}.unlockWave`, 1, true);
    const footprint = object(t.footprint, `${f}.footprint`);
    number(footprint.width, `${f}.footprint.width`, 1, true);
    number(footprint.depth, `${f}.footprint.depth`, 1, true);
    const levels = array(t.levels, `${f}.levels`), seen = new Set<unknown>();
    if (levels.length === 0) fail(`${f}.levels`, 'requires level 1');
    levels.forEach((entry, j) => {
      const l = `${f}.levels[${j}]`, level = object(entry, l);
      if (![1, 2, 3, 4].includes(level.level as number)) fail(`${l}.level`, 'expected level 1..4');
      unique(level.level, seen, `${l}.level`);
      number(level.cost, `${l}.cost`, 0, true);
      number(level.refund, `${l}.refund`, 0, true);
      const stats = object(level.stats, `${l}.stats`);
      for (const key of ['damage', 'range', 'shellSpeed']) positive(stats[key], `${l}.stats.${key}`);
      number(stats.cooldownTicks, `${l}.stats.cooldownTicks`, 1, true);
      number(stats.deployTicks, `${l}.stats.deployTicks`, 0, true);
      number(stats.blastRadius, `${l}.stats.blastRadius`, 0);
      for (const key of ['armorPierce', 'minDamageRatio']) {
        if (stats[key] !== undefined) ratio(stats[key], `${l}.stats.${key}`);
      }
      if (stats.minDamage !== undefined) number(stats.minDamage, `${l}.stats.minDamage`, 0);
      if (stats.weapon !== undefined) {
        const p = `${l}.stats.weapon`, w = object(stats.weapon, p);
        switch (w.kind) {
          case 'shell': case 'homing': case 'direct': break;
          case 'pulse': {
            const s = object(w.slow, `${p}.slow`);
            ratio(s.factor, `${p}.slow.factor`);
            number(s.durationTicks, `${p}.slow.durationTicks`, 1, true);
            break;
          }
          case 'electric': break;
          case 'line':
            number(w.width, `${p}.width`, 0);
            if (w.pierceLimit !== undefined) number(w.pierceLimit, `${p}.pierceLimit`, 1, true);
            break;
          case 'cone': {
            if (number(w.halfAngle, `${p}.halfAngle`, 0) > Math.PI) fail(`${p}.halfAngle`, 'expected 0..PI radians');
            const b = object(w.burn, `${p}.burn`);
            positive(b.damage, `${p}.burn.damage`);
            number(b.durationTicks, `${p}.burn.durationTicks`, 1, true);
            number(b.intervalTicks, `${p}.burn.intervalTicks`, 1, true);
            break;
          }
          case 'laser':
            number(w.rampTicks, `${p}.rampTicks`, 1, true);
            number(w.maxMultiplier, `${p}.maxMultiplier`, 1);
            break;
          default: fail(`${p}.kind`, 'unknown weapon kind');
        }
      }
    });
    if (!seen.has(1)) fail(`${f}.levels`, 'requires level 1');
    if ((seen.has(3) && !seen.has(2)) || (seen.has(4) && !seen.has(3))) fail(`${f}.levels`, 'requires contiguous levels');
  });
  const enemies = new Set<unknown>();
  array(c.enemies, 'config.enemies').forEach((entry, i) => {
    const f = `config.enemies[${i}]`, e = object(entry, f);
    if (!enemyTypes.includes(e.type as string)) fail(`${f}.type`, 'unknown enemy type');
    unique(e.type, enemies, `${f}.type`);
    for (const key of ['maxHp', 'speed', 'leakDamage']) positive(e[key], `${f}.${key}`);
    number(e.bounty, `${f}.bounty`, 0, true);
    for (const key of ['armor', 'regenRate']) if (e[key] !== undefined) number(e[key], `${f}.${key}`, 0);
    if (e.slowResist !== undefined) ratio(e.slowResist, `${f}.slowResist`);
    if (e.regenDelayTicks !== undefined) number(e.regenDelayTicks, `${f}.regenDelayTicks`, 0, true);
  });
  const definitions = c.enemies as Record<string, unknown>[];
  const splits = new Map<unknown, unknown>();
  definitions.forEach((e, i) => {
    if (e.splitOnDeath === undefined) return;
    const p = `config.enemies[${i}].splitOnDeath`, split = object(e.splitOnDeath, p);
    number(split.count, `${p}.count`, 1, true);
    if (split.childBounty !== undefined) number(split.childBounty, `${p}.childBounty`, 0, true);
    if (split.childLeakDamage !== undefined) number(split.childLeakDamage, `${p}.childLeakDamage`, 0);
    if (!enemies.has(split.enemyType)) fail(`${p}.enemyType`, 'unknown enemy reference');
    splits.set(e.type, split.enemyType);
  });
  definitions.forEach((e, i) => {
    const seen = new Set<unknown>();
    let type = e.type;
    while (splits.has(type)) {
      if (seen.has(type)) fail(`config.enemies[${i}].splitOnDeath`, 'cyclic split chain');
      seen.add(type); type = splits.get(type);
    }
  });
  if(c.bottlenecks!==undefined) array(c.bottlenecks,'config.bottlenecks').forEach((item,i)=>{
    const field='config.bottlenecks['+i+']', section=object(item,field);
    for(const key of ['center','length','taper']) positive(section[key],field+'.'+key);
  });
  if(c.flight!==undefined){
    const flight=object(c.flight,'config.flight'),start=object(flight.start,'config.flight.start');
    for(const n of [start.x,start.z,flight.arc]) if(typeof n!=='number'||!Number.isFinite(n)) fail('config.flight','invalid route');
  }
  if(c.bendRadius!==undefined) positive(c.bendRadius,'config.bendRadius');
  const waves = array(c.waves, 'config.waves');
  if (waves.length === 0) fail('config.waves', 'requires at least one wave');
  waves.forEach((entry, i) => {
    const f = `config.waves[${i}]`, w = object(entry, f);
    if(w.gravityTick!==undefined) number(w.gravityTick,f+'.gravityTick',0,true);
    if(w.armorScale!==undefined) number(w.armorScale,f+'.armorScale',0);
    if(w.stormTick!==undefined) number(w.stormTick,f+'.stormTick',0,true);
    for(const key of ['healthScale','bossHealthScale','speedScale']) if(w[key]!==undefined) positive(w[key],f+'.'+key);
    let previous = -1;
    array(w.spawns, `${f}.spawns`).forEach((entry, j) => {
      const s = `${f}.spawns[${j}]`, spawn = object(entry, s);
      if(spawn.secondary!==undefined && (typeof spawn.secondary!=='boolean'||!c.secondaryPath||spawn.enemyType==='wasp')) fail(s+'.secondary','invalid route');
      if(spawn.lane!==undefined && (typeof spawn.lane!=='number'||!Number.isFinite(spawn.lane)||Math.abs(spawn.lane)>.5)) fail(s+'.lane','invalid lane');
      if (spawn.boss!==undefined) {
        const forms={eclipse:'beast',hunter:'beast',breaker:'beast',matriarch:'beast',guardian:'beast',scorpion:'armored',queen:'wasp',lord:'beast'} as const;
        if(typeof spawn.boss!=='string'||!Object.hasOwn(forms,spawn.boss)||
           forms[spawn.boss as keyof typeof forms]!==spawn.enemyType) fail(s+'.boss','invalid boss or species');
      }
      const tick = number(spawn.atTick, `${s}.atTick`, 0, true);
      if (tick < previous) fail(`${s}.atTick`, 'spawn order must be nondecreasing');
      previous = tick;
      if (!enemies.has(spawn.enemyType)) fail(`${s}.enemyType`, 'unknown enemy reference');
    });
  });
}
