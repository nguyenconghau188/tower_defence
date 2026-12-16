import { describe, expect, it } from 'vitest';
import { coreTowers } from '../../data/towers';
import { coreEnemies } from '../../data/enemies';
import type { EnemySnapshot } from '../types';
import { fireWeapon } from './index';
import { fireGatling } from './gatling';
import { firePulse } from './pulse';
import { detonateMissile, fireMissile } from './missile';
import { advanceHomingMissile, advanceShell } from '../projectiles';
import { movementFactor } from '../status';
import { allTowers } from '../../data/towers';
import { advanceLaserLock, fireLaser } from './laser';

const origin = { x: 0, z: 0 };
function enemy(id = 1, x = 1, armor = 0): EnemySnapshot {
  return { id, enemyType: 'swarm', position: { x, z: 0 }, direction: { x: 1, z: 0 },
    pathDistance: x, hp: 100, maxHp: 100, armor };
}
describe('CP-12 weapon dispatch', () => {
  it('rail pierces unique live enemies in distance order, with width, limit and high armor pierce', () => {
    const stats = allTowers[4].levels[0].stats;
    const near = enemy(3, 1, 18), far = enemy(1, 3, 18);
    const targets = [far, near, near, { ...enemy(4, 2), position: { x: 2, z: .31 } }, { ...enemy(5), hp: 0 }];
    const shot = fireWeapon(10, 9, origin, far, targets, stats, 1);
    if (shot.kind !== 'instant') throw new Error('instant expected');
    expect(shot.hits.map(e => e.id)).toEqual([3, 1]);
    expect(shot.hits[0].hp).toBeCloseTo(10.9);
    const limited = fireWeapon(11, 9, origin, far, targets,
      { ...stats, weapon: { ...stats.weapon, pierceLimit: 1 } }, 2);
    expect(limited.kind === 'instant' && limited.hits.map(e => e.id)).toEqual([3]);
  });
  it('flame damages only cone targets and refreshes burn without postponing cadence or burning corpses', () => {
    const stats = allTowers[5].levels[0].stats;
    const shot = fireWeapon(10, 9, origin, enemy(), [enemy(), enemy(2, 2),
      { ...enemy(3), position: { x: -1, z: 0 } }, { ...enemy(4), hp: 1 }, enemy(5, 3)], stats, 10);
    if (shot.kind !== 'instant') throw new Error('instant expected');
    expect(shot.hits.map(e => e.id)).toEqual([1, 2, 4]);
    expect(shot.hits[2].status?.burn).toBeUndefined();
    const refreshed = fireWeapon(11, 9, origin, shot.hits[0], shot.hits, stats, 16);
    if (refreshed.kind !== 'instant') throw new Error('instant expected');
    expect(refreshed.hits[0].status?.burn).toEqual({ damage: 5, intervalTicks: 15, nextTick: 25, expiresTick: 61 });
  });
  it('laser ramps on consecutive ticks and resets immediately for death, range, switch and missing ticks', () => {
    let lock = advanceLaserLock({ targetId: null, ticks: 0 }, enemy(), origin, 4, 1, 2, 3);
    expect(lock.multiplier).toBe(1);
    lock = advanceLaserLock(lock.lock, enemy(), origin, 4, 2, 2, 3);
    expect(lock.multiplier).toBe(2);
    expect(advanceLaserLock(lock.lock, enemy(), origin, 4, 3, 2, 3).multiplier).toBe(3);
    for (const target of [null, { ...enemy(), hp: 0 }, enemy(1, 5)]) {
      expect(advanceLaserLock(lock.lock, target, origin, 4, 3, 2, 3).lock.targetId).toBeNull();
    }
    expect(advanceLaserLock(lock.lock, enemy(2), origin, 4, 3, 2, 3).multiplier).toBe(1);
    expect(advanceLaserLock(lock.lock, enemy(), origin, 4, 4, 2, 3).multiplier).toBe(1);
  });
});
describe('core weapon handlers', () => {
  it('gatling is fast, defeats swarm and runner quickly, but armor sharply mitigates it', () => {
    const stats = coreTowers[0].levels[0].stats;
    expect(stats.cooldownTicks).toBeLessThan(coreTowers[1].levels[0].stats.cooldownTicks);
    for (const definition of coreEnemies) {
      let target: EnemySnapshot = { ...enemy(), hp: definition.maxHp, maxHp: definition.maxHp,
        armor: 'armor' in definition ? definition.armor : 0 };
      const first = fireGatling(target, stats, 10)[0];
      expect(target.hp - first.hp).toBe(definition.type === 'armored' ? 1 : definition.type === 'beast' ? 3 : 6);
      expect(first.status?.lastDamageTick).toBe(10);
      let shots = 0;
      while (target.hp > 0) { target = { ...target, ...fireGatling(target, stats, shots)[0] }; shots++; }
      expect(shots).toBe(definition.type === 'swarm' ? 3 : definition.type === 'runner' ? 5 : definition.type === 'beast' ? 74 : 300);
    }
  });
  it('dispatch preserves legacy fixed aim shell and copies payload', () => {
    const stats = { ...coreTowers[1].levels[0].stats, damage: Number(coreTowers[1].levels[0].stats.damage) };
    const target = enemy();
    const attack = fireWeapon(9, 2, origin, target, [target], stats, 1);
    expect(attack.kind).toBe('shell');
    if (attack.kind !== 'shell') throw new Error('expected shell');
    stats.damage = 999;
    expect(attack.projectile.damage).toBe(40);
    expect(advanceShell(attack.projectile).impactPoint).toEqual({ x: 1, z: 0 });
  });
  it('homing follows moving target then permanently falls back and detonates idempotently', () => {
    const stats = { ...coreTowers[2].levels[0].stats, shellSpeed: 30, blastRadius: 0 };
    let missile = fireMissile(9, 2, origin, enemy(1, 4), stats);
    missile = advanceHomingMissile(missile, [enemy(1, 5)]);
    expect(missile.position.x).toBe(1);
    expect(missile.impactPoint.x).toBe(5);
    missile = advanceHomingMissile(missile, []);
    missile = advanceHomingMissile(missile, [enemy(1, 20)]);
    expect(missile.lostTarget).toBe(true);
    expect(missile.impactPoint.x).toBe(5);
    while (!missile.detonated) missile = advanceHomingMissile(missile, []);
    expect(advanceHomingMissile(missile, [])).toBe(missile);
    expect(detonateMissile(missile, [enemy(2, 5), enemy(3, 6)], 12).hitEnemyIds).toEqual([2]);
  });
  it('missile zero radius tracked hit is single-target; positive radius is one unique-ID splash with pierce', () => {
    const stats = { ...coreTowers[2].levels[0].stats, shellSpeed: 300, blastRadius: 0 };
    const target = enemy(1, 1, 18), other = enemy(2, 1, 18);
    const missile = advanceHomingMissile(fireMissile(9, 2, origin, target, stats), [target]);
    const direct = detonateMissile(missile, [target, other], 8);
    expect(direct.hitEnemyIds).toEqual([1]);
    expect(direct.survivors[0].hp).toBeCloseTo(36.8);
    expect(direct.survivors[0].status?.lastDamageTick).toBe(8);
    expect(direct.survivors[1].hp).toBe(100);
    const splash = detonateMissile({ ...missile, blastRadius: 1 }, [target, other, other, enemy(3, 2), enemy(4, 2.01)], 9);
    expect(splash.hitEnemyIds).toEqual([1, 2, 3]);
  });
  it('missile copies fire-time stats and zero-distance detonation cannot damage a bystander twice', () => {
    const stats = { ...coreTowers[2].levels[0].stats, damage: 65, armorPierce: .9, blastRadius: 1 };
    const target = enemy(1, 0, 18);
    const fired = fireMissile(9, 2, origin, target, stats);
    stats.damage = 999; stats.armorPierce = 0; stats.blastRadius = 10;
    const missile = advanceHomingMissile(fired, [target]);
    expect(missile.detonated).toBe(true);
    expect(missile).toMatchObject({ damage: 65, armorPierce: .9, blastRadius: 1 });
    const result = detonateMissile(missile, [target, target, enemy(2, 1.01)], 7);
    expect(result.hitEnemyIds).toEqual([1]);
    expect(result.survivors).toHaveLength(2);
    expect(result.survivors[0].hp).toBeCloseTo(36.8);
  });
  it('pulse uses directional inclusive range and strongest slow + weaker refresh, never multiplication', () => {
    const stats = coreTowers[3].levels[0].stats;
    let hits = firePulse([enemy(3, stats.range + .01), enemy(2, stats.range), enemy(1, 2), enemy(4, -2)], origin, enemy().position, stats,
      { factor: .4, durationTicks: 10 }, 5);
    expect(hits.map(e => e.id)).toEqual([1, 2]);
    hits = firePulse(hits, origin, enemy().position, stats, { factor: .8, durationTicks: 20 }, 10);
    for (const hit of hits) {
      expect(hit.status?.slow).toEqual({ factor: .4, expiresTick: 30 });
      expect(hit.hp).toBe(80);
      expect(movementFactor(hit, 29)).toBe(.4);
      expect(movementFactor(hit, 30)).toBe(1);
    }
    const fresh = firePulse(hits, origin, enemy().position, stats, { factor: .8, durationTicks: 10 }, 30);
    expect(fresh[0].status?.slow?.factor).toBe(.8);
  });
  it('aims a 75 degree frost fan at the target, excluding airborne enemies', () => {
    const stats = coreTowers[3].levels[0].stats;
    const targets = [0,37,-37,38,-38,180,0].map((angle,id) => ({
      ...enemy(id), enemyType:id===6 ? 'wasp' as const : 'swarm' as const,
      position:{x:Math.sin(angle*Math.PI/180),z:Math.cos(angle*Math.PI/180)}
    }));
    const shot = fireWeapon(1, 2, origin, targets[0], targets, stats, 1);
    if (shot.kind !== 'instant') throw new Error('instant expected');
    expect(shot.point).toEqual(targets[0].position);
    expect(shot.hits.map(e=>e.id)).toEqual([0,1,2]);
    expect(movementFactor(shot.hits[0],1)).toBeCloseTo(.505);
  });
  it('pulse slow resistance does not suppress electric damage or slow dead targets', () => {
    const stats = coreTowers[3].levels[0].stats;
    const hits = firePulse([{ ...enemy(), slowResist: 1 }, { ...enemy(2), hp: 1 }], origin, enemy().position, stats, stats.weapon.slow, 2);
    expect(hits[0].hp).toBe(90);
    expect(hits[0].status?.slow).toBeUndefined();
    expect(hits[1].hp).toBe(0);
    expect(hits[1].status?.slow).toBeUndefined();
  });
});

it('laser slows flyers, doubles ramped damage against the queen and respects resistance', () => {
  const stats = { ...allTowers[6].levels[0].stats, damage: 10, matchup: 'laser' as const };
  const wasp = { ...enemy(), enemyType: 'wasp' as const };
  const [hit] = fireLaser(wasp, stats, 10, 2);
  expect(hit.hp).toBe(80);
  expect(movementFactor(hit, 39)).toBeCloseTo(.6);
  expect(movementFactor(hit, 40)).toBe(1);
  const [queen] = fireLaser({ ...wasp, boss: 'queen', slowResist: .5 }, stats, 10, 2);
  expect(queen.hp).toBe(60);
  const [again] = fireLaser(queen, stats, 20, 1);
  expect(movementFactor(again, 34)).toBeCloseTo(.8);
  expect(movementFactor(again, 35)).toBe(1);
  const [ground] = fireLaser({ ...enemy(), enemyType: 'armored', boss: 'scorpion' }, stats, 10, 2);
  expect(ground.hp).toBe(80);
  expect(ground.status?.slow).toBeUndefined();
});
