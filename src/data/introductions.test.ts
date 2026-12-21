import { describe, expect, it } from 'vitest';
import { createSimulation } from '../sim/simulation';
import { allEnemies, coreEnemies } from './enemies';
import {
  applyTowerUnlocks,
  getAvailableWave,
  getTowerLockInfo,
  getWaveIntroductions,
  getWavePreview,
  LEVEL1_INTRODUCTIONS,
} from './introductions';
import {waveUnlockFixture as level1Config} from './waveUnlockFixture';
import { prototypeConfig } from './prototype';
import { allTowers, coreTowers } from './towers';

describe('LEVEL1_INTRODUCTIONS and helpers', () => {
  it('covers all 8 tower types and 9 enemy types with unique entries and valid wave numbers', () => {
    const towerTypes = LEVEL1_INTRODUCTIONS.towers.map(t => t.towerType);
    const enemyTypes = LEVEL1_INTRODUCTIONS.enemies.map(e => e.enemyType);

    expect(new Set(towerTypes)).toEqual(new Set(allTowers.map(t => t.type)));
    expect(towerTypes).toHaveLength(8);
    expect(new Set(enemyTypes)).toEqual(new Set(allEnemies.map(e => e.type)));
    expect(enemyTypes).toHaveLength(9);

    for (const t of LEVEL1_INTRODUCTIONS.towers) {
      expect(t.name.trim().length).toBeGreaterThan(0);
      expect(t.role.trim().length).toBeGreaterThan(0);
      expect(t.counterNote.trim().length).toBeGreaterThan(0);
      expect(t.unlockWave).toBeGreaterThanOrEqual(1);
      expect(t.unlockWave).toBeLessThanOrEqual(24);
    }

    for (const e of LEVEL1_INTRODUCTIONS.enemies) {
      expect(e.name.trim().length).toBeGreaterThan(0);
      expect(e.trait.trim().length).toBeGreaterThan(0);
      expect(e.counterNote.trim().length).toBeGreaterThan(0);
      expect(e.introducedAtWave).toBeGreaterThanOrEqual(1);
      expect(e.introducedAtWave).toBeLessThanOrEqual(24);
    }

    // Wave 1 starts with a starter set rather than all 15 types at once
    const wave1 = getWaveIntroductions(LEVEL1_INTRODUCTIONS, 1);
    expect(wave1.newTowers.length).toBeLessThan(7);
    expect(wave1.newTowers.length).toBeGreaterThanOrEqual(2);
    expect(wave1.newEnemies.length).toBeLessThan(7);
    expect(wave1.newEnemies.length).toBeGreaterThanOrEqual(2);
  });

  it('applyTowerUnlocks clones towers without mutating allTowers, coreTowers, or prototypeConfig', () => {
    const beforeAll = structuredClone(allTowers);
    const beforeCore = structuredClone(coreTowers);
    const beforeProto = structuredClone(prototypeConfig);

    const unlocked = applyTowerUnlocks(allTowers, LEVEL1_INTRODUCTIONS);
    expect(unlocked).toHaveLength(8);
    expect(Object.isFrozen(unlocked)).toBe(true);
    expect(Object.isFrozen(unlocked[0])).toBe(true);

    for (const entry of LEVEL1_INTRODUCTIONS.towers) {
      const found = unlocked.find(t => t.type === entry.towerType);
      expect(found?.unlockWave).toBe(entry.unlockWave);
    }

    // Originals must remain untouched
    expect(allTowers).toEqual(beforeAll);
    expect(coreTowers).toEqual(beforeCore);
    expect(prototypeConfig).toEqual(beforeProto);
    expect(allTowers.every(t => t.unlockWave === 1)).toBe(true);
  });

  it('computes accurate wave previews across all 24 waves and returns null out of bounds', () => {
    for (let w = 1; w <= 24; w++) {
      const preview = getWavePreview(level1Config, w);
      expect(preview).not.toBeNull();
      expect(preview!.wave).toBe(w);
      const expectedTotal = level1Config.waves[w - 1].spawns.length;
      expect(preview!.totalEnemies).toBe(expectedTotal);
      const groupedSum = preview!.groups.reduce((sum, g) => sum + g.count, 0);
      expect(groupedSum).toBe(expectedTotal);
      expect(new Set(preview!.groups.map(g => g.enemyType)).size).toBe(preview!.groups.length);
    }

    expect(getWavePreview(level1Config, 0)).toBeNull();
    expect(getWavePreview(level1Config, -1)).toBeNull();
    expect(getWavePreview(level1Config, 25)).toBeNull();
    expect(getWavePreview(level1Config, 1.5)).toBeNull();
    expect(getWavePreview(level1Config, Number.NaN)).toBeNull();
  });

  it('queries wave introductions across waves 1..24', () => {
    const seenTowers = new Set<string>();
    const seenEnemies = new Set<string>();

    for (let w = 1; w <= 24; w++) {
      const intro = getWaveIntroductions(LEVEL1_INTRODUCTIONS, w);
      expect(intro.wave).toBe(w);
      for (const t of intro.newTowers) seenTowers.add(t.towerType);
      for (const e of intro.newEnemies) seenEnemies.add(e.enemyType);
    }

    expect(seenTowers.size).toBe(8);
    expect(seenEnemies.size).toBe(9);
    expect(getWaveIntroductions(LEVEL1_INTRODUCTIONS, 2).newTowers).toHaveLength(0);
    expect(getWaveIntroductions(LEVEL1_INTRODUCTIONS, 4).newTowers.map(t => t.towerType)).toEqual(['pulse']);
    expect(getWaveIntroductions(LEVEL1_INTRODUCTIONS, 6).newTowers.map(t => t.towerType)).toEqual(['missile']);
    expect(getWaveIntroductions(LEVEL1_INTRODUCTIONS, 6).newEnemies.map(e => e.enemyType)).toEqual(['armored']);
    expect(getWaveIntroductions(LEVEL1_INTRODUCTIONS, 15).newEnemies.map(e => e.enemyType)).toEqual(['splitter']);
  });

  it('reports tower lock info consistently with simulation phase and wave', () => {
    const sim = createSimulation(level1Config, 1);
    const snap0 = sim.snapshot();
    expect(getAvailableWave(snap0)).toBe(1);
    expect(getTowerLockInfo(level1Config, snap0, 'gatling')).toEqual({
      unlocked: true,
      unlockWave: 1,
      availableWave: 1,
    });
    expect(getTowerLockInfo(level1Config, snap0, 'pulse')).toEqual({
      unlocked: false,
      unlockWave: 4,
      availableWave: 1,
    });

    sim.dispatch({ type: 'StartWave', requestId: 'w1' });
    sim.step();
    const snap1 = sim.snapshot();
    expect(snap1.phase).toBe('combat');
    expect(getAvailableWave(snap1)).toBe(1);
    expect(getTowerLockInfo(level1Config, snap1, 'tank').unlocked).toBe(true);
    expect(getTowerLockInfo(level1Config, snap1, 'missile').unlocked).toBe(false);
  });
});
