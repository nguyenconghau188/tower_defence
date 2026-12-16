import { expect, it } from 'vitest';
import { validateConfig } from '../sim/config';
import { prototypeConfig } from './prototype';
import { coreEnemies, allEnemies } from './enemies';

it('has exactly nine types, splitter reuses swarm, and validates child economy fields', () => {
  expect(allEnemies.map(e => e.type)).toEqual(['swarm', 'runner', 'beast', 'armored', 'regenerator', 'electricResistant', 'splitter', 'wasp', 'flash']);
  expect(allEnemies[6].splitOnDeath.enemyType).toBe('swarm');
  for (const [field, values] of [['childBounty', [-1, .5, NaN]], ['childLeakDamage', [-1, Infinity, NaN]]] as const) {
    for (const value of values) {
      expect(() => validateConfig({ ...prototypeConfig, enemies: [...allEnemies.slice(0, 6),
        { ...allEnemies[6], splitOnDeath: { ...allEnemies[6].splitOnDeath, [field]: value } }] })).toThrow(field);
    }
  }
});

it('validates four core enemy roles and every spawn reference without CP-12 traits', () => {
  expect(coreEnemies.map(e => e.type)).toEqual(['swarm', 'runner', 'beast', 'armored']);
  expect(() => validateConfig({ ...prototypeConfig, enemies: coreEnemies,
    waves: [{ spawns: coreEnemies.map(e => ({ atTick: 0, enemyType: e.type })) }] })).not.toThrow();
  expect(coreEnemies[1].speed).toBeGreaterThan(coreEnemies[0].speed);
  expect(coreEnemies[2].maxHp).toBeGreaterThan(coreEnemies[1].maxHp);
  expect(coreEnemies[3].armor).toBeGreaterThan(coreEnemies[2].armor);
  for (const e of coreEnemies) {
    expect(e).not.toHaveProperty('regenRate');
    expect(e).not.toHaveProperty('slowResist');
    expect(e).not.toHaveProperty('splitOnDeath');
  }
});
