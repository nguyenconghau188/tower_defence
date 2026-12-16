import type { SlowSpec, TankStats } from '../config';
import { coneTargets } from '../targeting';
import { damageEnemy } from '../damage';
import { applySlow } from '../status';
import type { EnemySnapshot, VecXZ } from '../types';

export const FROST_HALF_ANGLE = 75 * Math.PI / 360;

/** Frost damage uses armor, not slow resistance; slow has one refreshable slot. */
export function firePulse(enemies: readonly EnemySnapshot[], center: VecXZ, aim: VecXZ,
  stats: TankStats, slow: SlowSpec, tick: number): EnemySnapshot[] {
  const heading = { x: aim.x - center.x, z: aim.z - center.z };
  if (!heading.x && !heading.z) heading.z = 1;
  return coneTargets(enemies, center, heading, stats.range, FROST_HALF_ANGLE)
    .map(enemy => applySlow(damageEnemy(enemy, stats.damage, stats, tick), slow, tick));
}
