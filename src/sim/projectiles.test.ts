import { expect, it } from 'vitest';
import { prototypeConfig } from '../data/prototype';
import { advanceShell, createShell, shellSnapshot } from './projectiles';
import { advanceHomingMissile, createHomingMissile } from './projectiles';
import type { EnemySnapshot } from './types';

it('copies aim/origin and fire-time damage/radius/speed, using fixed integral travel ticks', () => {
  const stats = { ...prototypeConfig.towers[0].levels[0].stats, damage: 40 as number,
    blastRadius: 1.5 as number, shellSpeed: 30 };
  const from = { x: 0, z: 0 }, aim = { x: 3, z: 4 };
  let shell = createShell(3, 1, from, aim, stats);
  stats.damage = 999; stats.blastRadius = 999; stats.shellSpeed = 999;
  from.x = 999; aim.x = 999;
  expect(shell).toMatchObject({ damage: 40, blastRadius: 1.5, speed: 30, travelTicks: 5 });
  for (let i = 0; i < 4; i++) shell = advanceShell(shell);
  expect(shellSnapshot(shell)).toMatchObject({ flightProgress: 0.8, impactPoint: { x: 3, z: 4 } });
  shell = advanceShell(shell);
  expect(shellSnapshot(shell)).toMatchObject({ flightProgress: 1, position: { x: 3, z: 4 } });
  expect(createShell(4, 1, { x: 0, z: 0 }, { x: 0, z: 0 }, stats).travelTicks).toBe(1);
});

it('homing follows live target, then permanently detonates at last known point after mid-flight death', () => {
  const target: EnemySnapshot = { id: 2, enemyType: 'swarm', position: { x: 4, z: 0 },
    direction: { x: 1, z: 0 }, pathDistance: 0, hp: 10, maxHp: 10 };
  const stats = { ...prototypeConfig.towers[0].levels[0].stats, shellSpeed: 30 };
  let missile = createHomingMissile(3, 1, { x: 0, z: 0 }, target, stats);
  missile = advanceHomingMissile(missile, [target]);
  expect(missile.position).toEqual({ x: 1, z: 0 });
  missile = advanceHomingMissile(missile, [{ ...target, position: { x: 5, z: 0 } }]);
  expect(missile.impactPoint).toEqual({ x: 5, z: 0 });
  missile = advanceHomingMissile(missile, [{ ...target, hp: 0 }]);
  expect(missile.lostTarget).toBe(true);
  missile = advanceHomingMissile(missile, [{ ...target, position: { x: 100, z: 0 } }]);
  missile = advanceHomingMissile(missile, []);
  expect(missile.detonated).toBe(true);
  expect(missile.position).toEqual({ x: 5, z: 0 });
  expect(advanceHomingMissile(missile, [target])).toEqual(missile);
});

it('homing at zero distance detonates on first step without NaN', () => {
  const target: EnemySnapshot = { id: 2, enemyType: 'swarm', position: { x: 0, z: 0 },
    direction: { x: 1, z: 0 }, pathDistance: 0, hp: 10, maxHp: 10 };
  const missile = createHomingMissile(3, 1, target.position, target, prototypeConfig.towers[0].levels[0].stats);
  expect(advanceHomingMissile(missile, [])).toMatchObject({ detonated: true, position: { x: 0, z: 0 } });
});
