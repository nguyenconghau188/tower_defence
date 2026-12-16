import { expect, it } from 'vitest';
import { selectTarget } from './targeting';
import type { EnemySnapshot } from './types';

const enemy = (id: number, distance: number, x: number, z: number): EnemySnapshot => ({ id,
  enemyType: 'swarm', pathDistance: distance, position: { x, z }, direction: { x: 1, z: 0 }, hp: 10, maxHp: 10 });

it('uses inclusive XZ range without a blind spot and deterministic ties regardless of input order', () => {
  const center = { x: 0, z: 0 };
  const near = enemy(4, 1, 0, 0), edge = enemy(3, 2, 3, 4), tie = enemy(2, 2, 3, 4);
  expect(selectTarget([near, edge, tie, enemy(1, 3, 3, 4.001)], center, 5)?.id).toBe(2);
  expect(selectTarget([edge, tie, near], center, 5)?.id).toBe(2);
  expect(selectTarget([near], center, 5)?.id).toBe(4);
  expect(selectTarget([{ ...near, hp: 0 }], center, 5)).toBeNull();
});
import { lineTargets, coneTargets } from './targeting';
import { lineDamage, coneDamage } from './combat';
import { advanceLaser } from './towers';

it('line pierces in distance/ID order, inclusive range/width, unique IDs and optional cap', () => {
  const make = (id: number, x: number, z = 0): EnemySnapshot => ({ id, enemyType: 'swarm',
    position: { x, z }, direction: { x: 1, z: 0 }, pathDistance: 0, hp: 100, maxHp: 100 });
  const e = make(2, 2);
  const enemies = [make(1, 4), e, e, make(3, 2), make(4, 5, 1), make(5, -1), make(6, 5.01)];
  expect(lineTargets(enemies, { x: 0, z: 0 }, { x: 2, z: 0 }, 5, 2).map(e => e.id)).toEqual([2, 3, 1, 4]);
  const hits = lineDamage(enemies, { x: 0, z: 0 }, { x: 1, z: 0 }, 5, 10, 1, 2, 2);
  expect(hits.map(e => [e.id, e.hp])).toEqual([[2, 90], [3, 90]]);
  expect(lineTargets(enemies, { x: 0, z: 0 }, { x: 0, z: 0 }, 5)).toEqual([]);
});

it('cone includes range/angle boundaries, excludes rear and applies direct damage plus one burn', () => {
  const make = (id: number, x: number, z: number): EnemySnapshot => ({ id, enemyType: 'swarm',
    position: { x, z }, direction: { x: 1, z: 0 }, pathDistance: 0, hp: 100, maxHp: 100 });
  const e = make(1, 3, 4);
  const enemies = [e, e, make(2, 5, 0), make(3, -1, 0), make(4, 3, 4.01)];
  const angle = Math.acos(.6);
  expect(coneTargets(enemies, { x: 0, z: 0 }, { x: 1, z: 0 }, 5, angle).map(e => e.id)).toEqual([1, 2]);
  const hits = coneDamage(enemies, { x: 0, z: 0 }, { x: 1, z: 0 }, 5, angle, 10,
    { damage: 2, intervalTicks: 3, durationTicks: 9 }, 1);
  expect(hits.map(e => e.hp)).toEqual([90, 90]);
  expect(hits[0].status?.burn).toEqual({ damage: 2, intervalTicks: 3, nextTick: 4, expiresTick: 10 });
});

it('laser ramps smoothly to a bound, resets on death/range/switch or discontinuous tick', () => {
  const target: EnemySnapshot = { id: 1, enemyType: 'swarm', position: { x: 1, z: 0 },
    direction: { x: 1, z: 0 }, pathDistance: 0, hp: 10, maxHp: 10 };
  const origin = { x: 0, z: 0 };
  let lock = { targetId: null as number | null, ticks: 0 };
  const multipliers: number[] = [];
  for (let tick = 1; tick <= 5; tick++) {
    const result = advanceLaser(lock, target, origin, 2, tick, 2, 3);
    lock = result.lock; multipliers.push(result.multiplier);
  }
  expect(multipliers).toEqual([1, 2, 3, 3, 3]);
  for (const lost of [null, { ...target, hp: 0 }, { ...target, position: { x: 3, z: 0 } }]) {
    const result = advanceLaser(lock, lost, origin, 2, 6, 2, 3);
    expect(result.lock.targetId).toBeNull();
    expect(result.multiplier).toBe(0);
    expect(advanceLaser(result.lock, target, origin, 2, 7, 2, 3).multiplier).toBe(1);
  }
  expect(advanceLaser(lock, { ...target, id: 2 }, origin, 2, 6, 2, 3).multiplier).toBe(1);
  expect(advanceLaser(lock, target, origin, 2, 7, 2, 3).multiplier).toBe(1);
});

it('prioritizes flying enemies for missiles and lasers and keeps ground area attacks off wasps',()=>{
  const origin={x:0,z:0};
  const ground=enemy(1,8,1,0), air={...enemy(2,3,2,0),enemyType:'wasp' as const};
  for (const group of [[ground,air],[air,ground]]) {
    const queen={...air,id:3,boss:'queen' as const,pathDistance:1};
    expect(selectTarget(group,origin,3,'laser')).toBe(air);
    expect(selectTarget([...group,queen],origin,3,'laser')).toBe(queen);
    expect(selectTarget([queen,...group],origin,3,'laser')).toBe(queen);
    expect(selectTarget([queen,...group],origin,3,'laser','first')).toBe(ground);
    expect(selectTarget(group,origin,3,'missile')).toBe(air);
    expect(selectTarget(group,origin,1,'missile')).toBe(ground);
    expect(selectTarget(group,origin,3,'gatling')).toBe(ground);
    expect(lineTargets(group,origin,{x:1,z:0},3,1)).toEqual([ground]);
    expect(coneTargets(group,origin,{x:1,z:0},3,1)).toEqual([ground]);
  }
});
