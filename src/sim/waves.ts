import type { SpawnDefinition } from './config';

/** Cursor preserves declaration order, including simultaneous spawns. */
export function dueSpawns(spawns: readonly SpawnDefinition[], cursor: number, elapsedTicks: number): Readonly<{
  entries: readonly SpawnDefinition[]; cursor: number;
}> {
  let next = cursor;
  while (next < spawns.length && spawns[next].atTick <= elapsedTicks) next++;
  return { entries: spawns.slice(cursor, next), cursor: next };
}

export function isWaveComplete(pendingSpawns: number, enemyCount: number, projectileCount: number): boolean {
  return pendingSpawns === 0 && enemyCount === 0 && projectileCount === 0;
}
