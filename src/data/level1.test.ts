import {waveUnlockFixture} from './waveUnlockFixture';
import { mitigatedDamage } from '../sim/damage';
import { describe, expect, it } from 'vitest';
import { validateConfig } from '../sim/config';
import { queryBuild } from '../sim/grid';
import { createSimulation } from '../sim/simulation';
import { allEnemies, coreEnemies } from './enemies';
import { getTowerLockInfo, LEVEL1_INTRODUCTIONS } from './introductions';
import { level1Config } from './level1';
import { prototypeConfig } from './prototype';
import { allTowers, coreTowers } from './towers';

describe('level1Config content & gradual unlocks', () => {
  it('passes validateConfig with 24 waves, 4 towers x 4 levels, and 9 enemy types', () => {
    expect(() => validateConfig(level1Config)).not.toThrow();
    expect(level1Config.waves).toHaveLength(24);
    expect(level1Config.towers).toHaveLength(4);
    expect(level1Config.towers.every(t => t.levels.length === 4)).toBe(true);
    expect(new Set(level1Config.towers.map(t => t.type))).toEqual(new Set(coreTowers.map(t => t.type)));
    expect(level1Config.enemies).toHaveLength(9);
    expect(new Set(level1Config.enemies.map(e => e.type))).toEqual(new Set(allEnemies.map(e => e.type)));
  });

  it('tank shells pierce a quarter of armor and retain their minimum damage', () => {
    const levels = level1Config.towers.find(t => t.type === 'tank')!.levels;
    const armor = level1Config.enemies.find(e => e.type === 'armored')!.armor;
    levels.forEach(({stats},i) => {
      expect(mitigatedDamage(stats.damage,armor,stats)).toBeCloseTo([4.4,7.26,39.4,39.4][i]);
      expect(mitigatedDamage(stats.damage,0,stats)).toBeCloseTo([44,72.6,114.4,114.4][i]);
    });
  });

  it('has valid non-overlapping path/blocked cells and plenty of 1x1 and 2x2 buildable pockets', () => {
    const { width, depth, pathCells, blockedCells } = level1Config.grid;
    expect([depth,width]).toEqual([14,24]);
    expect(level1Config.path[0].x).toBe(.5);
    expect(level1Config.path.at(-1)?.x).toBe(width-.5);
    expect(pathCells).toHaveLength(51);
    const pathSet = new Set(pathCells.map(c => `${c.x},${c.z}`));
    const blockedSet = new Set(blockedCells.map(c => `${c.x},${c.z}`));

    expect(pathSet.size).toBe(pathCells.length);
    expect(blockedSet.size).toBe(blockedCells.length);
    for (const key of blockedSet) {
      expect(pathSet.has(key)).toBe(false);
    }

    const sim = createSimulation(level1Config, 1);
    const snap = sim.snapshot();
    let buildable1x1 = 0;
    let buildable2x2 = 0;
    for (let x = 0; x < width; x++) {
      for (let z = 0; z < depth; z++) {
        if (queryBuild(level1Config, snap, 'gatling', { x, z }).verdict.accepted) buildable1x1++;
        if (queryBuild(level1Config, snap, 'tank', { x, z }).verdict.accepted) buildable2x2++;
      }
    }
    expect(buildable1x1).toBeGreaterThanOrEqual(40);
    expect(buildable2x2).toBeGreaterThanOrEqual(10);
  });

  it('has non-negative non-decreasing spawns, light/heavy pacing, and respects enemy introduction waves', () => {
    const introWaveByEnemy = new Map(LEVEL1_INTRODUCTIONS.enemies.map(e => [e.enemyType, e.introducedAtWave]));
    const appearedEnemies = new Set<string>();

    level1Config.waves.forEach((wave, idx) => {
      const waveNumber = idx + 1;
      expect(wave.spawns.length).toBeGreaterThan(0);
      let prevTick = 0;
      for (const spawn of wave.spawns) {
        expect(spawn.atTick).toBeGreaterThanOrEqual(0);
        expect(spawn.atTick).toBeGreaterThanOrEqual(prevTick);
        prevTick = spawn.atTick;

        const introWave = introWaveByEnemy.get(spawn.enemyType);
        expect(introWave).toBeDefined();
        expect(waveNumber).toBeGreaterThanOrEqual(introWave!);
        appearedEnemies.add(spawn.enemyType);
      }
    });

    expect(appearedEnemies).toEqual(new Set(allEnemies.map(e => e.type)));
    // Pacing: wave 1 is lighter than mid-game heavy wave 10 and finale wave 24; breather wave 8 < wave 10
    expect(level1Config.waves[0].spawns.length).toBeLessThan(level1Config.waves[9].spawns.length);
    expect(level1Config.waves[7].spawns.length).toBeLessThan(level1Config.waves.at(-1)!.spawns.length);
    // Wave 24 includes all 9 enemy types
    const finalTypes = new Set(level1Config.waves.at(-1)!.spawns.map(s => s.enemyType));
    expect(finalTypes).toEqual(new Set(allEnemies.map(e => e.type)));
  });

  it('enforces custom tower unlock waves in createSimulation', () => {
    const level1Config=waveUnlockFixture;
    const sim = createSimulation(level1Config, 42);

    // At wave 1 preparing: gatling & tank unlocked; pulse (4), missile (6), flame (10), railgun (13), laser (16) locked
    for (const lockedType of ['pulse', 'missile', 'flame', 'railgun', 'laser'] as const) {
      sim.dispatch({ type: 'BuildTower', requestId: `locked-${lockedType}`, towerType: lockedType, cell: { x: 2, z: 0 } });
    }
    const lockResults = sim.step();
    expect(lockResults.every(r => !r.accepted && r.reason === 'LOCKED')).toBe(true);

    // Build starter defense (tank + gatlings) and clear waves 1..3
    sim.dispatch({ type: 'BuildTower', requestId: 'b-tank-1', towerType: 'tank', cell: { x: 2, z: 0 } });
    sim.dispatch({ type: 'BuildTower', requestId: 'b-gat-1', towerType: 'gatling', cell: { x: 2, z: 3 } });
    sim.dispatch({ type: 'BuildTower', requestId: 'b-gat-2', towerType: 'gatling', cell: { x: 3, z: 3 } });
    const buildResults = sim.step();
    expect(buildResults.every(r => r.accepted)).toBe(true);

    for (let w = 1; w <= 3; w++) {
      sim.dispatch({ type: 'StartWave', requestId: `start-${w}` });
      const startResults = sim.step();
      expect(startResults[0].accepted).toBe(true);
      let guard = 0;
      while (sim.snapshot().phase === 'combat' && guard < 5000) {
        sim.step();
        guard++;
      }
      expect(sim.snapshot().phase).toBe('intermission');
      expect(sim.snapshot().wave.completed).toBe(w);

      // During wave 1..2 intermission (next = 2, 3), pulse (unlockWave 4) is still locked;
      // After completing wave 3 (next = 4), pulse becomes unlocked!
      const lockInfo = getTowerLockInfo(level1Config, sim.snapshot(), 'pulse');
      expect(lockInfo.unlocked).toBe(w === 3);
    }

    // Now at intermission before wave 4: pulse can be built, missile (unlockWave 6) is still locked
    sim.dispatch({ type: 'BuildTower', requestId: 'b-missile-early', towerType: 'missile', cell: { x: 5, z: 4 } });
    sim.dispatch({ type: 'BuildTower', requestId: 'b-pulse-4', towerType: 'pulse', cell: { x: 5, z: 4 } });
    const wave4Results = sim.step();
    expect(wave4Results[0]).toMatchObject({ requestId: 'b-missile-early', accepted: false, reason: 'LOCKED' });
    expect(wave4Results[1]).toMatchObject({ requestId: 'b-pulse-4', accepted: true });
  });

  it('leaves prototypeConfig, coreTowers, coreEnemies, allTowers, and allEnemies unmutated', () => {
    expect(prototypeConfig.id).toBe('prototype');
    expect(prototypeConfig.waves).toHaveLength(2);
    expect(prototypeConfig.towers).toHaveLength(1);
    expect(prototypeConfig.enemies).toHaveLength(1);
    expect(coreTowers).toHaveLength(4);
    expect(coreEnemies).toHaveLength(4);
    expect(allTowers).toHaveLength(8);
    expect(allTowers.every(t => t.unlockWave === 1)).toBe(true);
    expect(allEnemies).toHaveLength(9);
  });
});
