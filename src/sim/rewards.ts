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
  // One opportunity per section of the battle. The probability of missing
  // every opportunity is exactly 1 - powerChance/100, regardless of kill count.
  const attempts=reward.maxPowerDrops;
  const chance=attempts ? 1-(1-reward.powerChance/100)**(1/attempts) : 0;
  function rollWave(index:number){
    if(index>=attempts) return Infinity;
    const start=Math.floor(index*waves.length/attempts);
    const length=Math.floor((index+1)*waves.length/attempts)-start;
    return 1+start+(length>1?Math.floor(random()*length):0);
  }
  let attempt=0;
  let nextWave=rollWave(0);
  // Independent of the boss lottery. The wave-end call also covers a wave with no kills.
  let lastMilestone = 0;
  function awardMilestone(wave:number, emit:(event:RewardEvent)=>void) {
    if ((wave!==6 && wave!==12) || wave<=lastMilestone) return;
    lastMilestone=wave;
    const amount=wave===12 ? Math.max(1,5-state.eliteLimit) : 1;
    grantEliteSlots(state,amount,emit,reward.maxSlots);
  }
  function onKill(midBoss: boolean, emit: (event: RewardEvent) => void, wave:number) {
    if (wave>=nextWave && towers.length) {
      if (random()<chance) {
        const type = towers[Math.floor(random() * towers.length)].type;
        state.power[type] = (state.power[type] ?? 0) + reward.powerPercent;
        emit({ type: 'TowerPowerGained', towerType: type, amount: reward.powerPercent });
      }
      nextWave=rollWave(++attempt);
    }
    if (midBoss && state.eliteLimit < reward.maxSlots && random() < slotChance) {
      grantEliteSlots(state, random() < (100 - reward.doubleChance) / 100 ? reward.smallAward : reward.largeAward, emit, reward.maxSlots);
    }
  }
  return { state, onKill, awardMilestone };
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
