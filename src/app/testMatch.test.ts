import { expect, it } from 'vitest';
import { levels } from '../data/campaign';
import { testMatch } from './testMatch';

it('overrides only the test budget, unlocks and upgrade durations across all stages', () => {
  for (const base of Object.values(levels)) {
    const original = structuredClone(base);
    const match = testMatch(base);
    expect(match.startingMoney).toBe(9999);
    expect(match.towers).toHaveLength(base.towers.length);
    match.towers.forEach((tower, i) => {
      expect(tower.unlockWave).toBe(1);
      expect(tower.levels[0]).toEqual(base.towers[i].levels[0]);
      expect(tower.levels.slice(1).map(l => l.stats.deployTicks)).toEqual([30, 30, 30]);
    });
    expect(base).toEqual(original);
  }
});
