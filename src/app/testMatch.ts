import type { GameConfig } from '../sim/config';
import { SIM_DT } from '../sim/clock';

/** Apply only to the current dev match, after profile balance and damage bonuses. */
export function testMatch(base: GameConfig): GameConfig {
  return {
    ...base, startingMoney: 9999,
    towers: base.towers.map(tower => ({
      ...tower, unlockWave: 1,
      levels: tower.levels.map(level => level.level === 1 ? level : {
        ...level, stats: { ...level.stats, deployTicks: Math.round(1 / SIM_DT) },
      }),
    })),
  };
}
