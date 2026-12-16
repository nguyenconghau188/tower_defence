import { describe, expect, it } from 'vitest';
import { prototypeConfig } from '../data/prototype';
import { createClock, SIM_DT } from './clock';
import type { GameConfig, TankStats } from './config';
import { createSimulation } from './simulation';
import type { SimEvent, Simulation } from './types';

function fixture(stats: Partial<TankStats> = {}, count = 1): GameConfig {
  return { ...prototypeConfig,
    grid: { ...prototypeConfig.grid, blockedCells: [] },
    towers: [{ ...prototypeConfig.towers[0], footprint: { width: 1, depth: 1 },
      levels: [{ level: 1, cost: 10, refund: 0, stats: { damage: 100, range: 100,
        cooldownTicks: 100, deployTicks: 0, shellSpeed: 30, blastRadius: 1, ...stats } }] }],
    enemies: [{ type: 'swarm', maxHp: 100, speed: 0.03, bounty: 7, leakDamage: 1 }],
    waves: [{ spawns: Array.from({ length: count }, () => ({ atTick: 0, enemyType: 'swarm' as const })) }],
  };
}
function build(sim: Simulation, x = 0, z = 0) {
  sim.dispatch({ type: 'BuildTower', requestId: `build-${x}-${z}`, towerType: 'tank', cell: { x, z } });
}
function start(sim: Simulation) { sim.dispatch({ type: 'StartWave', requestId: 'start' }); }
function run(sim: Simulation, ticks: number): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) { sim.step(); events.push(...sim.drainEvents()); }
  return events;
}

describe('M1 tank combat integration', () => {
  it('deploys exactly at B+D in combat, stays stationary, and observes cooldown boundaries', () => {
    const sim = createSimulation(fixture({ deployTicks: 2, cooldownTicks: 3, damage: 1, shellSpeed: 3000 }), 0);
    build(sim); start(sim);
    const events = run(sim, 1);
    const built = sim.snapshot();
    expect(built.towers[0]).toMatchObject({ state: 'deploying', deployProgress: 0, targetId: null });
    expect(run(sim, 1).filter(e => e.type === 'ShotFired')).toHaveLength(0);
    expect(sim.snapshot().towers[0].deployProgress).toBe(0.5);
    events.push(...run(sim, 5));
    expect(events.filter(e => e.type === 'ShotFired').map(e => e.tick)).toEqual([3, 6]);
    expect(sim.snapshot().towers[0]).toMatchObject({ state: 'ready', deployProgress: 1,
      position: built.towers[0].position, footprint: built.towers[0].footprint, cooldownTicks: 2 });
    expect(built.towers[0].state).toBe('deploying');
  });

  it('deploys during preparation without targeting/firing, including zero-duration immediate fire', () => {
    const sim = createSimulation(fixture({ deployTicks: 2 }), 0);
    build(sim);
    expect(run(sim, 3).map(e => e.type)).toEqual(['TowerBuilt']);
    expect(sim.snapshot().towers[0]).toMatchObject({ state: 'ready', deployProgress: 1, targetId: null });
    start(sim);
    expect(run(sim, 1).some(e => e.type === 'ShotFired')).toBe(true);
    const instant = createSimulation(fixture(), 0);
    build(instant); start(instant);
    expect(run(instant, 1).find(e => e.type === 'ShotFired')?.tick).toBe(1);
  });

  it('targets greatest path progress, then lowest ID for simultaneous spawns', () => {
    const config = fixture({ deployTicks: 2 });
    const sim = createSimulation({ ...config, waves: [{ spawns: [
      { atTick: 0, enemyType: 'swarm' }, { atTick: 1, enemyType: 'swarm' },
    ] }] }, 0);
    build(sim); start(sim); run(sim, 3);
    expect(sim.snapshot().towers[0].targetId).toBe(sim.snapshot().enemies[0].id);
    expect(sim.snapshot().enemies[0].pathDistance).toBeGreaterThan(sim.snapshot().enemies[1].pathDistance);
    const tied = createSimulation(fixture({}, 2), 0);
    build(tied); start(tied); run(tied, 1);
    expect(tied.snapshot().towers[0].targetId).toBe(tied.snapshot().enemies[0].id);
  });

  it('captures a fixed point, advances a new shell immediately, misses a moving target with zero radius', () => {
    const sim = createSimulation(fixture({ blastRadius: 0 }), 0);
    build(sim); start(sim);
    const shot = run(sim, 1).find(e => e.type === 'ShotFired');
    if (!shot || shot.type !== 'ShotFired') throw new Error('missing shot');
    const fired = sim.snapshot();
    expect(fired.projectiles[0].flightProgress).toBe(1 / 4);
    expect(fired.projectiles[0].impactPoint).toEqual(shot.impactPoint);
    run(sim, 2);
    expect(sim.snapshot().projectiles[0].impactPoint).toEqual(shot.impactPoint);
    expect(sim.snapshot().enemies[0].position).not.toEqual(shot.impactPoint);
    const impact = run(sim, 1).find(e => e.type === 'Impact');
    expect(impact).toMatchObject({ tick: 4, position: shot.impactPoint, hitEnemyIds: [] });
    expect(sim.snapshot().enemies[0].hp).toBe(100);
    expect(fired.projectiles[0].flightProgress).toBe(0.25);
  });

  it('splashes multiple live enemies once each, settles deaths/bounties before the second shell', () => {
    const sim = createSimulation(fixture({}, 3), 0);
    build(sim, 0, 0); build(sim, 0, 1); start(sim);
    const events = run(sim, 6);
    const impacts = events.filter(e => e.type === 'Impact');
    // The closer second tower lands first; the other shell still reaches its captured aim.
    expect(impacts).toHaveLength(2);
    expect(impacts[0].hitEnemyIds).toHaveLength(3);
    expect(new Set(impacts[0].hitEnemyIds).size).toBe(3);
    expect(impacts[1].hitEnemyIds).toEqual([]);
    expect(events.filter(e => e.type === 'EnemyDied')).toHaveLength(3);
    expect(sim.snapshot().money).toBe(300 - 20 + 3 * 7);
    expect(sim.snapshot().phase).toBe('won');
    expect(events.filter(e => e.type === 'ShotFired').map(e => e.impactPoint)).toEqual(impacts.map(e => e.position));
    expect(events.map(e => e.id)).toEqual(events.map((_, i) => i + 1));
    expect(sim.drainEvents()).toEqual([]);
    expect(run(sim, 2)).toEqual([]);
  });

  it('does not complete the wave after target death until the last shell impacts', () => {
    const sim = createSimulation(fixture(), 0);
    build(sim, 0, 0); build(sim, 0, 1); start(sim);
    const first = run(sim, 3);
    expect(first.filter(e => e.type === 'EnemyDied')).toHaveLength(1);
    expect(sim.snapshot()).toMatchObject({ phase: 'combat', enemies: [], wave: { completed: 0 } });
    expect(sim.snapshot().projectiles).toHaveLength(1);
    const last = run(sim, 1);
    expect(last.map(e => e.type)).toEqual(['Impact', 'WaveEnded', 'MatchEnded']);
    expect(sim.snapshot()).toMatchObject({ phase: 'won', projectiles: [], wave: { completed: 1 } });
  });

  it('resolves simultaneous impacts by projectile ID with no double damage/death/reward', () => {
    const sim = createSimulation(fixture({ shellSpeed: 3000 }), 0);
    build(sim, 0, 0); build(sim, 0, 1); start(sim);
    const events = run(sim, 1);
    const impacts = events.filter(e => e.type === 'Impact');
    expect(impacts).toHaveLength(2);
    expect(impacts[0].projectileId).toBeLessThan(impacts[1].projectileId);
    expect(impacts.map(e => e.hitEnemyIds.length)).toEqual([1, 0]);
    expect(events.filter(e => e.type === 'EnemyDied')).toHaveLength(1);
    expect(sim.snapshot().money).toBe(287);
    expect(events.map(e => e.type)).toEqual(['TowerBuilt', 'TowerBuilt', 'ShotFired', 'ShotFired',
      'Impact', 'EnemyDied', 'Impact', 'WaveEnded', 'MatchEnded']);
    expect(Object.isFrozen(impacts[0].hitEnemyIds)).toBe(true);
  });

  it('leaks before targeting and loss skips firing and impacts even with shells in flight', () => {
    const config = fixture({ shellSpeed: 0.1, cooldownTicks: 1 });
    const sim = createSimulation({ ...config, baseDurability: 1,
      enemies: [{ ...config.enemies[0], speed: 165 }] }, 0);
    build(sim); start(sim);
    expect(run(sim, 1).some(e => e.type === 'ShotFired')).toBe(true);
    const events = run(sim, 1);
    expect(events.map(e => e.type)).toEqual(['EnemyEscaped', 'MatchEnded']);
    expect(sim.snapshot().phase).toBe('lost');
    expect(run(sim, 2)).toEqual([]);
  });

  it('replays nonempty combat events/results identically with pause and 2x at the same ticks', () => {
    function replay(speed: 1 | 2, fps: number) {
      const sim = createSimulation(fixture({ cooldownTicks: 3, damage: 20 }, 2), 42);
      const clock = createClock(); clock.setSpeed(speed);
      build(sim); start(sim);
      const events: SimEvent[] = [], results = [];
      clock.setPaused(true);
      expect(clock.advance(0.2).steps).toBe(0);
      expect(sim.snapshot().tick).toBe(0);
      clock.setPaused(false);
      while (sim.snapshot().tick < 20) {
        const frame = clock.advance(1 / fps);
        for (let i = 0; i < frame.steps && sim.snapshot().tick < 20; i++) {
          results.push(...sim.step()); events.push(...sim.drainEvents());
          if (sim.snapshot().phase === 'won') return { snapshot: sim.snapshot(), events, results };
        }
      }
      return { snapshot: sim.snapshot(), events, results };
    }
    const baseline = replay(1, 60);
    expect(baseline.events.some(e => e.type === 'Impact')).toBe(true);
    expect(replay(2, 60)).toEqual(baseline);
    expect(replay(1, 144)).toEqual(baseline);
    expect(SIM_DT).toBe(1 / 30);
  });
});
