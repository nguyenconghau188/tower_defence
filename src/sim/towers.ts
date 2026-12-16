import type { TowerSnapshot } from './types';
import type { EnemySnapshot, VecXZ } from './types';

/** Private simulation timing, deliberately absent from renderer DTOs. */
export interface TowerTiming { readonly builtTick: number; nextFireTick: number }

export function advanceTower(tower: TowerSnapshot, timing: TowerTiming, deployTicks: number, tick: number): TowerSnapshot {
  // Deployment is monotonic even when the next level changes its duration.
  const progress = deployTicks === 0 ? 1 : Math.max(tower.deployProgress, Math.min(1, (tick - timing.builtTick) / deployTicks));
  return { ...tower, state: progress === 1 ? 'ready' : 'deploying', deployProgress: progress,
    cooldownTicks: Math.max(0, timing.nextFireTick - tick), targetId: null, aimPoint: null };
}

export interface LaserLock { readonly targetId: number | null; readonly ticks: number; readonly lastTick?: number }
/** Call every combat tick, including ticks with no target. First locked tick has base damage. */
export function advanceLaser(lock: LaserLock, target: EnemySnapshot | null, origin: VecXZ,
  range: number, tick: number, rampTicks: number, maxMultiplier: number): Readonly<{
    lock: LaserLock; multiplier: number;
  }> {
  if (!target || target.hp <= 0 || Math.hypot(target.position.x - origin.x, target.position.z - origin.z) > range) {
    return { lock: { targetId: null, ticks: 0, lastTick: tick }, multiplier: 0 };
  }
  const ticks = lock.targetId === target.id && lock.lastTick === tick - 1 ? lock.ticks + 1 : 1;
  return { lock: { targetId: target.id, ticks, lastTick: tick },
    multiplier: 1 + (maxMultiplier - 1) * Math.min(1, (ticks - 1) / rampTicks) };
}
