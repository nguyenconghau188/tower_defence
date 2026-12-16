import { matchupFactor } from './matchups';
import type { BurnSpec } from './config';
import { damageEnemy } from './damage';
import type { DamageOptions } from './damage';
import { applyBurn } from './status';
import { coneTargets, lineTargets } from './targeting';
import type { EnemySnapshot, VecXZ } from './types';

/** Results remain in hit order; owner settles deaths/bounties before the next attack. */
export function lineDamage(enemies: readonly EnemySnapshot[], origin: VecXZ, heading: VecXZ,
  range: number, damage: number, tick: number, width = 0, pierceLimit = Infinity, options: DamageOptions = {}) {
  return lineTargets(enemies, origin, heading, range, width, pierceLimit)
    .map(enemy => damageEnemy(enemy, damage, options, tick));
}

export function coneDamage(enemies: readonly EnemySnapshot[], origin: VecXZ, heading: VecXZ,
  range: number, halfAngle: number, damage: number, burn: BurnSpec, tick: number, options: DamageOptions = {}) {
  return coneTargets(enemies, origin, heading, range, halfAngle)
    .map(enemy => applyBurn(damageEnemy(enemy, damage, options, tick),
      {...burn,damage:burn.damage*matchupFactor(options.matchup,enemy.enemyType)}, tick));
}
