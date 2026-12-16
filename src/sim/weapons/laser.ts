import type { TankStats } from '../config';
import { damageEnemy } from '../damage';
import type { EnemySnapshot } from '../types';

export { advanceLaser as advanceLaserLock } from '../towers';
export type { LaserLock } from '../towers';

/** Multiplier comes from the owner's continuous per-tick lock, not shot cadence. */
export function fireLaser(target: EnemySnapshot, stats: TankStats, tick: number, multiplier: number): EnemySnapshot[] {
  return [damageEnemy(target, stats.damage * multiplier, stats, tick)];
}
