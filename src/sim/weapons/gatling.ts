import type { TankStats } from '../config';
import { damageEnemy } from '../damage';
import type { EnemySnapshot } from '../types';

/** Single-target, armor-aware immediate fire. */
export function fireGatling(target: EnemySnapshot, stats: TankStats, tick: number): EnemySnapshot[] {
  return [damageEnemy(target, stats.damage, target.enemyType==='flash'?{...stats,matchup:'gatling'}:stats, tick)];
}
