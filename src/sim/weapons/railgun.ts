import type { TankStats } from '../config';
import { lineDamage } from '../combat';
import type { EnemySnapshot, VecXZ } from '../types';

export function fireRailgun(enemies: readonly EnemySnapshot[], origin: VecXZ,
  end: VecXZ, stats: TankStats, tick: number): EnemySnapshot[] {
  if (stats.weapon?.kind !== 'line') throw new Error('Expected line weapon');
  return lineDamage(enemies, origin, { x: end.x - origin.x, z: end.z - origin.z },
    stats.range, stats.damage, tick, stats.weapon.width, stats.weapon.pierceLimit, stats);
}
