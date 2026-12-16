import { SIM_DT } from './clock';
import type { TankStats } from './config';
import type { EntityId, ProjectileSnapshot, VecXZ } from './types';
import type { EnemySnapshot } from './types';
import type { DamageOptions } from './damage';

export interface Shell extends DamageOptions {
  readonly id: EntityId; readonly sourceTowerId: EntityId;
  readonly from: VecXZ; readonly impactPoint: VecXZ;
  readonly damage: number; readonly blastRadius: number; readonly speed: number;
  readonly travelTicks: number; readonly elapsedTicks: number;
}

export function createShell(id: EntityId, sourceTowerId: EntityId, from: VecXZ, aim: VecXZ, stats: TankStats): Shell {
  const distance = Math.hypot(aim.x - from.x, aim.z - from.z);
  return { id, sourceTowerId, from: { ...from }, impactPoint: { ...aim }, damage: stats.damage,
    matchup:stats.matchup, armorPierce: stats.armorPierce, minDamage: stats.minDamage, minDamageRatio: stats.minDamageRatio,
    blastRadius: stats.blastRadius, speed: stats.shellSpeed,
    travelTicks: Math.max(1, Math.ceil(distance / (stats.shellSpeed * SIM_DT))), elapsedTicks: 0 };
}

export interface HomingMissile extends DamageOptions {
  readonly id: EntityId; readonly sourceTowerId: EntityId; readonly targetId: EntityId;
  readonly position: VecXZ; readonly impactPoint: VecXZ; readonly speed: number;
  readonly damage: number; readonly blastRadius: number; readonly detonated: boolean;
  readonly lostTarget: boolean;
  readonly distanceTravelled: number;
}

export function createHomingMissile(id: EntityId, sourceTowerId: EntityId, from: VecXZ,
  target: EnemySnapshot, stats: TankStats): HomingMissile {
  return { id, sourceTowerId, targetId: target.id, position: { ...from }, impactPoint: { ...target.position },
    speed: stats.shellSpeed, damage: stats.damage, blastRadius: stats.blastRadius,
    matchup:stats.matchup, armorPierce: stats.armorPierce, minDamage: stats.minDamage, minDamageRatio: stats.minDamageRatio,
    detonated: false, lostTarget: false, distanceTravelled: 0 };
}

/** Loss is permanent: fly to last observed position, never reacquire or select another ID. */
export function advanceHomingMissile(missile: HomingMissile, enemies: readonly EnemySnapshot[]): HomingMissile {
  if (missile.detonated) return missile;
  const target = missile.lostTarget ? undefined : enemies.find(e => e.id === missile.targetId && !e.buried && e.hp > 0);
  const aim = target ? target.position : missile.impactPoint;
  const dx = aim.x - missile.position.x, dz = aim.z - missile.position.z;
  const distance = Math.hypot(dx, dz), step = missile.speed * SIM_DT;
  const detonated = distance <= step;
  return { ...missile, impactPoint: { ...aim }, lostTarget: !target,
    distanceTravelled: missile.distanceTravelled + Math.min(distance, step),
    position: detonated ? { ...aim } : { x: missile.position.x + dx / distance * step,
      z: missile.position.z + dz / distance * step }, detonated };
}

export function missileSnapshot(missile: HomingMissile): ProjectileSnapshot {
  const remaining = Math.hypot(missile.impactPoint.x - missile.position.x, missile.impactPoint.z - missile.position.z);
  const total = missile.distanceTravelled + remaining;
  return { id: missile.id, kind: 'missile', sourceTowerId: missile.sourceTowerId,
    position: { ...missile.position }, impactPoint: { ...missile.impactPoint },
    flightProgress: total === 0 ? 1 : missile.distanceTravelled / total,
    targetId: missile.targetId, lostTarget: missile.lostTarget };
}

export function advanceShell(shell: Shell): Shell {
  return { ...shell, elapsedTicks: Math.min(shell.travelTicks, shell.elapsedTicks + 1) };
}

export function shellSnapshot(shell: Shell): ProjectileSnapshot {
  const progress = shell.elapsedTicks / shell.travelTicks;
  return { id: shell.id, kind: 'shell', sourceTowerId: shell.sourceTowerId,
    position: { x: shell.from.x + (shell.impactPoint.x - shell.from.x) * progress,
      z: shell.from.z + (shell.impactPoint.z - shell.from.z) * progress },
    impactPoint: { ...shell.impactPoint }, flightProgress: progress };
}
