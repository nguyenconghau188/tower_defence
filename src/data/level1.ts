import type { GameConfig, SpawnDefinition } from '../sim/config';
import { detachedReadonly } from '../sim/types';
import type { Cell, EnemyType } from '../sim/types';
import { LANE_OFFSET } from '../sim/path';
import { allEnemies } from './enemies';
import { applyTowerUnlocks, LEVEL1_INTRODUCTIONS } from './introductions';
import { allTowers } from './towers';

interface SpawnGroup {
  readonly boss?:SpawnDefinition['boss'];
  readonly enemyType: EnemyType;
  readonly count: number;
  readonly startTick: number;
  readonly intervalTicks: number;
}


// Replace some runners without inflating the wave budget or changing spawn times.
export function flashRunners(spawns:readonly SpawnDefinition[],wave:number,first:number) {
  if(wave<first) return spawns;
  let runner=0;
  const spacing=wave<10?5:wave<20?4:3;
  return spawns.map(e=>e.enemyType==='runner' && runner++%spacing===1
    ? {...e,enemyType:'flash' as const} : e);
}

function scaleWave(spawns:readonly SpawnDefinition[],wave:number) {
  const progress=Math.max(0,wave-7)/23;
  // Shorten gaps as longer queues form, keeping the opening seven waves intact.
  const tempo=1-.26*progress-.13*Math.min(1,progress*4)-.06*Math.max(0,Math.min(1,(wave-13)/5));
  return {
    spawns:(wave===5 || wave>10 ? flashRunners(spawns,wave,5) : spawns).map(entry=>({...entry,atTick:Math.round(entry.atTick*tempo)})),
    healthScale:1+.65*progress+3.35*progress**2.6,speedScale:1+.24*progress**2};
}

export function buildWave(groups: readonly SpawnGroup[]): { readonly spawns: readonly SpawnDefinition[] } {
  const spawns: SpawnDefinition[] = [];
  for (const group of groups) {
    for (let i = 0; i < group.count; i++) {
      // Uneven gaps without changing group duration or replay determinism.
      const jitter=i===0 ? 0 : (((i*37+group.startTick)%13)-6)*.048;
      const side=(i*5+group.startTick)%9<4 ? -1 : 1;
      spawns.push({
        atTick:Math.round((group.startTick+(i+jitter)*group.intervalTicks)*3.2),
        enemyType: group.enemyType,
        ...(group.boss ? {boss:group.boss} : group.enemyType==='wasp' ? {} : {lane:side*LANE_OFFSET}),
      });
    }
  }
  spawns.sort((a, b) => a.atTick - b.atTick);
  return { spawns };
}

function lineCells(x0: number, z0: number, x1: number, z1: number): Cell[] {
  const cells: Cell[] = [];
  const dx = Math.sign(x1 - x0);
  const dz = Math.sign(z1 - z0);
  let x = x0;
  let z = z0;
  while (true) {
    cells.push({ x, z });
    if (x === x1 && z === z1) break;
    x += dx;
    z += dz;
  }
  return cells;
}

function uniqueCells(cells: readonly Cell[]): Cell[] {
  const seen = new Set<string>();
  const result: Cell[] = [];
  for (const cell of cells) {
    const key = `${cell.x},${cell.z}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cell);
    }
  }
  return result;
}

// One route drives the walkable tiles, world-space movement and direction markers.
const route: readonly Cell[] = [
  { x: 0, z: 2 }, { x: 4, z: 2 }, { x: 4, z: 8 }, { x: 9, z: 8 },
  { x: 9, z: 1 }, { x: 14, z: 1 }, { x: 14, z: 10 }, { x: 20, z: 10 },
  { x: 20, z: 5 }, { x: 23, z: 5 },
];
export function roadCells(route:readonly Cell[]) {
  return uniqueCells(route.slice(1).flatMap((to,i) => {
    const from = route[i];
    return lineCells(from.x,from.z,to.x,to.z);
  }));
}

const blockedCells: readonly Cell[] = [
  // Perimeter outcrops and ore deposits between bends.
  { x:0,z:0 }, { x:1,z:0 }, { x:0,z:11 }, { x:0,z:12 }, { x:0,z:13 },
  { x:1,z:12 }, { x:1,z:13 }, { x:2,z:13 }, { x:6,z:3 }, { x:7,z:3 },
  { x:6,z:11 }, { x:7,z:11 }, { x:7,z:12 }, { x:11,z:7 }, { x:12,z:7 },
  { x:11,z:8 }, { x:13,z:13 }, { x:14,z:13 }, { x:16,z:0 }, { x:17,z:0 },
  { x:17,z:1 }, { x:17,z:6 }, { x:18,z:6 }, { x:17,z:7 }, { x:22,z:0 },
  { x:23,z:0 }, { x:23,z:1 }, { x:22,z:12 }, { x:22,z:13 }, { x:23,z:11 },
  { x:23,z:12 }, { x:23,z:13 },
];

export const level1Config: GameConfig = detachedReadonly({
  stage:1,
  id: 'level-1-mining-outpost',
  grid: {
    origin: { x: 0, z: 0 },
    width: 24,
    depth: 14,
    pathCells:roadCells(route),
    blockedCells,
  },
  bendRadius:.8,
  flight:{start:{x:-.32,z:9.35},arc:-5.1},
  // Distances along the route. Tapers stay between rounded corners.
  bottlenecks:[
    {center:12.5,length:1.4,taper:1}, // between turns 2 and 3
    {center:31.5,length:3,taper:1.75},
  ],
  path: route.map(({ x, z }) => ({ x:x+.5, z:z+.5 })),
  towers: applyTowerUnlocks(allTowers, LEVEL1_INTRODUCTIONS),
  enemies: allEnemies.map(enemy => enemy.type === 'armored'
    ? { ...enemy, armor: 100, maxHp: 1000 }
    : { ...enemy, maxHp: ({
        flash:36, wasp: 105, swarm: 54, runner: 90, beast: 520, regenerator: 440, electricResistant: 340, splitter: 290,
      })[enemy.type] }),
  waves: [
    // Wave 1: Starter set (swarm + runner)
    buildWave([
      { enemyType: 'swarm', count: 4, startTick: 0, intervalTicks: 5 },
      { enemyType: 'swarm', count: 4, startTick: 55, intervalTicks: 5 },
      { enemyType: 'runner', count: 2, startTick: 96, intervalTicks: 10 },
    ]),
    // Wave 2: Light mixed
    buildWave([
      { enemyType: 'swarm', count: 5, startTick: 0, intervalTicks: 5 },
      { enemyType: 'swarm', count: 5, startTick: 68, intervalTicks: 5 },
      { enemyType: 'runner', count: 4, startTick: 112, intervalTicks: 8 },
    ]),
    // Wave 3: Introduces beast
    buildWave([
      { enemyType: 'swarm', count: 8, startTick: 0, intervalTicks: 8 },
      { enemyType: 'beast', count: 2, startTick: 76, intervalTicks: 54 },
    ]),
    // Wave 4: Unlocks pulse; fast + tough
    buildWave([
      { enemyType: 'runner', count: 6, startTick: 0, intervalTicks: 24 },
      { enemyType: 'swarm', count: 10, startTick: 90, intervalTicks: 16 },
      { enemyType: 'beast', count: 2, startTick: 210, intervalTicks: 70 },
    ]),
    // Wave 5: Early push
    buildWave([
      { enemyType: 'swarm', count: 14, startTick: 0, intervalTicks: 15 },
      { enemyType: 'runner', count: 6, startTick: 120, intervalTicks: 22 },
      { enemyType: 'beast', count: 3, startTick: 240, intervalTicks: 60 },
    ]),
    // Wave 6: Introduces armored & unlocks missile to counter heavy armor
    buildWave([
      { enemyType: 'swarm', count: 10, startTick: 0, intervalTicks: 18 },
      { enemyType: 'armored', count: 3, startTick: 120, intervalTicks: 70 },
    ]),
    // Wave 7: Armored + runner push
    buildWave([
      { enemyType: 'runner', count: 8, startTick: 0, intervalTicks: 20 },
      { enemyType: 'armored', count: 4, startTick: 100, intervalTicks: 60 },
      { enemyType: 'beast', count: 2, startTick: 260, intervalTicks: 65 },
    ]),
    // Wave 8: First flying patrol
    buildWave([
      { enemyType: 'swarm', count: 18, startTick: 0, intervalTicks: 12 },
      { enemyType: 'runner', count: 5, startTick: 140, intervalTicks: 18 },
      { enemyType: 'wasp', count: 3, startTick: 230, intervalTicks: 18 },
    ]),
    // Wave 9: Introduces regenerator
    buildWave([
      { enemyType: 'beast', count: 4, startTick: 0, intervalTicks: 55 },
      { enemyType: 'regenerator', count: 3, startTick: 140, intervalTicks: 65 },
    ]),
    // Wave 10: Unlocks flame; heavy armored + regenerator push
    buildWave([
      { enemyType: 'armored', boss: 'scorpion', count: 1, startTick: 290, intervalTicks: 1 },
      { enemyType: 'armored', count: 2, startTick: 100, intervalTicks: 55 },
      { enemyType: 'swarm', count: 14, startTick: 0, intervalTicks: 14 },
      { enemyType: 'regenerator', count: 4, startTick: 220, intervalTicks: 55 },
    ]),
    // Wave 11: Light/medium mixed
    buildWave([
      { enemyType: 'runner', count: 6, startTick: 0, intervalTicks: 18 },
      { enemyType: 'wasp', count: 4, startTick: 108, intervalTicks: 18 },
      { enemyType: 'swarm', count: 16, startTick: 80, intervalTicks: 12 },
      { enemyType: 'regenerator', count: 3, startTick: 200, intervalTicks: 60 },
    ]),
    // Wave 12: Introduces electricResistant
    buildWave([
      { enemyType: 'runner', count: 8, startTick: 0, intervalTicks: 18 },
      { enemyType: 'electricResistant', count: 6, startTick: 100, intervalTicks: 32 },
    ]),
    // Wave 13: Unlocks railgun; lined heavy units
    buildWave([
      { enemyType: 'armored', count: 5, startTick: 0, intervalTicks: 40 },
      { enemyType: 'electricResistant', count: 6, startTick: 140, intervalTicks: 28 },
      { enemyType: 'beast', count: 4, startTick: 260, intervalTicks: 45 },
    ]),
    // Wave 14: Fast breather
    buildWave([
      { enemyType: 'swarm', count: 22, startTick: 0, intervalTicks: 10 },
      { enemyType: 'runner', count: 6, startTick: 120, intervalTicks: 16 },
      { enemyType: 'wasp', count: 4, startTick: 216, intervalTicks: 16 },
      { enemyType: 'electricResistant', count: 4, startTick: 240, intervalTicks: 28 },
    ]),
    // Wave 15: Introduces splitter
    buildWave([
      { enemyType: 'swarm', count: 12, startTick: 0, intervalTicks: 14 },
      { enemyType: 'splitter', count: 4, startTick: 110, intervalTicks: 50 },
      { enemyType: 'armored', count: 4, startTick: 240, intervalTicks: 50 },
    ]),
    // Wave 16: Unlocks laser; high-HP targets + splitters
    buildWave([
      { enemyType: 'beast', count: 5, startTick: 0, intervalTicks: 45 },
      { enemyType: 'regenerator', count: 5, startTick: 120, intervalTicks: 45 },
      { enemyType: 'splitter', count: 4, startTick: 260, intervalTicks: 48 },
    ]),
    // Wave 17: Light/fast pressure
    buildWave([
      { enemyType: 'runner', count: 9, startTick: 0, intervalTicks: 14 },
      { enemyType: 'wasp', count: 5, startTick: 126, intervalTicks: 14 },
      { enemyType: 'swarm', count: 24, startTick: 100, intervalTicks: 10 },
      { enemyType: 'electricResistant', count: 6, startTick: 220, intervalTicks: 24 },
    ]),
    // Wave 18: Heavy sustain
    buildWave([
      { enemyType: 'armored', count: 6, startTick: 0, intervalTicks: 42 },
      { enemyType: 'regenerator', count: 6, startTick: 120, intervalTicks: 42 },
      { enemyType: 'splitter', count: 5, startTick: 260, intervalTicks: 42 },
    ]),
    // Wave 19: Mixed rush
    buildWave([
      { enemyType: 'runner', count: 8, startTick: 0, intervalTicks: 15 },
      { enemyType: 'wasp', count: 4, startTick: 120, intervalTicks: 15 },
      { enemyType: 'electricResistant', count: 8, startTick: 90, intervalTicks: 22 },
      { enemyType: 'splitter', count: 5, startTick: 200, intervalTicks: 40 },
      { enemyType: 'beast', count: 4, startTick: 320, intervalTicks: 45 },
    ]),
    // Wave 20: Major assault
    buildWave([
      { enemyType: 'wasp', boss: 'queen', count: 1, startTick: 270, intervalTicks: 1 },
      { enemyType: 'armored', count: 7, startTick: 0, intervalTicks: 38 },
      { enemyType: 'beast', count: 6, startTick: 100, intervalTicks: 40 },
      { enemyType: 'regenerator', count: 6, startTick: 220, intervalTicks: 40 },
      { enemyType: 'splitter', count: 6, startTick: 340, intervalTicks: 38 },
    ]),
    // Wave 21: Fast swarm breather
    buildWave([
      { enemyType: 'swarm', count: 30, startTick: 0, intervalTicks: 8 },
      { enemyType: 'runner', count: 9, startTick: 120, intervalTicks: 14 },
      { enemyType: 'wasp', count: 5, startTick: 246, intervalTicks: 14 },
      { enemyType: 'electricResistant', count: 6, startTick: 240, intervalTicks: 22 },
    ]),
    // Wave 22: Heavy armor + split
    buildWave([
      { enemyType: 'armored', count: 8, startTick: 0, intervalTicks: 34 },
      { enemyType: 'splitter', count: 7, startTick: 120, intervalTicks: 36 },
      { enemyType: 'regenerator', count: 6, startTick: 260, intervalTicks: 38 },
    ]),
    // Wave 23: Tanky + slow-resistant
    buildWave([
      { enemyType: 'beast', count: 8, startTick: 0, intervalTicks: 36 },
      { enemyType: 'electricResistant', count: 10, startTick: 100, intervalTicks: 20 },
      { enemyType: 'regenerator', count: 7, startTick: 240, intervalTicks: 36 },
    ]),
    // Wave 24: Fast + split
    buildWave([
      { enemyType: 'runner', count: 10, startTick: 0, intervalTicks: 12 },
      { enemyType: 'wasp', count: 6, startTick: 120, intervalTicks: 12 },
      { enemyType: 'swarm', count: 26, startTick: 90, intervalTicks: 9 },
      { enemyType: 'splitter', count: 8, startTick: 200, intervalTicks: 32 },
      { enemyType: 'electricResistant', count: 8, startTick: 320, intervalTicks: 20 },
    ]),
    // Wave 25: Heavy mini-boss wave
    buildWave([
      { enemyType: 'armored', count: 10, startTick: 0, intervalTicks: 30 },
      { enemyType: 'beast', count: 8, startTick: 120, intervalTicks: 32 },
      { enemyType: 'regenerator', count: 8, startTick: 240, intervalTicks: 32 },
      { enemyType: 'splitter', count: 7, startTick: 360, intervalTicks: 32 },
    ]),
    // Wave 26: Fast breather before finale stretch
    buildWave([
      { enemyType: 'swarm', count: 32, startTick: 0, intervalTicks: 8 },
      { enemyType: 'runner', count: 11, startTick: 100, intervalTicks: 12 },
      { enemyType: 'wasp', count: 7, startTick: 232, intervalTicks: 12 },
      { enemyType: 'electricResistant', count: 8, startTick: 220, intervalTicks: 18 },
    ]),
    // Wave 27: Heavy mixed
    buildWave([
      { enemyType: 'armored', count: 10, startTick: 0, intervalTicks: 28 },
      { enemyType: 'electricResistant', count: 10, startTick: 100, intervalTicks: 18 },
      { enemyType: 'splitter', count: 8, startTick: 220, intervalTicks: 30 },
      { enemyType: 'regenerator', count: 8, startTick: 340, intervalTicks: 30 },
    ]),
    // Wave 28: Dual-threat rush + armor
    buildWave([
      { enemyType: 'runner', count: 11, startTick: 0, intervalTicks: 12 },
      { enemyType: 'wasp', count: 7, startTick: 132, intervalTicks: 12 },
      { enemyType: 'beast', count: 9, startTick: 90, intervalTicks: 30 },
      { enemyType: 'armored', count: 10, startTick: 200, intervalTicks: 28 },
      { enemyType: 'splitter', count: 9, startTick: 320, intervalTicks: 28 },
    ]),
    // Wave 29: Penultimate endurance
    buildWave([
      { enemyType: 'regenerator', count: 10, startTick: 0, intervalTicks: 26 },
      { enemyType: 'electricResistant', count: 12, startTick: 90, intervalTicks: 18 },
      { enemyType: 'armored', count: 10, startTick: 200, intervalTicks: 26 },
      { enemyType: 'splitter', count: 9, startTick: 320, intervalTicks: 26 },
      { enemyType: 'beast', count: 8, startTick: 420, intervalTicks: 28 },
    ]),
    // Wave 30: Grand finale — all 9 enemy types
    buildWave([
      { enemyType: 'beast', boss: 'lord', count: 1, startTick: 345, intervalTicks: 1 },
      { enemyType: 'swarm', count: 36, startTick: 0, intervalTicks: 7 },
      { enemyType: 'runner', count: 12, startTick: 80, intervalTicks: 11 },
      { enemyType: 'wasp', count: 8, startTick: 212, intervalTicks: 11 },
      { enemyType: 'electricResistant', count: 12, startTick: 180, intervalTicks: 18 },
      { enemyType: 'beast', count: 10, startTick: 280, intervalTicks: 26 },
      { enemyType: 'regenerator', count: 10, startTick: 380, intervalTicks: 26 },
      { enemyType: 'armored', count: 12, startTick: 480, intervalTicks: 24 },
      { enemyType: 'splitter', count: 10, startTick: 600, intervalTicks: 24 },
    ]),
  ].map((wave,i)=>scaleWave(wave.spawns,i+1)),
  startingMoney: 300,
  baseDurability: 20,
});
