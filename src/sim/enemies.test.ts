import { describe, expect, it } from 'vitest';
import { prototypeConfig } from '../data/prototype';
import type { GameConfig } from './config';
import { createSimulation } from './simulation';
import { allEnemies } from '../data/enemies';
import { splitEnemy, spawnEnemy } from './enemies';
import { createPath } from './path';
import { advanceStatus, applyBurn } from './status';
import { damageEnemy } from './damage';

it('split children inherit exact geometry and instance economy, and never split a second generation', () => {
  const path = createPath(prototypeConfig.path);
  const definition = allEnemies[6];
  const parent = { ...spawnEnemy(definition, 1, path), hp: 0, pathDistance: 4,
    position: { x: 4.5, z: 3.5 } };
  let id = 20;
  const children = splitEnemy(parent, definition, allEnemies[0], () => id++, path);
  expect(children.map(e => e.id)).toEqual([20, 21, 22]);
  for (const child of children) {
    expect(child).toMatchObject({ generation: 1, enemyType: 'swarm', pathDistance: 4,
      position: parent.position, direction: parent.direction, hp: 18, bounty: 0, leakDamage: 1 });
    expect(splitEnemy({ ...child, hp: 0 }, definition, allEnemies[0], () => id++, path)).toEqual([]);
  }
  const defaults = splitEnemy(parent, { ...definition, splitOnDeath: { enemyType: 'swarm', count: 1 } },
    allEnemies[0], () => id++, path);
  expect(defaults[0]).toMatchObject({ bounty: 0, leakDamage: 1 });
});

it('regen waits for direct/burn damage delay, never heals on damage tick, and caps at maxHP', () => {
  const path = createPath(prototypeConfig.path);
  const definition = { ...allEnemies[4], regenRate: 30, regenDelayTicks: 3 };
  let enemy = damageEnemy(spawnEnemy(definition, 1, path), 10, {}, 1);
  expect(advanceStatus(enemy, definition, 3).hp).toBe(170);
  enemy = advanceStatus(enemy, definition, 4);
  expect(enemy.hp).toBe(171);
  enemy = applyBurn(enemy, { damage: 2, intervalTicks: 1, durationTicks: 2 }, 4);
  enemy = advanceStatus(enemy, definition, 5);
  expect(enemy.hp).toBe(169);
  enemy = advanceStatus(enemy, definition, 6);
  expect(enemy.hp).toBe(167);
  expect(advanceStatus(enemy, definition, 8).hp).toBe(167);
  expect(advanceStatus(enemy, definition, 9).hp).toBe(168);
  expect(advanceStatus({ ...enemy, hp: 179.5 }, definition, 10).hp).toBe(180);
});

describe('enemy stage integration', () => {
  it('moves across multiple waypoints on the spawn tick, then escapes once at the endpoint', () => {
    const config: GameConfig = { ...prototypeConfig,
      path: [{ x: 0.5, z: 3.5 }, { x: 1.5, z: 3.5 }, { x: 1.5, z: 4.5 }, { x: 4.5, z: 4.5 }],
      grid: { ...prototypeConfig.grid, pathCells: [{ x: 0, z: 3 }, { x: 1, z: 3 },
        { x: 1, z: 4 }, { x: 2, z: 4 }, { x: 3, z: 4 }, { x: 4, z: 4 }] },
      enemies: [{ ...prototypeConfig.enemies[0], speed: 105 }],
      waves: [{ spawns: [{ atTick: 0, enemyType: 'swarm' }] }] };
    const sim = createSimulation(config, 0);
    sim.dispatch({ type: 'StartWave', requestId: 'start' });
    sim.step();
    const moving = sim.snapshot();
    expect(moving.enemies[0]).toMatchObject({ pathDistance: 3.5,
      position: { x: 3, z: 4.5 }, direction: { x: 1, z: 0 } });
    expect(moving.phase).toBe('combat');
    expect(sim.drainEvents()).toEqual([]);
    sim.step();
    expect(sim.snapshot()).toMatchObject({ phase: 'won', baseDurability: 9, money: 300, enemies: [] });
    expect(sim.drainEvents()).toEqual([
      { id: 1, tick: 2, type: 'EnemyEscaped', enemyId: 1, position: { x: 4.5, z: 4.5 }, leakDamage: 1 },
      { id: 2, tick: 2, type: 'WaveEnded', wave: 1 },
      { id: 3, tick: 2, type: 'MatchEnded', outcome: 'won' },
    ]);
    expect(moving.enemies[0].position).toEqual({ x: 3, z: 4.5 });
    sim.step();
    expect(sim.drainEvents()).toEqual([]);
  });

  it('shares entity IDs across enemies/towers but keeps event IDs independent and detached', () => {
    const sim = createSimulation(prototypeConfig, 0);
    sim.dispatch({ type: 'StartWave', requestId: 'start' });
    sim.step();
    expect(sim.snapshot().enemies[0].id).toBe(1);
    const beforeBuild = sim.snapshot();
    sim.dispatch({ type: 'BuildTower', requestId: 'combat-build', towerType: 'tank', cell: { x: 1, z: 1 } });
    expect(sim.snapshot()).toBe(beforeBuild);
    expect(sim.step()[0]).toMatchObject({ accepted: true, entityId: 2 });
    const afterBuild = sim.snapshot();
    const events = sim.drainEvents();
    expect(events).toEqual([{ id: 1, tick: 2, type: 'TowerBuilt', towerId: 2,
      towerType: 'tank', position: { x: 2, z: 2 } }]);
    expect(sim.snapshot()).toBe(afterBuild);
    expect(events[0].type === 'TowerBuilt' && events[0].position).not.toBe(afterBuild.towers[0].position);
    expect(() => { (afterBuild.enemies[0].position as { x: number }).x = 999; }).toThrow();
    expect(beforeBuild.towers).toEqual([]);
    sim.step();
    expect(sim.snapshot().enemies[0].pathDistance).toBeGreaterThan(afterBuild.enemies[0].pathDistance);
    expect(sim.drainEvents()).toEqual([]);
  });
});
