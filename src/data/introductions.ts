import type { GameConfig, TowerDefinition } from '../sim/config';
import { detachedReadonly } from '../sim/types';
import type { DeepReadonly, EnemyType, SimSnapshot, TowerType } from '../sim/types';

export interface TowerIntroduction {
  readonly towerType: TowerType;
  readonly name: string;
  readonly unlockWave: number;
  readonly role: string;
  readonly counterNote: string;
}

export interface EnemyIntroduction {
  readonly enemyType: EnemyType;
  readonly name: string;
  readonly introducedAtWave: number;
  readonly trait: string;
  readonly counterNote: string;
}

export interface IntroductionSchedule {
  readonly towers: readonly TowerIntroduction[];
  readonly enemies: readonly EnemyIntroduction[];
}

export interface WaveEnemyGroup {
  readonly enemyType: EnemyType;
  readonly count: number;
}

export interface WavePreview {
  readonly wave: number;
  readonly totalEnemies: number;
  readonly groups: readonly WaveEnemyGroup[];
}

export interface WaveIntroductions {
  readonly wave: number;
  readonly newTowers: readonly TowerIntroduction[];
  readonly newEnemies: readonly EnemyIntroduction[];
}

export interface TowerLockInfo {
  readonly unlocked: boolean;
  readonly unlockWave: number;
  readonly availableWave: number;
}

/**
 * Gradual introduction schedule for Level 1 (waves 1..24).
 * Draft content pending CP-16 full playthrough balancing.
 */
export const LEVEL1_INTRODUCTIONS: DeepReadonly<IntroductionSchedule> = detachedReadonly({
  towers: [
    {
      towerType: 'gatling',
      name: 'Súng máy Gatling',
      unlockWave: 1,
      role: 'Bắn nhanh cả trên không và mặt đất.',
      counterNote: 'Tự ưu tiên Bọ chớp. Hiệu quả với bầy sâu bọ và bọ chạy nhanh.',
    },
    {
      towerType: 'tank',
      towerTypeName: undefined,
      name: 'Xe tăng hạng nặng',
      unlockWave: 1,
      role: 'Pháo nổ lan diện rộng (2×2 ô), cần 3 giây triển khai.',
      counterNote: 'Dọn nhóm quái đi sát nhau.',
    },
    {
      towerType: 'pulse',
      name: 'Trụ băng',
      unlockWave: 4,
      role: 'Phun tuyết hình quạt 75°, làm chậm quái mặt đất.',
      counterNote: 'Khắc chế bọ chạy nhanh và giữ chân chiến thú.',
    },
    {
      towerType: 'missile',
      name: 'Bệ phóng tên lửa',
      unlockWave: 6,
      role: 'Ưu tiên quái bay, bắn được mục tiêu mặt đất, xuyên 90% giáp.',
      counterNote: 'Khắc chế bọ giáp nặng và mục tiêu di chuyển xa.',
    },
    {
      towerType: 'flame',
      name: 'Tháp phun lửa',
      unlockWave: 10,
      role: 'Phun lửa hình nón, gây cháy theo thời gian (DoT).',
      counterNote: 'Chặn hồi máu của bọ tái sinh và thiêu rụi bầy sâu bọ.',
    },
    {
      towerType: 'railgun',
      name: 'Tháp điện',
      unlockWave: 13,
      role: 'Phóng điện vào tối đa 10 mục tiêu mặt đất cùng lúc, xuyên 95% giáp.',
      counterNote: 'Đặt sát khúc cua để đánh nhiều quái trong tầm ngắn.',
    },
    {
      towerType: 'lance',
      name: 'Pháo xuyên tuyến',
      unlockWave: 19,
      role: 'Bắn xuyên tối đa 5 quái mặt đất thẳng hàng, xuyên 85% giáp.',
      counterNote: 'Đặt ở cuối đoạn thẳng để một phát xuyên cả hàng quái.',
    },
    {
      towerType: 'laser',
      name: 'Trụ laser',
      unlockWave: 16,
      role: 'Giữ tia tăng sát thương. Làm chậm quái bay, gây ×2 sát thương lên boss bay.',
      counterNote: 'Tiêu diệt nhanh quái máu trâu như chiến thú và bọ tái sinh.',
    },
  ].map(({ towerType, name, unlockWave, role, counterNote }) => ({
    towerType: towerType as TowerType,
    name,
    unlockWave,
    role,
    counterNote,
  })),
  enemies: [
    {
      enemyType: 'swarm',
      name: 'Bầy sâu bọ',
      introducedAtWave: 1,
      trait: 'Máu thấp, đi theo đàn đông.',
      counterNote: 'Dùng súng máy Gatling hoặc pháo nổ lan.',
    },
    {
      enemyType: 'runner',
      name: 'Bọ chạy nhanh',
      introducedAtWave: 1,
      trait: 'Tốc độ cao, dễ lọt phòng tuyến.',
      counterNote: 'Đặt tháp ở khúc cua hoặc dùng trụ băng làm chậm.',
    },
    {
      enemyType: 'flash',
      name: 'Bọ chớp',
      introducedAtWave: 5,
      trait: 'Cực nhanh, né sát thương lan, miễn làm chậm và đóng băng.',
      counterNote: 'Chỉ Gatling đánh trúng và tự ưu tiên Bọ chớp.',
    },
    {
      enemyType: 'beast',
      name: 'Chiến thú',
      introducedAtWave: 3,
      trait: 'Máu cao, giáp nhẹ, gây nhiều sát thương căn cứ.',
      counterNote: 'Tập trung hỏa lực đơn mục tiêu hoặc làm chậm.',
    },
    {
      enemyType: 'armored',
      name: 'Bọ giáp nặng',
      introducedAtWave: 6,
      trait: 'Giáp rất dày, giảm mạnh sát thương đạn thường.',
      counterNote: 'Dùng tên lửa hoặc tháp điện để xuyên giáp.',
    },
    {
      enemyType: 'wasp',
      name: 'Ong bay',
      introducedAtWave: 8,
      trait: 'Bay theo đường nét đứt, tránh xe tăng, lửa và tháp điện.',
      counterNote: 'Gatling, tên lửa và laser đều bắn được quái bay.',
    },
    {
      enemyType: 'regenerator',
      name: 'Bọ tái sinh',
      introducedAtWave: 9,
      trait: 'Tự hồi máu nếu không chịu sát thương liên tục.',
      counterNote: 'Dùng tháp phun lửa gây cháy hoặc laser áp lực liên tục.',
    },
    {
      enemyType: 'electricResistant',
      name: 'Bọ kháng băng',
      introducedAtWave: 12,
      trait: 'Kháng 75% hiệu ứng làm chậm từ trụ băng.',
      counterNote: 'Dùng sát thương trực tiếp cao như tháp điện hoặc tên lửa.',
    },
    {
      enemyType: 'splitter',
      name: 'Bọ phân bào',
      introducedAtWave: 15,
      trait: 'Khi chết tách thành 3 bầy sâu bọ con.',
      counterNote: 'Bố trí xe tăng hoặc tháp phun lửa phía sau để dọn con.',
    },
  ],
});

/**
 * Returns deep-cloned tower definitions with `unlockWave` applied from the schedule.
 * Never mutates the input `towers` array or its nested objects.
 */
export function applyTowerUnlocks(
  towers: readonly TowerDefinition[],
  schedule: DeepReadonly<IntroductionSchedule> | IntroductionSchedule,
): DeepReadonly<TowerDefinition[]> {
  const unlockMap = new Map<TowerType, number>(
    schedule.towers.map(entry => [entry.towerType, entry.unlockWave]),
  );
  const cloned = towers.map(tower => ({
    ...tower,
    unlockWave: unlockMap.get(tower.type) ?? tower.unlockWave,
  }));
  return detachedReadonly(cloned);
}

/**
 * Computes the effective wave number used for tower unlock checks,
 * matching `src/sim/grid.ts` (`queryBuild`).
 */
export function getAvailableWave(snapshot: SimSnapshot): number {
  return snapshot.phase === 'combat' ? snapshot.wave.current : snapshot.wave.completed + 1;
}

/**
 * Returns lock status and unlock wave for a given tower type against the current snapshot.
 */
export function getTowerLockInfo(
  config: GameConfig,
  snapshot: SimSnapshot,
  towerType: TowerType,
): TowerLockInfo {
  const availableWave = getAvailableWave(snapshot);
  const definition = config.towers.find(t => t.type === towerType);
  const unlockWave = definition?.unlockWave ?? 1;
  return {
    unlocked: !!definition && unlockWave <= availableWave,
    unlockWave,
    availableWave,
  };
}

/**
 * Pure wave preview derived from `config.waves[waveNumber - 1]`.
 * Groups enemy counts by type in order of first appearance in the wave.
 * Returns null if `waveNumber` is out of bounds.
 */
export function getWavePreview(config: GameConfig, waveNumber: number): DeepReadonly<WavePreview> | null {
  if (!Number.isInteger(waveNumber) || waveNumber < 1 || waveNumber > config.waves.length) {
    return null;
  }
  const wave = config.waves[waveNumber - 1];
  const counts = new Map<EnemyType, number>();
  for (const spawn of wave.spawns) {
    counts.set(spawn.enemyType, (counts.get(spawn.enemyType) ?? 0) + 1);
  }
  const groups: WaveEnemyGroup[] = [];
  for (const [enemyType, count] of counts) {
    groups.push({ enemyType, count });
  }
  return detachedReadonly({
    wave: waveNumber,
    totalEnemies: wave.spawns.length,
    groups,
  });
}

/**
 * Returns towers unlocked and enemy types newly introduced at `waveNumber`.
 */
export function getWaveIntroductions(
  schedule: DeepReadonly<IntroductionSchedule> | IntroductionSchedule,
  waveNumber: number,
): DeepReadonly<WaveIntroductions> {
  return detachedReadonly({
    wave: waveNumber,
    newTowers: schedule.towers.filter(t => t.unlockWave === waveNumber),
    newEnemies: schedule.enemies.filter(e => e.introducedAtWave === waveNumber),
  });
}
