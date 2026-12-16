import { shieldReduction } from './canyon';
import { matchupFactor } from './matchups';
import type { EnemySnapshot, VecXZ, TowerType } from './types';

export interface DamageOptions {
  readonly matchup?:TowerType;
  readonly armorPierce?: number; readonly minDamageRatio?: number; readonly minDamage?: number;
}
/** Flat effective armor, bounded floor, no rounding; zero armor preserves M1 exactly. */
export function mitigatedDamage(base: number, armor = 0, options: DamageOptions = {}): number {
  if (base <= 0) return 0;
  return Math.min(base, Math.max(base - armor * (1 - (options.armorPierce ?? 0)),
    base * (options.minDamageRatio ?? 0), options.minDamage ?? 0));
}

export function damageEnemy(enemy: EnemySnapshot, base: number, options: DamageOptions = {}, tick?: number): EnemySnapshot {
  const factor=matchupFactor(options.matchup,enemy.enemyType);
  if(enemy.buried || factor===0) return enemy;
  const effective=mitigatedDamage(base,enemy.armor,options);
  // A weakness never cancels guaranteed chip damage.
  const damage=Math.max(effective*factor, Math.min(effective,options.minDamage??0))*(enemy.shielded?1-shieldReduction:1);
  if (enemy.hp <= 0 || damage <= 0) return enemy;
  return { ...enemy, hp: Math.max(0, enemy.hp - damage),
    ...(tick === undefined ? {} : { status: { ...enemy.status, lastDamageTick: tick } }) };
}

/** One visit per live ID, ordered independently of the caller's collection order. */
export function splashDamage(enemies: readonly EnemySnapshot[], point: VecXZ, radius: number, damage: number,
  options: DamageOptions = {}, tick?: number, groundOnly = false) {
  const survivors: EnemySnapshot[] = [], deaths: EnemySnapshot[] = [], hitEnemyIds: number[] = [];
  const seen = new Set<number>();
  for (const enemy of [...enemies].sort((a, b) => a.id - b.id)) {
    if (enemy.buried || enemy.enemyType==='flash' || seen.has(enemy.id) || enemy.hp <= 0) continue;
    seen.add(enemy.id);
    if (!(groundOnly && enemy.enemyType === 'wasp') && Math.hypot(enemy.position.x - point.x, enemy.position.z - point.z) <= radius) {
      hitEnemyIds.push(enemy.id);
      const hit = damageEnemy(enemy, damage, options, tick);
      if (hit.hp === 0) deaths.push(hit);
      else survivors.push(hit);
    } else survivors.push(enemy);
  }
  return { survivors, deaths, hitEnemyIds };
}
