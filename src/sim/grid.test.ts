import { describe, expect, it } from 'vitest';
import { prototypeConfig } from '../data/prototype';
import type { GameConfig } from './config';
import { cellToWorld, queryBuild, worldToCell } from './grid';
import { createSimulation } from './simulation';
import type { Cell, RejectReason, TowerType } from './types';

describe('grid placement transactions', () => {
  it('converts translated world coordinates using floor and cell centers', () => {
    const grid = { ...prototypeConfig.grid, origin: { x: -3.25, z: 8.5 } };
    expect(worldToCell(grid, { x: -3.26, z: 8.49 })).toEqual({ x: -1, z: -1 });
    expect(worldToCell(grid, { x: -2.25, z: 9.5 })).toEqual({ x: 1, z: 1 });
    expect(cellToWorld(grid, { x: 2, z: 3 })).toEqual({ x: -0.75, z: 12 });
    expect(worldToCell(grid, cellToWorld(grid, { x: 4, z: 2 }))).toEqual({ x: 4, z: 2 });
  });

  const invalid: [Cell, RejectReason][] = [
    [{ x: -1, z: 1 }, 'OUT_OF_BOUNDS'], [{ x: 11, z: 1 }, 'OUT_OF_BOUNDS'],
    [{ x: 1, z: 7 }, 'OUT_OF_BOUNDS'], [{ x: 0.5, z: 1 }, 'OUT_OF_BOUNDS'],
    [{ x: NaN, z: 1 }, 'OUT_OF_BOUNDS'], [{ x: 1, z: Infinity }, 'OUT_OF_BOUNDS'],
    [{ x: 1, z: -Infinity }, 'OUT_OF_BOUNDS'], [{ x: 0, z: 0 }, 'BLOCKED_CELL'],
    [{ x: 4, z: 2 }, 'BLOCKED_CELL'], [{ x: 4, z: 3 }, 'BLOCKED_CELL'],
  ];
  it.each(invalid)('preview and commit reject %j identically without spending (%s)', (cell, reason) => {
    const sim = createSimulation(prototypeConfig, 0);
    expect(queryBuild(prototypeConfig, sim.snapshot(), 'tank', cell).verdict).toEqual({ accepted: false, reason });
    sim.dispatch({ type: 'BuildTower', requestId: 'invalid', towerType: 'tank', cell });
    expect(sim.step()[0]).toMatchObject({ accepted: false, reason });
    expect(sim.snapshot().money).toBe(300);
    expect(sim.snapshot().towers).toEqual([]);
    expect(sim.drainEvents()).toEqual([]);
  });

  it('returns full immutable footprint and commits centered tower at the outer edge', () => {
    const sim = createSimulation(prototypeConfig, 0);
    const preview = queryBuild(prototypeConfig, sim.snapshot(), 'tank', { x: 10, z: 6 });
    expect(preview).toEqual({ cost: 100, cells: [{ x: 10, z: 6 }, { x: 11, z: 6 },
      { x: 10, z: 7 }, { x: 11, z: 7 }], verdict: { accepted: true } });
    expect(Object.isFrozen(preview.cells[0])).toBe(true);
    sim.dispatch({ type: 'BuildTower', requestId: 'edge', towerType: 'tank', cell: { x: 10, z: 6 } });
    expect(sim.step()[0]).toMatchObject({ accepted: true });
    expect(sim.snapshot().towers[0]).toMatchObject({ position: { x: 11, z: 7 }, footprint: { width: 2, depth: 2 } });
  });

  it('serializes competing footprints, dedupes requests, and cannot double spend', () => {
    const config = { ...prototypeConfig, startingMoney: 100 };
    const sim = createSimulation(config, 0);
    const old = sim.snapshot();
    for (const [requestId, cell] of [['a', { x: 1, z: 5 }], ['b', { x: 2, z: 6 }],
      ['c', { x: 5, z: 5 }], ['a', { x: 8, z: 5 }]] as const) {
      sim.dispatch({ type: 'BuildTower', requestId, towerType: 'tank', cell });
    }
    expect(sim.step()).toEqual([
      { requestId: 'a', tick: 1, accepted: true, entityId: 1 },
      { requestId: 'b', tick: 1, accepted: false, reason: 'OCCUPIED' },
      { requestId: 'c', tick: 1, accepted: false, reason: 'INSUFFICIENT_FUNDS' },
      { requestId: 'a', tick: 1, accepted: false, reason: 'DUPLICATE_REQUEST' },
    ]);
    expect(old.money).toBe(100);
    expect(old.towers).toEqual([]);
    expect(sim.snapshot().money).toBe(0);
    expect(sim.snapshot().towers).toHaveLength(1);
    expect(queryBuild(config, sim.snapshot(), 'tank', { x: 1, z: 5 }).verdict)
      .toEqual({ accepted: false, reason: 'OCCUPIED' });
    expect(sim.drainEvents()).toHaveLength(1);
  });

  it('rejects unknown and locked towers with unchanged economy; unlocks before the next wave', () => {
    const config: GameConfig = { ...prototypeConfig,
      towers: [{ ...prototypeConfig.towers[0], unlockWave: 2 }], waves: [{ spawns: [] }, { spawns: [] }] };
    const sim = createSimulation(config, 0);
    for (const [towerType, reason] of [['missing' as TowerType, 'UNKNOWN_TYPE'], ['tank', 'LOCKED']] as const) {
      const preview = queryBuild(config, sim.snapshot(), towerType, { x: 1, z: 1 });
      expect(preview.verdict).toEqual({ accepted: false, reason });
      if (reason === 'UNKNOWN_TYPE') expect(preview.cost).toBe(0);
      sim.dispatch({ type: 'BuildTower', requestId: reason, towerType, cell: { x: 1, z: 1 } });
      expect(sim.step()[0]).toMatchObject({ accepted: false, reason });
    }
    expect(sim.snapshot().money).toBe(300);
    sim.dispatch({ type: 'StartWave', requestId: 'wave' });
    sim.step();
    expect(sim.snapshot().phase).toBe('intermission');
    expect(queryBuild(config, sim.snapshot(), 'tank', { x: 1, z: 1 }).verdict).toEqual({ accepted: true });
    sim.dispatch({ type: 'BuildTower', requestId: 'unlocked', towerType: 'tank', cell: { x: 1, z: 1 } });
    expect(sim.step()[0]).toMatchObject({ accepted: true });
  });
});
