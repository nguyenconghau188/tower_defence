import { electricTargets } from '../targeting';
import { damageEnemy } from '../damage';
import type { TankStats } from '../config';
import type { HomingMissile, Shell } from '../projectiles';
import type { EnemySnapshot, Priority, VecXZ } from '../types';
import { fireGatling } from './gatling';
import { fireMissile } from './missile';
import { firePulse } from './pulse';
import { fireTank } from './tank';
import { fireRailgun } from './railgun';
import { fireFlame } from './flame';
import { fireLaser } from './laser';

export type WeaponAttack =
  | Readonly<{ kind: 'shell'; projectile: Shell }>
  | Readonly<{ kind: 'missile'; projectile: HomingMissile }>
  | Readonly<{ kind: 'instant'; hits: EnemySnapshot[]; point: VecXZ; radius: number }>;

/** Pure dispatch: simulation owns IDs, cooldown, events, merge and death settlement.
 * Continuous laser lock state is owned by simulation. */
export function fireWeapon(id: number, towerId: number, origin: VecXZ, target: EnemySnapshot,
  enemies: readonly EnemySnapshot[], stats: TankStats, tick: number, laserMultiplier = 1, priority?:Priority): WeaponAttack {
  switch (stats.weapon?.kind) {
    case undefined: case 'shell':
      return { kind: 'shell', projectile: fireTank(id, towerId, origin, target.position, stats) };
    case 'homing':
      return { kind: 'missile', projectile: fireMissile(id, towerId, origin, target, stats) };
    case 'direct':
      return { kind: 'instant', hits: fireGatling(target, stats, tick), point: target.position, radius: 0 };
    case 'pulse':
      return { kind: 'instant', hits: firePulse(enemies, origin, target.position, stats, stats.weapon.slow, tick),
        point: target.position, radius: stats.range };
    case 'electric': {
      const hits=electricTargets(target,enemies,origin,stats.range,priority)
        .map(enemy=>damageEnemy(enemy,stats.damage,stats,tick));
      return {kind:'instant',hits,point:target.position,radius:0};
    }
    case 'line':
      return { kind: 'instant', hits: fireRailgun(enemies, origin, target.position, stats, tick), point: target.position, radius: 0 };
    case 'cone':
      return { kind: 'instant', hits: fireFlame(enemies, origin, target, stats, tick), point: origin, radius: stats.range };
    case 'laser':
      return { kind: 'instant', hits: fireLaser(target, stats, tick, laserMultiplier), point: target.position, radius: 0 };
  }
}
