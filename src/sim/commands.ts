import type { GameConfig } from './config';
import type { EntityId, Level, RejectReason, SimSnapshot } from './types';

type Verdict = Readonly<{ accepted: true } | { accepted: false; reason: RejectReason }>;
export interface UpgradePreview {
  readonly cost: number;
  readonly nextLevel: Level | null;
  readonly verdict: Verdict;
}
export interface SellPreview { readonly refund: number; readonly verdict: Verdict }

/** Pure readouts share validation with commit; a later FIFO command can change the verdict. */
export function queryUpgrade(config: GameConfig, snapshot: SimSnapshot, towerId: EntityId): UpgradePreview {
  const tower = snapshot.towers.find(t => t.id === towerId);
  const next = tower && config.towers.find(t => t.type === tower.towerType)?.levels.find(l => l.level === tower.level + 1);
  const reason = snapshot.phase === 'won' || snapshot.phase === 'lost' ? 'INVALID_PHASE'
    : !tower ? 'NOT_FOUND' : !next ? 'MAX_LEVEL'
      : snapshot.money < next.cost ? 'INSUFFICIENT_FUNDS' : null;
  return { cost: next?.cost ?? 0, nextLevel: next?.level ?? null,
    verdict: reason ? { accepted: false, reason } : { accepted: true } };
}

export function querySell(config: GameConfig, snapshot: SimSnapshot, towerId: EntityId): SellPreview {
  const tower = snapshot.towers.find(t => t.id === towerId);
  const level = tower && config.towers.find(t => t.type === tower.towerType)?.levels.find(l => l.level === tower.level);
  const reason = snapshot.phase === 'won' || snapshot.phase === 'lost' ? 'INVALID_PHASE' : !level ? 'NOT_FOUND' : null;
  const fullRefund=config.stage===5 && snapshot.phase!=='combat' && tower
    ? config.towers.find(t=>t.type===tower.towerType)?.levels.slice(0,tower.level).reduce((sum,l)=>sum+l.cost,0)
    : undefined;
  return { refund: fullRefund ?? level?.refund ?? 0, verdict: reason ? { accepted: false, reason } : { accepted: true } };
}
