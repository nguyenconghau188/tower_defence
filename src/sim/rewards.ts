import type { GameConfig, TankStats } from './config';
import { defaultRewards } from './rules';
import type { MatchRewards, RewardEvent, SimSnapshot, TowerType } from './types';

export const initialEliteLimit = defaultRewards.initialSlots;
export const maxEliteLimit = defaultRewards.maxSlots;
export const slotChancePerMatch = defaultRewards.slotChance / 100;

// For n eligible bosses the chance of no slot reward on all n kills is 40%.
export function slotChancePerBoss(waves: GameConfig['waves'], matchChance = slotChancePerMatch) {
  let count = 0;
  for (const wave of waves.slice(0, -1)) {
    for (const spawn of wave.spawns) if (spawn.boss) count++;
  }
  return count ? 1 - (1 - matchChance) ** (1 / count) : 0;
}

// Mulberry32 keeps recorded seeds reproducible, independent of rendering and game speed.
export function rewardRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let value = Math.imul(seed ^ (seed >>> 15), seed | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 0x100000000;
  };
}

export function grantEliteSlots(state: MatchRewards, slots: number, emit: (event: RewardEvent) => void, limit = maxEliteLimit) {
  const amount = Math.min(slots, limit - state.eliteLimit);
  if (amount <= 0) return;
  state.eliteLimit += amount;
  emit({ type: 'EliteSlotsGained', amount, limit: state.eliteLimit });
}

export function createMatchRewards({towers, waves, rules}: GameConfig, random: () => number) {
  const reward = rules?.rewards ?? defaultRewards;
  const slotChance = slotChancePerBoss(waves, reward.slotChance / 100);
  const state: MatchRewards = { eliteLimit: reward.initialSlots, power: {} };
  let drops = 0;
  function onKill(midBoss: boolean, emit: (event: RewardEvent) => void) {
    if (drops < reward.maxPowerDrops && towers.length && random() < reward.powerChance / 100) {
      const type = towers[Math.floor(random() * towers.length)].type;
      state.power[type] = (state.power[type] ?? 0) + reward.powerPercent;
      drops++;
      emit({ type: 'TowerPowerGained', towerType: type, amount: reward.powerPercent });
    }
    if (midBoss && state.eliteLimit < reward.maxSlots && random() < slotChance) {
      grantEliteSlots(state, random() < (100 - reward.doubleChance) / 100 ? reward.smallAward : reward.largeAward, emit, reward.maxSlots);
    }
  }
  return { state, onKill };
}

export const eliteLimit = (snapshot: SimSnapshot) => snapshot.rewards?.eliteLimit ?? initialEliteLimit;

// Stats in a match already include the profile's bonus. Add percentage points of
// base damage, including burn damage, without multiplying the two upgrades.
export function addDamagePercent(stats: TankStats, extra: number): TankStats {
  if (!extra) return stats;
  const current = stats.damageBonusPercent ?? 0;
  const factor = (100 + current + extra) / (100 + current);
  const { weapon } = stats;
  return { ...stats, damageBonusPercent: current + extra, damage: stats.damage * factor,
    ...(weapon?.kind === 'cone'
      ? { weapon: { ...weapon, burn: { ...weapon.burn, damage: weapon.burn.damage * factor } } }
      : {}) };
}

export function matchStats(stats: TankStats, type: TowerType, snapshot: Pick<SimSnapshot, 'rewards'>) {
  return addDamagePercent(stats, snapshot.rewards?.power[type] ?? 0);
}
