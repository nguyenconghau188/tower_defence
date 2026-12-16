import { describe, expect, it } from 'vitest';
import { prototypeConfig } from '../data/prototype';
import { validateConfig } from './config';

type Mutable<T> = T extends object ? { -readonly [K in keyof T]: Mutable<T[K]> } : T;
type Fixture = Mutable<import('./config').GameConfig>;
function fixture(): Fixture { return structuredClone(prototypeConfig) as unknown as Fixture; }

it('validates M2 enemy fields and acyclic split references with precise paths', () => {
  for (const [field, value] of [['armor', -1], ['armor', Infinity], ['slowResist', -1],
    ['slowResist', 1.01], ['regenRate', -1], ['regenDelayTicks', .5], ['regenDelayTicks', -1]] as const) {
    const c = fixture(); Object.assign(c.enemies[0], { [field]: value });
    expect(() => validateConfig(c)).toThrow(`config.enemies[0].${field}`);
  }
  const c = fixture();
  c.enemies.push({ ...c.enemies[0], type: 'splitter', splitOnDeath: { enemyType: 'swarm', count: 2 } });
  expect(() => validateConfig(c)).not.toThrow();
  c.enemies[0].splitOnDeath = { enemyType: 'splitter', count: 1 };
  expect(() => validateConfig(c)).toThrow('cyclic split chain');
  c.enemies[0].splitOnDeath = { enemyType: 'swarm', count: 1 };
  expect(() => validateConfig(c)).toThrow('cyclic split chain');
  c.enemies[0].splitOnDeath = { enemyType: 'beast', count: 1 };
  expect(() => validateConfig(c)).toThrow('splitOnDeath.enemyType');
  c.enemies[0].splitOnDeath = { enemyType: 'swarm', count: 0 };
  expect(() => validateConfig(c)).toThrow('splitOnDeath.count');
});

it('rejects invalid M2 damage floors and discriminated weapon payloads', () => {
  const invalid = [
    { armorPierce: 1.1 }, { armorPierce: -1 }, { minDamageRatio: 2 }, { minDamage: -1 },
    { weapon: { kind: 'unknown' } }, { weapon: { kind: 'line', width: -1 } },
    { weapon: { kind: 'line', width: 0, pierceLimit: .5 } },
    { weapon: { kind: 'pulse', slow: { factor: 1.1, durationTicks: 1 } } },
    { weapon: { kind: 'pulse', slow: { factor: .5, durationTicks: 0 } } },
    { weapon: { kind: 'cone', halfAngle: 4, burn: {} } },
    { weapon: { kind: 'cone', halfAngle: 1, burn: { damage: -1, durationTicks: 1, intervalTicks: 1 } } },
    { weapon: { kind: 'cone', halfAngle: 1, burn: { damage: 1, durationTicks: 1, intervalTicks: 0 } } },
    { weapon: { kind: 'laser', rampTicks: 0, maxMultiplier: 2 } },
    { weapon: { kind: 'laser', rampTicks: 1, maxMultiplier: .9 } },
  ];
  for (const fields of invalid) {
    const c = fixture(); Object.assign(c.towers[0].levels[0].stats, fields);
    expect(() => validateConfig(c)).toThrow('config.towers[0].levels[0].stats');
  }
  for (const weapon of [{ kind: 'homing' }, { kind: 'pulse', slow: { factor: .5, durationTicks: 3 } },
    { kind: 'line', width: 0, pierceLimit: 2 },
    { kind: 'cone', halfAngle: 1, burn: { damage: 1, durationTicks: 3, intervalTicks: 1 } },
    { kind: 'laser', rampTicks: 3, maxMultiplier: 2 }]) {
    const c = fixture(); Object.assign(c.towers[0].levels[0].stats, { weapon });
    expect(() => validateConfig(c)).not.toThrow();
  }
});

describe('config validation', () => {
  it('accepts the small prototype without requiring 30 waves or seven unit types', () => {
    expect(() => validateConfig(prototypeConfig)).not.toThrow();
    const c = fixture();
    c.waves[0].spawns[1].atTick = 0;
    expect(() => validateConfig(c)).not.toThrow();
  });

  const invalid: [string, (c: Fixture) => void, string][] = [
    ['NaN money', c => { c.startingMoney = NaN; }, 'config.startingMoney'],
    ['negative money', c => { c.startingMoney = -1; }, 'config.startingMoney'],
    ['fractional money', c => { c.startingMoney = 1.5; }, 'config.startingMoney'],
    ['infinite durability', c => { c.baseDurability = Infinity; }, 'config.baseDurability'],
    ['zero durability', c => { c.baseDurability = 0; }, 'config.baseDurability'],
    ['empty ID', c => { c.id = ''; }, 'config.id'],
    ['fractional grid', c => { c.grid.width = 3.5; }, 'config.grid.width'],
    ['invalid origin', c => { c.grid.origin.x = NaN; }, 'config.grid.origin.x'],
    ['duplicate cell', c => { c.grid.pathCells.push(c.grid.pathCells[0]); }, 'config.grid.pathCells[12]'],
    ['outside cell', c => { c.grid.blockedCells[0].x = 12; }, 'config.grid.blockedCells[0]'],
    ['blocked path', c => { c.grid.blockedCells[0] = { x: 1, z: 3 }; }, 'config.grid.blockedCells[0]'],
    ['short path', c => { c.path = [c.path[0]]; }, 'config.path'],
    ['zero segment', c => { c.path[1] = c.path[0]; }, 'config.path[1]'],
    ['uncovered segment interior', c => { c.grid.pathCells.splice(3, 1); }, 'config.path[1]'],
    ['nonfinite waypoint', c => { c.path[1].z = Infinity; }, 'config.path[1].z'],
    ['duplicate tower', c => { c.towers.push(c.towers[0]); }, 'config.towers[1].type'],
    ['unknown tower', c => { (c.towers[0] as { type: string }).type = 'bogus'; }, 'config.towers[0].type'],
    ['zero footprint', c => { c.towers[0].footprint.width = 0; }, 'config.towers[0].footprint.width'],
    ['zero unlock wave', c => { c.towers[0].unlockWave = 0; }, 'config.towers[0].unlockWave'],
    ['duplicate level', c => { c.towers[0].levels.push(c.towers[0].levels[0]); }, 'config.towers[0].levels[1].level'],
    ['invalid level', c => { (c.towers[0].levels[0] as { level: number }).level = 5; }, 'config.towers[0].levels[0].level'],
    ['missing level one', c => { c.towers[0].levels[0].level = 2; }, 'config.towers[0].levels'],
    ['negative cost', c => { c.towers[0].levels[0].cost = -1; }, 'config.towers[0].levels[0].cost'],
    ['fractional refund', c => { c.towers[0].levels[0].refund = 0.1; }, 'config.towers[0].levels[0].refund'],
    ['negative radius', c => { c.towers[0].levels[0].stats.blastRadius = -1; }, 'stats.blastRadius'],
    ['zero range', c => { c.towers[0].levels[0].stats.range = 0; }, 'stats.range'],
    ['zero shell speed', c => { c.towers[0].levels[0].stats.shellSpeed = 0; }, 'stats.shellSpeed'],
    ['fractional cooldown', c => { c.towers[0].levels[0].stats.cooldownTicks = 1.5; }, 'stats.cooldownTicks'],
    ['negative deploy', c => { c.towers[0].levels[0].stats.deployTicks = -1; }, 'stats.deployTicks'],
    ['duplicate enemy', c => { c.enemies.push(c.enemies[0]); }, 'config.enemies[1].type'],
    ['unknown enemy', c => { (c.enemies[0] as { type: string }).type = 'bogus'; }, 'config.enemies[0].type'],
    ['zero hp', c => { c.enemies[0].maxHp = 0; }, 'config.enemies[0].maxHp'],
    ['zero speed', c => { c.enemies[0].speed = 0; }, 'config.enemies[0].speed'],
    ['fractional bounty', c => { c.enemies[0].bounty = 0.5; }, 'config.enemies[0].bounty'],
    ['zero leak', c => { c.enemies[0].leakDamage = 0; }, 'config.enemies[0].leakDamage'],
    ['no waves', c => { c.waves = []; }, 'config.waves'],
    ['unknown reference', c => { c.waves[0].spawns[0].enemyType = 'runner'; }, 'config.waves[0].spawns[0].enemyType'],
    ['negative offset', c => { c.waves[0].spawns[0].atTick = -1; }, 'config.waves[0].spawns[0].atTick'],
    ['fractional offset', c => { c.waves[0].spawns[0].atTick = 0.1; }, 'config.waves[0].spawns[0].atTick'],
    ['out of order spawns', c => { c.waves[0].spawns[0].atTick = 40; }, 'config.waves[0].spawns[1].atTick'],
    ['missing nested object', c => { delete (c as Partial<Fixture>).grid; }, 'config.grid'],
    ['invalid array', c => { (c as unknown as { waves: null }).waves = null; }, 'config.waves'],
    ['sparse pathCells', c => { c.grid.pathCells = new Array(1) as unknown as Fixture['grid']['pathCells']; }, 'config.grid.pathCells[0]'],
    ['sparse blockedCells', c => { c.grid.blockedCells = new Array(1) as unknown as Fixture['grid']['blockedCells']; }, 'config.grid.blockedCells[0]'],
    ['sparse path', c => { c.path = new Array(2) as unknown as Fixture['path']; }, 'config.path[0]'],
    ['sparse middle path', c => { const arr = [c.path[0], c.path[1]]; delete (arr as unknown as Record<number, unknown>)[1]; c.path = arr as unknown as Fixture['path']; }, 'config.path[1]'],
    ['sparse towers', c => { c.towers = new Array(1) as unknown as Fixture['towers']; }, 'config.towers[0]'],
    ['sparse levels', c => { c.towers[0].levels = new Array(1) as unknown as Fixture['towers'][0]['levels']; }, 'config.towers[0].levels[0]'],
    ['sparse enemies', c => { c.enemies = new Array(1) as unknown as Fixture['enemies']; }, 'config.enemies[0]'],
    ['sparse waves', c => { c.waves = new Array(1) as unknown as Fixture['waves']; }, 'config.waves[0]'],
    ['sparse middle wave', c => { const arr = [c.waves[0]]; (arr as unknown as Record<number, unknown>)[2] = c.waves[0]; c.waves = arr as unknown as Fixture['waves']; }, 'config.waves[1]'],
    ['sparse spawns', c => { c.waves[0].spawns = new Array(1) as unknown as Fixture['waves'][0]['spawns']; }, 'config.waves[0].spawns[0]'],
  ];
  it.each(invalid)('rejects %s with its field path', (_, mutate, field) => {
    const config = fixture();
    mutate(config);
    expect(() => validateConfig(config)).toThrow(field);
  });
  it('rejects malformed root values rather than leaking a property access error', () => {
    for (const value of [null, [], 5, undefined]) expect(() => validateConfig(value)).toThrow('config:');
  });

  it('validates short path on a wide grid without scanning entire grid dimensions', () => {
    const c = fixture();
    c.grid.width = 1_000_000_000;
    c.grid.depth = 1_000_000_000;
    expect(() => validateConfig(c)).not.toThrow();
  });

  it('preserves coverage correctness for diagonal segments', () => {
    const c = fixture();
    c.grid.width = 4;
    c.grid.depth = 4;
    c.grid.pathCells = [{ x: 0, z: 0 }, { x: 1, z: 1 }, { x: 2, z: 2 }];
    c.grid.blockedCells = [];
    c.path = [{ x: 0.5, z: 0.5 }, { x: 2.5, z: 2.5 }];
    expect(() => validateConfig(c)).not.toThrow();

    // Intermediate cell (1, 1) missing
    c.grid.pathCells = [{ x: 0, z: 0 }, { x: 2, z: 2 }];
    expect(() => validateConfig(c)).toThrow('path not covered by grid.pathCells');

    // Diagonal crossing non-diagonal intermediate cell: (0.2, 0.8) to (1.8, 1.2) crosses line x=1 at t=0.5 and line z=1 at t=0.5?
    // Let's use (0.2, 0.6) to (1.8, 1.4): x=1 at (1-0.2)/1.6 = 0.5; z=1 at (1-0.6)/0.8 = 0.5.
    // Let's offset them: (0.2, 0.5) to (1.8, 2.5):
    // x=1 at (1-0.2)/1.6 = 0.5.
    // z=1 at (1-0.5)/2.0 = 0.25.
    // Between t=0.25 and t=0.5 (e.g. t=0.375): x = 0.2 + 1.6*0.375 = 0.8 (cell x=0), z = 0.5 + 2.0*0.375 = 1.25 (cell z=1).
    // Segment passes through (0, 1). If pathCells has (0, 0), (1, 1), (1, 2) but lacks (0, 1), it must fail.
    c.grid.pathCells = [{ x: 0, z: 0 }, { x: 1, z: 1 }, { x: 1, z: 2 }];
    c.path = [{ x: 0.2, z: 0.5 }, { x: 1.8, z: 2.5 }];
    expect(() => validateConfig(c)).toThrow('path not covered by grid.pathCells');
    c.grid.pathCells.push({ x: 0, z: 1 });
    expect(() => validateConfig(c)).not.toThrow();
  });

  it('preserves coverage correctness for reverse segments', () => {
    const c = fixture();
    c.grid.width = 4;
    c.grid.depth = 4;
    c.grid.pathCells = [{ x: 2, z: 1 }, { x: 1, z: 1 }, { x: 0, z: 1 }];
    c.grid.blockedCells = [];
    c.path = [{ x: 2.5, z: 1.5 }, { x: 0.5, z: 1.5 }];
    expect(() => validateConfig(c)).not.toThrow();

    c.grid.pathCells = [{ x: 2, z: 1 }, { x: 0, z: 1 }];
    expect(() => validateConfig(c)).toThrow('path not covered by grid.pathCells');
  });

  it('preserves coverage correctness for segments on boundaries', () => {
    const c = fixture();
    c.grid.width = 4;
    c.grid.depth = 4;
    c.grid.pathCells = [{ x: 1, z: 0 }, { x: 1, z: 1 }];
    c.grid.blockedCells = [];
    c.path = [{ x: 1.0, z: 0.2 }, { x: 1.0, z: 1.8 }];
    expect(() => validateConfig(c)).not.toThrow();

    c.grid.pathCells = [{ x: 1, z: 0 }];
    expect(() => validateConfig(c)).toThrow('path not covered by grid.pathCells');
  });
});
