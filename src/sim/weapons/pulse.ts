import type { SlowSpec, TankStats } from '../config';
import { damageEnemy } from '../damage';
import { applySlow } from '../status';
import type { EnemySnapshot, VecXZ } from '../types';

/** Frost damage uses armor, not slow resistance; slow has one refreshable slot. */
export function firePulse(enemies: readonly EnemySnapshot[], center: VecXZ,
  stats: TankStats, slow: SlowSpec, tick: number): EnemySnapshot[] {
  const seen = new Set<number>();
  return [...enemies].sort((a, b) => a.id - b.id).filter(enemy => {
    if (enemy.buried || enemy.enemyType==='flash' || enemy.hp <= 0 || seen.has(enemy.id)) return false;
    seen.add(enemy.id);
    return Math.hypot(enemy.position.x - center.x, enemy.position.z - center.z) <= stats.range;
  }).map(enemy => applySlow(damageEnemy(enemy, stats.damage, stats, tick), slow, tick));
}
