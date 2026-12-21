import type { Footprint } from './config';

export type DeepReadonly<T> = T extends object
  ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T;
export type EntityId = number;
export type RequestId = string;
export type TowerType = 'gatling' | 'tank' | 'missile' | 'pulse' | 'railgun' | 'flame' | 'laser' | 'lance';
export type EnemyType = 'burrower' | 'flash' | 'swarm' | 'runner' | 'beast' | 'armored' | 'regenerator' | 'electricResistant' | 'splitter' | 'wasp';
export type Boss = 'eclipse'|'hunter'|'breaker'|'matriarch'|'guardian'|'scorpion'|'queen'|'lord';
export type Branch = 'power'|'reach';
export type Priority = 'first'|'strong'|'weak'|'air';
export type Ability = 'freeze'|'surge'|'nuclear';
export type Level = 1 | 2 | 3 | 4;
export type Phase = 'preparing' | 'combat' | 'intermission' | 'won' | 'lost';
export type VecXZ = Readonly<{ x: number; z: number }>;
export type Cell = VecXZ;
export type Command =
  | Readonly<{ type: 'BuildTower'; requestId: RequestId; towerType: TowerType; cell: Cell }>
  | Readonly<{ type: 'StartWave'; requestId: RequestId; manual?: boolean }>
  | Readonly<{ type: 'SetPriority'; requestId: RequestId; towerId:number; priority:Priority }>
  | Readonly<{ type: 'Specialize'; requestId: RequestId; towerId:number; branch:Branch }>
  | Readonly<{ type: 'UseAbility'; requestId: RequestId; ability:Ability; cell?:Cell }>
  | Readonly<{ type: 'UpgradeTower'; requestId: RequestId; towerId: EntityId }>
  | Readonly<{ type: 'SellTower'; requestId: RequestId; towerId: EntityId }>;
export type RejectReason = 'INVALID_PHASE' | 'OUT_OF_BOUNDS' | 'BLOCKED_CELL'
  | 'OCCUPIED' | 'INSUFFICIENT_FUNDS' | 'UNKNOWN_TYPE' | 'LOCKED'
  | 'NOT_FOUND' | 'MAX_LEVEL' | 'UNSUPPORTED_COMMAND' | 'DUPLICATE_REQUEST';
export type CommandResult = Readonly<{ requestId: RequestId; tick: number } & (
  { accepted: true; entityId?: EntityId; action?:Priority|Ability|Branch; bonus?:number } | { accepted: false; reason: RejectReason }
)>;
export interface TowerSnapshot {
  readonly branch?:Branch; readonly priority?:Priority; readonly damageDealt?:number;
  readonly id: EntityId; readonly towerType: TowerType; readonly level: Level;
  readonly cell: Cell; readonly position: VecXZ; readonly footprint: Footprint;
  readonly upgradingTo?: Level;
  readonly state: 'deploying' | 'ready'; readonly deployProgress: number;
  readonly cooldownTicks: number; readonly targetId: EntityId | null;
  readonly aimPoint: VecXZ | null;
  readonly electricEnds?: readonly VecXZ[];
}
export interface EnemySnapshot {
  readonly secondary?:boolean; readonly buried?:boolean; readonly shielded?:boolean;
  readonly lane?:number;
  readonly routeLength?:number;
  readonly boss?:Boss; readonly born?:number;
  readonly id: EntityId; readonly enemyType: EnemyType;
  readonly position: VecXZ; readonly direction: VecXZ; readonly pathDistance: number;
  readonly hp: number; readonly maxHp: number;
  readonly armor?: number;
  readonly slowResist?: number;
  readonly status?: EnemyStatus;
  readonly generation?: 0 | 1;
  /** Per-instance split-child economy; absent means use the type definition. */
  readonly bounty?: number;
  readonly leakDamage?: number;
}
export interface EnemyStatus {
  readonly slow?: Readonly<{ factor: number; expiresTick: number }>;
  readonly burn?: Readonly<{ sourceId?:number; damage: number; intervalTicks: number; nextTick: number; expiresTick: number }>;
  readonly lastDamageTick?: number;
}
interface ProjectileSnapshotBase {
  readonly id: EntityId; readonly sourceTowerId: EntityId;
  readonly position: VecXZ; readonly impactPoint: VecXZ; readonly flightProgress: number;
}
export type ProjectileSnapshot =
  | (ProjectileSnapshotBase & Readonly<{ kind: 'shell' }>)
  | (ProjectileSnapshotBase & Readonly<{ kind: 'missile'; targetId: EntityId; lostTarget: boolean }>);
export interface MatchRewards {
  eliteLimit: number;
  power: Partial<Record<TowerType, number>>;
}
export type RewardEvent =
  | { type: 'EliteSlotsGained'; amount: number; limit: number }
  | { type: 'TowerPowerGained'; towerType: TowerType; amount?: number };
export type SimSnapshot = DeepReadonly<{
  rewards?: MatchRewards;
  stormTicks?:number;
  gravityTicks?:number;
  convoyRear?:number;
  strikeCenter?:VecXZ;
  abilities?:Record<Ability,number>;
  intermissionTick?:number;
  tick: number; phase: Phase; money: number; baseDurability: number;
  wave: { current: number; completed: number; total: number; elapsedTicks: number;
    pendingSpawns: number; next: number | null };
  towers: TowerSnapshot[]; enemies: EnemySnapshot[]; projectiles: ProjectileSnapshot[];
}>;
export type EventPayload = (RewardEvent & { drop?: VecXZ; airborne?: boolean })
   | { type: 'TowerBuilt'; towerId: EntityId; towerType: TowerType; position: VecXZ }
   | { type: 'TowerUpgraded'; towerId: EntityId; towerType: TowerType; level: Level; cost: number }
   | { type: 'TowerSold'; towerId: EntityId; towerType: TowerType; level: Level; position: VecXZ; refund: number }
  | { type: 'ShotFired'; arcs?: readonly VecXZ[]; airborne?: boolean; towerId: EntityId; projectileId: EntityId; from: VecXZ; impactPoint: VecXZ }
  | { type: 'Impact'; airborne?: boolean; projectileId: EntityId; position: VecXZ; radius: number; hitEnemyIds: readonly EntityId[] }
  | { type: 'EnemyDied'; enemyId: EntityId; enemyType: EnemyType; position: VecXZ; bounty: number }
  | { type: 'EnemyEscaped'; enemyId: EntityId; position: VecXZ; leakDamage: number }
  | { type: 'WaveEnded'; wave: number }
  | { type: 'MatchEnded'; outcome: 'won' | 'lost' };
export type SimEvent = DeepReadonly<{ id: number; tick: number } & EventPayload>;
export interface Simulation {
  dispatch(command: Command): void;
  step(): readonly CommandResult[];
  snapshot(): SimSnapshot;
  drainEvents(): readonly SimEvent[];
}
export type BuildPreview = DeepReadonly<{
  cells: Cell[]; cost: number;
  verdict: { accepted: true } | { accepted: false; reason: RejectReason };
}>;

/** Copy plain DTOs and freeze every level; never exposes caller/internal references. */
export function detachedReadonly<T>(value: T): DeepReadonly<T> {
  if (Array.isArray(value)) {
    return Object.freeze(value.map(item => detachedReadonly(item))) as DeepReadonly<T>;
  }
  if (value !== null && typeof value === 'object') {
    const copy: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) copy[key] = detachedReadonly(item);
    return Object.freeze(copy) as DeepReadonly<T>;
  }
  return value as DeepReadonly<T>;
}
