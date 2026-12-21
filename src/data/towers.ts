import type { TankStats, TowerDefinition, WeaponSpec } from '../sim/config';

/** CP-11 level-1 draft roles, not a balance or full-level-content gate. */
export const coreTowers = [
  { type: 'gatling', footprint: { width: 1, depth: 1 }, unlockWave: 1,
    levels: [{ level: 1, cost: 70, refund: 49, stats: {
      damage: 6, range: 3.6, cooldownTicks: 3, shellSpeed: 1, blastRadius: 0, deployTicks: 0,
      armorPierce: 0, minDamage: 1, weapon: { kind: 'direct' },
    } }] },
  { type: 'tank', footprint: { width: 2, depth: 2 }, unlockWave: 1,
    levels: [{ level: 1, cost: 100, refund: 70, stats: {
      damage: 44, armorPierce: .25, range: 4.5, cooldownTicks: 36, shellSpeed: 12, blastRadius: 1.5, deployTicks: 30,
      minDamageRatio: .1, weapon: { kind: 'shell' },
    } }] },
  { type: 'missile', footprint: { width: 1, depth: 1 }, unlockWave: 1,
    levels: [{ level: 1, cost: 130, refund: 91, stats: {
      damage: 65, range: 5.4, cooldownTicks: 48, shellSpeed: 6.75, blastRadius: .65, deployTicks: 0,
      armorPierce: .9, weapon: { kind: 'homing' },
    } }] },
  { type: 'pulse', footprint: { width: 1, depth: 1 }, unlockWave: 1,
    levels: [{ level: 1, cost: 110, refund: 77, stats: {
      damage: 10, range: 2.7, cooldownTicks: 20, shellSpeed: 1, blastRadius: 0, deployTicks: 0,
      weapon: { kind: 'pulse', slow: { factor: .505, durationTicks: 30 } },
    } }] },
] as const satisfies readonly TowerDefinition[];

/** CP-12 complete roster, level 1 only. */
const roster = [
  ...coreTowers,
  { type: 'railgun', footprint: { width: 1, depth: 1 }, unlockWave: 1,
    levels: [{ level: 1, cost: 160, refund: 112, stats: {
      damage: 90, range: 2, cooldownTicks: 60, shellSpeed: 1, blastRadius: 0, deployTicks: 0,
      armorPierce: .95, weapon: { kind: 'electric' },
    } }] },
  { type: 'flame', footprint: { width: 1, depth: 1 }, unlockWave: 1,
    levels: [{ level: 1, cost: 100, refund: 70, stats: {
      damage: 4, range: 2.25, cooldownTicks: 6, shellSpeed: 1, blastRadius: 0, deployTicks: 0,
      weapon: { kind: 'cone', halfAngle: Math.PI / 4,
        burn: { damage: 5, durationTicks: 45, intervalTicks: 15 } },
    } }] },
  { type: 'laser', footprint: { width: 1, depth: 1 }, unlockWave: 1,
    levels: [{ level: 1, cost: 180, refund: 126, stats: {
      damage: 1.5, range: 2.835, cooldownTicks: 1, shellSpeed: 1, blastRadius: 0, deployTicks: 0,
      armorPierce: .8, minDamageRatio: .2, weapon: { kind: 'laser', rampTicks: 60, maxMultiplier: 5 },
    } }] },
  { type: 'lance', footprint: { width: 1, depth: 1 }, unlockWave: 1,
    levels: [{ level: 1, cost: 200, refund: 140, stats: {
      damage: 105, range: 5.8, cooldownTicks: 54, shellSpeed: 1, blastRadius: 0, deployTicks: 0,
      armorPierce: .85, weapon: { kind: 'line', width: .95, pierceLimit: 5 },
    } }] },
] as const satisfies readonly TowerDefinition[];

/** Upgrade cost is incremental; refund is the configured total sale value at that level.
 * Each upgrade adds 0.14 tiles for railgun and laser, 0.2 otherwise. */
function upgradeStats(stats: TankStats, level: 2 | 3): TankStats {
  const step = level - 1;
  const rangeGain = stats.weapon?.kind === 'electric' || stats.weapon?.kind === 'laser' ? .14 : .2;
  let weapon: WeaponSpec | undefined = stats.weapon;
  if (weapon?.kind === 'pulse') weapon = { ...weapon, slow: {
    factor: weapon.slow.factor - .072 * step, durationTicks: weapon.slow.durationTicks + 10 * step } };
  if (weapon?.kind === 'cone') weapon = { ...weapon, halfAngle: weapon.halfAngle + .08 * step,
    burn: { ...weapon.burn, damage: weapon.burn.damage + 3 * step, durationTicks: weapon.burn.durationTicks + 15 * step } };
  if (weapon?.kind === 'laser') weapon = { ...weapon, rampTicks: weapon.rampTicks - 10 * step,
    maxMultiplier: weapon.maxMultiplier + step };
  return { ...stats, damage: stats.damage * (level === 2 ? 1.65 : 2.6),
    range: Math.round((stats.range + rangeGain * step) * 1000) / 1000, cooldownTicks: Math.max(1, Math.floor(stats.cooldownTicks * (1 - .12 * step))),
    shellSpeed: stats.shellSpeed * (1 + .15 * step), blastRadius: stats.blastRadius > 0 ? stats.blastRadius + .25 * step : 0,
    weapon };
}

type Upgraded<T extends TowerDefinition> = Omit<T, 'levels'> & {
  readonly levels: readonly [T['levels'][0],
    { readonly level: 2; readonly cost: number; readonly refund: number; readonly stats: TankStats },
    { readonly level: 3; readonly cost: number; readonly refund: number; readonly stats: TankStats }];
};
type FullRoster = readonly [Upgraded<typeof roster[0]>, Upgraded<typeof roster[1]>, Upgraded<typeof roster[2]>,
  Upgraded<typeof roster[3]>, Upgraded<typeof roster[4]>, Upgraded<typeof roster[5]>, Upgraded<typeof roster[6]>, Upgraded<typeof roster[7]>];
export const allTowers = roster.map(tower => {
  const base = tower.levels[0];
  const secondCost = Math.round(base.cost * 1.4), thirdCost = Math.round(base.cost * 2.2);
  return { ...tower, levels: [base,
    { level: 2, cost: secondCost, refund: Math.floor((base.cost + secondCost) * .7), stats: upgradeStats(base.stats, 2) },
    { level: 3, cost: thirdCost, refund: Math.floor((base.cost + secondCost + thirdCost) * .7), stats: upgradeStats(base.stats, 3) },
  ] };
}) as unknown as FullRoster;
