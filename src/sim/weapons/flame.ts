import type { TankStats } from '../config';
import { coneDamage } from '../combat';
import type { EnemySnapshot, VecXZ } from '../types';

export function fireFlame(enemies: readonly EnemySnapshot[], origin: VecXZ,
  target: EnemySnapshot, stats: TankStats, tick: number): EnemySnapshot[] {
  if (stats.weapon?.kind !== 'cone') throw new Error('Expected cone weapon');
  return coneDamage(enemies, origin, { x: target.position.x - origin.x, z: target.position.z - origin.z },
    stats.range, stats.weapon.halfAngle, stats.damage, stats.weapon.burn, tick, stats);
}
