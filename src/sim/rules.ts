import type { Boss } from './types';

// Percentage values here are in player-facing units (60 means 60%).
export const defaultRewards = {
  initialSlots: 3, maxSlots: 8, slotChance: 60, doubleChance: 100 / 3,
  smallAward: 1, largeAward: 2, powerChance: 0.02, powerPercent: 1, maxPowerDrops: 2
};
export const defaultStars = { damagePercent: 5, pointsPerStar: 1, twoStarHealth: 50, threeStarHealth: 100 };
export const defaultCombat = {
  finalArmor: 80, finalSpeed: 70, phaseSpeed: 30, phaseTwoArmor: 46, phaseThreeArmor: 8
};
export interface BossStats {
  hp: number; armor: number; speed: number; reward: number; leak: number;
}
export interface BattleRules {
  rewards: typeof defaultRewards;
  stars: typeof defaultStars;
  combat: typeof defaultCombat;
  bosses: Record<Boss, BossStats>;
}
