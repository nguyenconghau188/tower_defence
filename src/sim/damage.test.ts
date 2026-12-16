import { expect, it } from 'vitest';
import { splashDamage, mitigatedDamage } from './damage';
import type { EnemySnapshot } from './types';

it('includes the exact XZ radius, excludes outside/dead enemies, and damages each live ID once', () => {
  const enemy = (id: number, x: number, z: number, hp = 10): EnemySnapshot => ({ id,
    enemyType: 'swarm', pathDistance: 0, position: { x, z }, direction: { x: 1, z: 0 }, hp, maxHp: 10 });
  const edge = enemy(2, 3, 4);
  const result = splashDamage([edge, enemy(1, 0, 0), edge, enemy(3, 3, 4.001), enemy(4, 0, 0, 0)],
    { x: 0, z: 0 }, 5, 6);
  expect(result.hitEnemyIds).toEqual([1, 2]);
  expect(result.survivors.map(e => [e.id, e.hp])).toEqual([[1, 4], [2, 4], [3, 10]]);
  expect(result.deaths).toEqual([]);
  expect(edge.hp).toBe(10);
});

it('flat armor/pierce and bounded configurable floors preserve exact zero-armor damage', () => {
  expect(mitigatedDamage(40, 0)).toBe(40);
  expect(mitigatedDamage(40, 10)).toBe(30);
  expect(mitigatedDamage(40, 10, { armorPierce: .5 })).toBe(35);
  expect(mitigatedDamage(40, 1000, { armorPierce: 1 })).toBe(40);
  expect(mitigatedDamage(40, 1000)).toBe(0);
  expect(mitigatedDamage(40, 1000, { minDamageRatio: .1 })).toBe(4);
  expect(mitigatedDamage(40, 1000, { minDamage: 1 })).toBe(1);
  expect(mitigatedDamage(.25, 1000, { minDamage: 1 })).toBe(.25);
  expect(mitigatedDamage(0, 1000, { minDamage: 1 })).toBe(0);
});
