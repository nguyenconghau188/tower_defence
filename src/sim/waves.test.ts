import { describe, expect, it } from 'vitest';
import { prototypeConfig } from '../data/prototype';
import type { GameConfig } from './config';
import { queryBuild } from './grid';
import { createSimulation } from './simulation';
import { dueSpawns, isWaveComplete } from './waves';

describe('wave lifecycle', () => {
  it('keeps completion blocked independently by schedule, enemies and projectiles', () => {
    expect(isWaveComplete(0, 0, 0)).toBe(true);
    expect(isWaveComplete(1, 0, 0)).toBe(false);
    expect(isWaveComplete(0, 1, 0)).toBe(false);
    expect(isWaveComplete(0, 0, 1)).toBe(false);
    expect(dueSpawns([{ atTick: 0, enemyType: 'runner' }, { atTick: 0, enemyType: 'swarm' },
      { atTick: 2, enemyType: 'runner' }], 0, 0)).toEqual({ entries: [
      { atTick: 0, enemyType: 'runner' }, { atTick: 0, enemyType: 'swarm' }], cursor: 2 });
  });

  it('spawns offset zero immediately, offset N at start tick + N, in declaration order; moves on spawn tick', () => {
    const config: GameConfig = { ...prototypeConfig,
      enemies: [...prototypeConfig.enemies, { ...prototypeConfig.enemies[0], type: 'runner', speed: 3 }],
      waves: [{ spawns: [{ atTick: 0, enemyType: 'swarm' }, { atTick: 2, enemyType: 'runner' },
        { atTick: 2, enemyType: 'swarm' }] }] };
    const sim = createSimulation(config, 0);
    sim.step(); // Preparing does not age the wave.
    sim.dispatch({ type: 'StartWave', requestId: 'start' });
    sim.dispatch({ type: 'StartWave', requestId: 'second' });
    expect(sim.step()).toEqual([{ requestId: 'start', tick: 2, accepted: true },
      { requestId: 'second', tick: 2, accepted: false, reason: 'INVALID_PHASE' }]);
    expect(sim.snapshot().wave).toMatchObject({ elapsedTicks: 1, pendingSpawns: 2 });
    expect(sim.snapshot().enemies[0].pathDistance).toBeCloseTo(0.05);
    sim.step();
    expect(sim.snapshot().enemies).toHaveLength(1);
    sim.step();
    expect(sim.snapshot().enemies.map(enemy => [enemy.id, enemy.enemyType])).toEqual([
      [1, 'swarm'], [2, 'runner'], [3, 'swarm']]);
    expect(sim.snapshot().enemies[1].pathDistance).toBeCloseTo(0.1);
    expect(sim.snapshot().wave.pendingSpawns).toBe(0);
    expect(sim.snapshot().phase).toBe('combat');
  });

  it('leaks each entity once, waits for future spawns, enters intermission and wins only after the final wave', () => {
    const config: GameConfig = { ...prototypeConfig,
      enemies: [{ ...prototypeConfig.enemies[0], speed: 330 }],
      waves: [{ spawns: [{ atTick: 0, enemyType: 'swarm' }, { atTick: 2, enemyType: 'swarm' }] },
        { spawns: [] }] };
    const sim = createSimulation(config, 0);
    sim.dispatch({ type: 'BuildTower', requestId: 'build', towerType: 'tank', cell: { x: 1, z: 1 } });
    sim.dispatch({ type: 'StartWave', requestId: 'first' });
    sim.step();
    const first = sim.drainEvents();
    expect(first).toEqual([
      { id: 1, tick: 1, type: 'TowerBuilt', towerId: 1, towerType: 'tank', position: { x: 2, z: 2 } },
      { id: 2, tick: 1, type: 'EnemyEscaped', enemyId: 2, position: { x: 11.5, z: 3.5 }, leakDamage: 1 },
    ]);
    expect(sim.drainEvents()).toEqual([]);
    expect(sim.snapshot().phase).toBe('combat');
    expect(sim.snapshot().baseDurability).toBe(9);
    sim.step();
    expect(sim.drainEvents()).toEqual([]);
    sim.step();
    expect(sim.drainEvents()).toEqual([
      { id: 3, tick: 3, type: 'EnemyEscaped', enemyId: 3, position: { x: 11.5, z: 3.5 }, leakDamage: 1 },
      { id: 4, tick: 3, type: 'WaveEnded', wave: 1 },
    ]);
    expect(sim.snapshot()).toMatchObject({ phase: 'intermission', baseDurability: 8, money: 200,
      wave: { current: 1, completed: 1, next: 2 } });
    sim.step();
    expect(sim.snapshot().phase).toBe('intermission');
    expect(sim.drainEvents()).toEqual([]);
    sim.dispatch({ type: 'StartWave', requestId: 'final' });
    sim.step();
    expect(sim.drainEvents()).toEqual([{ id: 5, tick: 5, type: 'WaveEnded', wave: 2 },
      { id: 6, tick: 5, type: 'MatchEnded', outcome: 'won' }]);
    const terminal = sim.snapshot();
    expect(terminal.wave).toMatchObject({ completed: 2, current: 2, next: null });
    expect(queryBuild(config, terminal, 'tank', { x: 5, z: 5 }).verdict)
      .toEqual({ accepted: false, reason: 'INVALID_PHASE' });
    sim.dispatch({ type: 'StartWave', requestId: 'terminal' });
    sim.dispatch({ type: 'BuildTower', requestId: 'new', towerType: 'tank', cell: { x: 5, z: 5 } });
    sim.dispatch({ type: 'StartWave', requestId: 'first' });
    expect(sim.step()).toEqual([
      { requestId: 'terminal', tick: 5, accepted: false, reason: 'INVALID_PHASE' },
      { requestId: 'new', tick: 5, accepted: false, reason: 'INVALID_PHASE' },
      { requestId: 'first', tick: 5, accepted: false, reason: 'DUPLICATE_REQUEST' },
    ]);
    expect(sim.snapshot()).toBe(terminal);
    sim.step();
    expect(sim.drainEvents()).toEqual([]);
    expect(Object.isFrozen(first[0])).toBe(true);
    expect(Object.isFrozen(first[0].type === 'TowerBuilt' && first[0].position)).toBe(true);
  });

  it('prioritizes loss over final completion, clamps durability, and emits terminal once', () => {
    const config: GameConfig = { ...prototypeConfig, baseDurability: 1,
      enemies: [{ ...prototypeConfig.enemies[0], speed: 330, leakDamage: 3 }],
      waves: [{ spawns: [{ atTick: 0, enemyType: 'swarm' }] }] };
    const sim = createSimulation(config, 0);
    sim.dispatch({ type: 'StartWave', requestId: 'start' });
    sim.step();
    expect(sim.snapshot()).toMatchObject({ phase: 'lost', baseDurability: 0,
      wave: { completed: 0, next: null }, enemies: [] });
    expect(sim.drainEvents()).toEqual([
      { id: 1, tick: 1, type: 'EnemyEscaped', enemyId: 1, position: { x: 11.5, z: 3.5 }, leakDamage: 3 },
      { id: 2, tick: 1, type: 'MatchEnded', outcome: 'lost' },
    ]);
    sim.step();
    expect(sim.snapshot().tick).toBe(1);
    expect(sim.drainEvents()).toEqual([]);
  });
});
