import type { GameConfig } from '../sim/config';

/** Draft M1 tuning only; headless wave/economy/tank combat is implemented, not browser-balanced. */
export const prototypeConfig = {
  id: 'prototype',
  grid: {
    origin: { x: 0, z: 0 }, width: 12, depth: 8,
    pathCells: Array.from({ length: 12 }, (_, x) => ({ x, z: 3 })),
    blockedCells: [{ x: 0, z: 0 }],
  },
  path: [{ x: 0.5, z: 3.5 }, { x: 6.5, z: 3.5 }, { x: 11.5, z: 3.5 }],
  towers: [{
    type: 'tank', footprint: { width: 2, depth: 2 }, unlockWave: 1,
    levels: [{ level: 1, cost: 100, refund: 70,
      stats: { damage: 40, range: 5, cooldownTicks: 30, shellSpeed: 12, blastRadius: 1.5, deployTicks: 30 } }],
  }],
  enemies: [{ type: 'swarm', maxHp: 60, speed: 1.5, bounty: 15, leakDamage: 1 }],
  waves: [
    {
      spawns: [
        { atTick: 0, enemyType: 'swarm' },
        { atTick: 15, enemyType: 'swarm' },
        { atTick: 30, enemyType: 'swarm' },
        { atTick: 45, enemyType: 'swarm' },
      ],
    },
    {
      spawns: [
        { atTick: 0, enemyType: 'swarm' },
        { atTick: 0, enemyType: 'swarm' },
        { atTick: 20, enemyType: 'swarm' },
        { atTick: 20, enemyType: 'swarm' },
        { atTick: 40, enemyType: 'swarm' },
        { atTick: 40, enemyType: 'swarm' },
        { atTick: 60, enemyType: 'swarm' },
      ],
    },
  ],
  startingMoney: 300, baseDurability: 10,
} as const satisfies GameConfig;
