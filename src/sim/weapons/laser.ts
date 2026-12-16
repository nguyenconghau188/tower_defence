import type { TankStats } from '../config';
import { applySlow } from '../status';
import { damageEnemy } from '../damage';
import type { EnemySnapshot } from '../types';

export { advanceLaser as advanceLaserLock } from '../towers';
export type { LaserLock } from '../towers';

/** Multiplier comes from the owner's continuous per-tick lock, not shot cadence. */
export function fireLaser(target: EnemySnapshot, stats: TankStats, tick: number, multiplier: number): EnemySnapshot[] {
  const flying = target.enemyType === 'wasp';
  const damage = stats.damage * multiplier * (flying && target.boss ? 2 : 1);
  const hit = damageEnemy(target, damage, stats, tick);
  return [flying ? applySlow(hit, { factor: .6, durationTicks: 30 }, tick) : hit];
}
