import { describe, expect, it } from 'vitest';
import { moveEnemy, spawnEnemy } from './enemies';
import { createPath } from './path';

describe('waypoint movement', () => {
  const points = [{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 1, z: 1 }, { x: 4, z: 1 }];
  it('crosses multiple segments in one fixed tick, samples corners and clamps at the end', () => {
    const path = createPath(points);
    const enemy = spawnEnemy({ type: 'swarm', maxHp: 20, speed: 105, bounty: 3, leakDamage: 1 }, 1, path);
    const first = moveEnemy(enemy, 105, path);
    expect(first).toMatchObject({ escaped: false, enemy: { pathDistance: 3.5,
      position: { x: 2.5, z: 1 }, direction: { x: 1, z: 0 } } });
    expect(path.sample(1)).toEqual({ position: { x: 1, z: 0 }, direction: { x: 0, z: 1 } });
    expect(moveEnemy(first.enemy, 105, path)).toMatchObject({ escaped: true,
      enemy: { pathDistance: 5, position: { x: 4, z: 1 } } });
    expect(enemy.pathDistance).toBe(0);
  });
  it('normalizes diagonal/reverse directions and detaches the path input', () => {
    const input = [{ x: 3, z: 4 }, { x: 0, z: 0 }];
    const path = createPath(input);
    input[1].x = 999;
    expect(path.length).toBe(5);
    expect(path.sample(2.5)).toEqual({ position: { x: 1.5, z: 2 }, direction: { x: -0.6, z: -0.8 } });
  });
});
