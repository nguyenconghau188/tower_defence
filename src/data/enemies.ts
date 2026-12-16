import type { EnemyDefinition } from '../sim/config';

/** Small groups, fast leaks, high-HP brute, and heavy armor respectively. */
export const coreEnemies = [
  { type: 'swarm', maxHp: 18, speed: 1.5, bounty: 5, leakDamage: 1 },
  { type: 'runner', maxHp: 30, speed: 3, bounty: 8, leakDamage: 1 },
  { type: 'beast', maxHp: 220, speed: 1, armor: 3, bounty: 25, leakDamage: 3 },
  { type: 'armored', maxHp: 300, speed: .7, armor: 18, bounty: 35, leakDamage: 4 },
] as const satisfies readonly EnemyDefinition[];

export const allEnemies = [
  ...coreEnemies,
  { type: 'regenerator', maxHp: 180, speed: 1, bounty: 25, leakDamage: 3,
    regenRate: 15, regenDelayTicks: 60 },
  { type: 'electricResistant', maxHp: 120, speed: 1.4, bounty: 20, leakDamage: 2, slowResist: .75 },
  { type: 'splitter', maxHp: 100, speed: 1.1, bounty: 20, leakDamage: 3,
    splitOnDeath: { enemyType: 'swarm', count: 3, childBounty: 0, childLeakDamage: 1 } },
  { type: 'wasp', maxHp: 105, speed: 2.55, bounty: 8, leakDamage: 1 },
  { type:'flash',maxHp:36,speed:5.8,bounty:8,leakDamage:1,slowResist:1 },
] as const satisfies readonly EnemyDefinition[];
