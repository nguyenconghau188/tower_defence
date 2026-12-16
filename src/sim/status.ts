import { SIM_DT } from './clock';
import type { BurnSpec, EnemyDefinition, SlowSpec } from './config';
import type { EnemySnapshot } from './types';
import { damageEnemy } from './damage';

/** factor is movement multiplier: smaller means stronger. Resistance affects slow only. */
export function applySlow(enemy: EnemySnapshot, slow: SlowSpec, tick: number): EnemySnapshot {
  if(enemy.enemyType==='flash') return enemy;
  const resist = enemy.slowResist ?? 0;
  const duration = Math.ceil(slow.durationTicks * (1 - resist));
  if (duration === 0 || enemy.hp <= 0) return enemy;
  const previous = enemy.status?.slow;
  const active = previous && tick < previous.expiresTick;
  return { ...enemy, status: { ...enemy.status, slow: {
    factor: Math.min(active ? previous.factor : 1, 1 - (1 - slow.factor) * (1 - resist)),
    expiresTick: Math.max(active ? previous.expiresTick : tick, tick + duration),
  } } };
}

export function movementFactor(enemy: EnemySnapshot, tick: number): number {
  const slow = enemy.status?.slow;
  return slow && tick < slow.expiresTick ? slow.factor : 1;
}

/** One burn slot. Refresh never postpones the pending tick, nor adds damage stacks. */
export function applyBurn(enemy: EnemySnapshot, burn: BurnSpec, tick: number): EnemySnapshot {
  if (enemy.hp <= 0) return enemy;
  if(enemy.enemyType==='flash') return enemy;
  const previous = enemy.status?.burn;
  const active = previous && tick <= previous.expiresTick;
  return { ...enemy, status: { ...enemy.status, burn: {
    damage: Math.max(active ? previous.damage : 0, burn.damage),
    ...(active && previous.damage>burn.damage ? {sourceId:previous.sourceId} : {}),
    intervalTicks: active ? previous.intervalTicks : burn.intervalTicks,
    nextTick: active ? previous.nextTick : tick + burn.intervalTicks,
    expiresTick: Math.max(active ? previous.expiresTick : tick, tick + burn.durationTicks),
  } } };
}

/** Called exactly once per combat tick before movement. Burn precedes regeneration. */
export function advanceStatus(enemy: EnemySnapshot, definition: EnemyDefinition, tick: number): EnemySnapshot {
  if (enemy.hp <= 0) return enemy;
  let updated = enemy;
  const burn = enemy.status?.burn;
  if (burn && tick === burn.nextTick && tick <= burn.expiresTick) {
    updated = damageEnemy(updated, burn.damage, {}, tick);
    updated = { ...updated, status: { ...updated.status,
      burn: { ...burn, nextTick: tick + burn.intervalTicks } } };
  }
  const rate = definition.regenRate ?? 0;
  if (updated.hp > 0 && rate > 0 && tick - (updated.status?.lastDamageTick ?? 0) >= (definition.regenDelayTicks ?? 0)
      && updated.status?.lastDamageTick !== tick) {
    updated = { ...updated, hp: Math.min(updated.maxHp, updated.hp + rate * SIM_DT) };
  }
  return updated;
}
