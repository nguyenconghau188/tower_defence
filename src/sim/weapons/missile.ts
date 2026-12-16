import { splashDamage } from '../damage';
import type { HomingMissile } from '../projectiles';
import type { EnemySnapshot } from '../types';
export { createHomingMissile as fireMissile } from '../projectiles';

/** One detonation only; owner removes the missile immediately after consuming this result.
 * Zero radius hits its live tracked target, or point geometry at the permanent fallback. */
export function detonateMissile(missile: HomingMissile, enemies: readonly EnemySnapshot[], tick: number) {
  const candidates = missile.blastRadius === 0 && !missile.lostTarget
    ? enemies.filter(enemy => enemy.id === missile.targetId) : enemies;
  const impact = splashDamage(candidates, missile.impactPoint, missile.blastRadius, missile.damage, missile, tick);
  const affected = new Set([...impact.survivors, ...impact.deaths].map(enemy => enemy.id));
  return { ...impact, survivors: [...enemies.filter(enemy => !affected.has(enemy.id)), ...impact.survivors]
    .sort((a, b) => a.id - b.id) };
}
