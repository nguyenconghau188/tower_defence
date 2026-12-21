import type { GameConfig } from './config';
import { detachedReadonly } from './types';
import type { BuildPreview, Cell, RejectReason, SimSnapshot, TowerType, VecXZ } from './types';

export function worldToCell(grid: GameConfig['grid'], point: VecXZ): Cell {
  return { x: Math.floor(point.x - grid.origin.x), z: Math.floor(point.z - grid.origin.z) };
}

export function cellToWorld(grid: GameConfig['grid'], cell: Cell): VecXZ {
  return { x: grid.origin.x + cell.x + 0.5, z: grid.origin.z + cell.z + 0.5 };
}

/** Single placement predicate for previews and command commits. */
export function queryBuild(config: GameConfig, snapshot: SimSnapshot, towerType: TowerType, cell: Cell): BuildPreview {
  const tower = config.towers.find(definition => definition.type === towerType);
  const level = tower?.levels.find(definition => definition.level === 1);
  const cost = level?.cost ?? 0;
  const cells: Cell[] = [];
  const result = (reason?: RejectReason): BuildPreview => detachedReadonly({ cells, cost,
    verdict: reason ? { accepted: false, reason } : { accepted: true } });
  if (snapshot.phase === 'won' || snapshot.phase === 'lost') return result('INVALID_PHASE');
  if (!tower || !level) return result('UNKNOWN_TYPE');
  const availableWave = snapshot.phase === 'combat' ? snapshot.wave.current : snapshot.wave.completed + 1;
  if (tower.unlockWave > availableWave) return result('LOCKED');
  if (!Number.isFinite(cell.x) || !Number.isFinite(cell.z) || !Number.isInteger(cell.x) || !Number.isInteger(cell.z)) {
    return result('OUT_OF_BOUNDS');
  }
  if (cell.x < 0 || cell.z < 0 || cell.x + tower.footprint.width > config.grid.width
    || cell.z + tower.footprint.depth > config.grid.depth) return result('OUT_OF_BOUNDS');
  for (let z = cell.z; z < cell.z + tower.footprint.depth; z++) {
    for (let x = cell.x; x < cell.x + tower.footprint.width; x++) cells.push({ x, z });
  }
  if (cells.some(c=>config.grid.cutouts?.some(p=>p.x===c.x && p.z===c.z))) return result('OUT_OF_BOUNDS');
  const blocked = [...config.grid.pathCells, ...config.grid.blockedCells];
  if (cells.some(candidate => blocked.some(other => other.x === candidate.x && other.z === candidate.z))) {
    return result('BLOCKED_CELL');
  }
  if (snapshot.towers.some(other => cell.x < other.cell.x + other.footprint.width
    && cell.x + tower.footprint.width > other.cell.x && cell.z < other.cell.z + other.footprint.depth
    && cell.z + tower.footprint.depth > other.cell.z)) return result('OCCUPIED');
  if (snapshot.money < cost) return result('INSUFFICIENT_FUNDS');
  return result();
}
