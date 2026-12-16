import { expect, it } from 'vitest';
import { applyBurn, applySlow, advanceStatus, movementFactor } from './status';
import { damageEnemy } from './damage';
import { createClock } from './clock';
import type { EnemySnapshot } from './types';

const definition = { type: 'swarm' as const, maxHp: 100, speed: 1, bounty: 1, leakDamage: 1,
  regenRate: 30, regenDelayTicks: 3 };
function enemy(): EnemySnapshot {
  return { id: 1, enemyType: 'swarm', position: { x: 0, z: 0 }, direction: { x: 1, z: 0 },
    pathDistance: 0, hp: 100, maxHp: 100 };
}

it('strongest active slow wins, weaker refresh extends duration, and expiration does not compound', () => {
  let e = applySlow(enemy(), { factor: .4, durationTicks: 5 }, 1);
  e = applySlow(e, { factor: .8, durationTicks: 8 }, 2);
  expect(movementFactor(e, 9)).toBe(.4);
  expect(movementFactor(e, 10)).toBe(1);
  e = applySlow(e, { factor: .7, durationTicks: 2 }, 10);
  expect(movementFactor(e, 10)).toBe(.7);
  for (let i = 0; i < 100; i++) e = applySlow(e, { factor: .7, durationTicks: 2 }, 10);
  expect(movementFactor(e, 10)).toBe(.7);
});

it('resistance reduces potency AND duration, never electric/direct damage', () => {
  const e = applySlow({ ...enemy(), slowResist: .5 }, { factor: .2, durationTicks: 9 }, 1);
  expect(movementFactor(e, 1)).toBe(.6);
  expect(movementFactor(e, 6)).toBe(1);
  expect(damageEnemy(e, 20, {}, 1).hp).toBe(80);
  const immuneSlow = applySlow({ ...enemy(), slowResist: 1 }, { factor: 0, durationTicks: 10 }, 1);
  expect(movementFactor(immuneSlow, 1)).toBe(1);
  expect(damageEnemy(immuneSlow, 20).hp).toBe(80);
});

it('burn refresh keeps cadence/strongest damage and does not stack or postpone a due tick', () => {
  let e = applyBurn(enemy(), { damage: 5, intervalTicks: 2, durationTicks: 4 }, 0);
  e = applyBurn(e, { damage: 2, intervalTicks: 1, durationTicks: 5 }, 1);
  const hp: number[] = [];
  for (let tick = 1; tick <= 7; tick++) {
    e = advanceStatus(e, { ...definition, regenRate: 0 }, tick); hp.push(e.hp);
  }
  expect(hp).toEqual([100, 95, 95, 90, 90, 85, 85]);
});

it('regen waits full delay after both direct and DoT damage and caps healing', () => {
  let e = damageEnemy(enemy(), 10, {}, 1);
  expect(advanceStatus(e, definition, 3).hp).toBe(90);
  expect(advanceStatus(e, definition, 4).hp).toBe(91);
  e = applyBurn(e, { damage: 5, intervalTicks: 2, durationTicks: 2 }, 2);
  e = advanceStatus(e, definition, 4);
  expect(e.hp).toBe(85);
  expect(e.status?.lastDamageTick).toBe(4);
  expect(advanceStatus(e, definition, 6).hp).toBe(85);
  expect(advanceStatus(e, definition, 7).hp).toBe(86);
  expect(advanceStatus({ ...e, hp: 99.5 }, definition, 7).hp).toBe(100);
  expect(advanceStatus({ ...e, hp: 0 }, definition, 7).hp).toBe(0);
});

it('fixed burn/slow/regen timeline is identical at 1x/2x and different render cadence', () => {
  function run(speed: 1 | 2, fps: number) {
    const clock = createClock(); clock.setSpeed(speed);
    let e = enemy(), tick = 0;
    const timeline: EnemySnapshot[] = [];
    while (tick < 120) {
      const frame = clock.advance(1 / fps);
      for (let i = 0; i < frame.steps && tick < 120; i++) {
        tick++;
        if (tick === 1 || tick === 21) {
          e = applyBurn(e, { damage: 3, intervalTicks: 5, durationTicks: 30 }, tick);
          e = applySlow(e, { factor: .5, durationTicks: 30 }, tick);
        }
        e = advanceStatus(e, definition, tick); timeline.push(e);
      }
    }
    return timeline;
  }
  expect(run(2, 144)).toEqual(run(1, 60));
  expect(run(2, 20)).toEqual(run(1, 144));
});
