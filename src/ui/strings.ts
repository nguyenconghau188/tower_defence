import type { TankStats, TowerDefinition } from '../sim/config';
import type { EnemyType, Phase, RejectReason, TowerType } from '../sim/types';

export const PHASE_LABELS: Readonly<Record<Phase, string>> = Object.freeze({
  preparing: 'Chuẩn bị',
  combat: 'Chiến đấu',
  intermission: 'Giải lao',
  won: 'Chiến thắng',
  lost: 'Thất bại',
});

export const REJECT_REASON_MESSAGES: Readonly<Record<RejectReason, string>> = Object.freeze({
  INVALID_PHASE: 'Không thể thực hiện thao tác trong giai đoạn này.',
  OUT_OF_BOUNDS: 'Vị trí nằm ngoài bản đồ.',
  BLOCKED_CELL: 'Không thể xây trên đường đi của quái vật hoặc vật cản.',
  OCCUPIED: 'Vị trí này đã có công trình khác.',
  INSUFFICIENT_FUNDS: 'Không đủ tiền để xây tháp phòng thủ.',
  UNKNOWN_TYPE: 'Loại tháp không xác định.',
  LOCKED: 'Tháp phòng thủ chưa được mở khóa.',
  NOT_FOUND: 'Không tìm thấy công trình yêu cầu.',
  MAX_LEVEL: 'Công trình đã đạt cấp độ tối đa.',
  UNSUPPORTED_COMMAND: 'Lệnh chưa được hỗ trợ trong phiên bản hiện tại.',
  DUPLICATE_REQUEST: 'Yêu cầu bị trùng lặp.',
});

export const TOWER_NAMES: Readonly<Record<TowerType, string>> = Object.freeze({
  tank: 'Xe tăng hạng nặng',
  gatling: 'Súng máy Gatling',
  missile: 'Bệ phóng tên lửa',
  pulse: 'Trụ băng',
  railgun: 'Tháp điện',
  flame: 'Tháp phun lửa',
  lance: 'Pháo xuyên tuyến',
  laser: 'Trụ laser',
});

export const ENEMY_NAMES: Readonly<Record<EnemyType, string>> = Object.freeze({
  swarm: 'Bầy sâu bọ',
  runner: 'Bọ chạy nhanh',
  flash: 'Bọ chớp',
  burrower: 'Bọ đào hang',
  beast: 'Chiến thú',
  armored: 'Bọ giáp nặng',
  regenerator: 'Bọ tái sinh',
  electricResistant: 'Bọ kháng băng',
  wasp: 'Ong bay',
  splitter: 'Bọ phân bào',
});

export function getPhaseLabel(phase: Phase): string {
  return PHASE_LABELS[phase] ?? phase;
}

export function getRejectReasonMessage(reason: RejectReason): string {
  return REJECT_REASON_MESSAGES[reason] ?? `Lỗi không xác định: ${reason}`;
}

export function getTowerName(type: TowerType): string {
  return TOWER_NAMES[type] ?? type;
}

export function getEnemyName(type: EnemyType): string {
  return ENEMY_NAMES[type] ?? type;
}

export const TOWER_ROLES: Readonly<Record<TowerType, string>> = Object.freeze({
  gatling: 'Bắn nhanh cả trên không và mặt đất. Tự ưu tiên Bọ chớp.',
  tank: 'Pháo nổ lan diện rộng (2×2), triển khai 3s.',
  missile: 'Ưu tiên quái bay, bắn được mục tiêu mặt đất, xuyên 90% giáp.',
  pulse: 'Phun tuyết hình quạt 75°, làm chậm quái mặt đất.',
  railgun: 'Phóng điện vào tối đa 10 mục tiêu mặt đất cùng lúc, xuyên 95% giáp.',
  flame: 'Phun lửa hình nón, gây cháy theo thời gian.',
  lance: 'Bắn xuyên tối đa 5 quái mặt đất thẳng hàng, xuyên 85% giáp.',
  laser: 'Giữ tia tăng sát thương. Làm chậm quái bay, gây ×2 sát thương lên boss bay.',
});

export function getTowerRole(type: TowerType, stats?: TankStats): string {
  const text = TOWER_ROLES[type] ?? '';
  if (!stats) return text;
  if (type === 'tank') return text.replace('3s',Number((stats.deployTicks / 30).toFixed(2)) + 's');
  if (type === 'missile' || type === 'railgun' || type === 'lance')
    return text.replace(/\d+%/,Number(((stats.armorPierce ?? 0) * 100).toFixed(4)) + '%');
  return text;
}

export function formatTowerStatsSummary(def: TowerDefinition, stats: TankStats, cost: number): string {
  const parts: string[] = [
    `ST: ${+stats.damage.toFixed(2)}`,
    `Tầm: ${stats.range} ô`,
    `Hồi: ${(stats.cooldownTicks / 30).toFixed(2).replace(/\.00$/, '.0')}s`,
  ];
  if (stats.blastRadius > 0) parts.push(`Nổ lan: ${stats.blastRadius} ô`);
  if (stats.armorPierce && stats.armorPierce > 0) parts.push(`Xuyên giáp: ${Math.round(stats.armorPierce * 100)}%`);
  if (stats.minDamageRatio) parts.push(`ST tối thiểu sau giáp: ${Math.round(stats.minDamageRatio * 100)}%`);
  if (stats.deployTicks > 0) parts.push(`Triển khai: ${(stats.deployTicks / 30).toFixed(1)}s`);
  if (stats.weapon?.kind === 'pulse') {
    parts.push(`Làm chậm: ${(100 - stats.weapon.slow.factor * 100).toLocaleString('vi-VN',{maximumFractionDigits:1})}%`);
  } else if (stats.weapon?.kind === 'electric') {
    parts.push('Tối đa 10 mục tiêu');
  } else if (stats.weapon?.kind === 'line') {
    parts.push(`Xuyên: ${stats.weapon.pierceLimit ?? '∞'} địch`);
  } else if (stats.weapon?.kind === 'cone') {
    parts.push(`Cháy: ${+stats.weapon.burn.damage.toFixed(2)}/nhịp`);
  } else if (stats.weapon?.kind === 'laser') {
    parts.push(`Tăng tối đa: ×${stats.weapon.maxMultiplier}`);
  }
  parts.push(`Ô: ${def.footprint.width}×${def.footprint.depth}`);
  parts.push(`Giá: ${cost} tiền`);
  return parts.join(' · ');
}

export function formatWeaponTrait(stats: TankStats): string {
  const traits: string[] = [];
  if (stats.minDamageRatio) traits.push(`Giữ ít nhất ${Math.round(stats.minDamageRatio * 100)}% ST sau giáp`);
  if (stats.blastRadius > 0) traits.push(`Nổ lan ${stats.blastRadius} ô`);
  if (stats.armorPierce && stats.armorPierce > 0) traits.push(`Xuyên ${Math.round(stats.armorPierce * 100)}% giáp`);
  if (stats.weapon?.kind === 'pulse') {
    traits.push(`Quạt 75° · Làm chậm ${(100 - stats.weapon.slow.factor * 100).toLocaleString('vi-VN',{maximumFractionDigits:1})}% (${(stats.weapon.slow.durationTicks / 30).toFixed(1)}s)`);
  } else if (stats.weapon?.kind === 'electric') {
    traits.push('Tối đa 10 mục tiêu');
  } else if (stats.weapon?.kind === 'line') {
    traits.push(`Xuyên ${stats.weapon.pierceLimit ?? '∞'} mục tiêu · Rộng ${stats.weapon.width.toFixed(2).replace(/\.?0+$/, '')} ô`);
  } else if (stats.weapon?.kind === 'cone') {
    traits.push(`Cháy ${+stats.weapon.burn.damage.toFixed(2)}/nhịp (${(stats.weapon.burn.durationTicks / 30).toFixed(1)}s)`);
  } else if (stats.weapon?.kind === 'laser') {
    traits.push(`Tăng tối đa ×${stats.weapon.maxMultiplier} (${(stats.weapon.rampTicks / 30).toFixed(1)}s)`);
  } else if (stats.weapon?.kind === 'direct') {
    traits.push('Bắn nhanh đơn mục tiêu');
  } else if (stats.weapon?.kind === 'homing') {
    traits.push('Đạn tự tìm mục tiêu');
  }
  return traits.length > 0 ? traits.join(' · ') : 'Tiêu chuẩn';
}

export const UI_TEXTS = Object.freeze({
  gameTitle: 'Tháp Phòng Thủ',
  moneyLabel: 'Tiền',
  durabilityLabel: 'Độ bền',
  waveLabel: 'Đợt',
  phaseLabel: 'Giai đoạn',
  startWave: 'Bắt đầu đợt',
  waveInProgress: 'Đang chiến đấu...',
  allWavesCompleted: 'Đã hết các đợt',
  pauseResume: 'Tạm dừng / Tiếp tục',
  pause: 'Tạm dừng',
  resume: 'Tiếp tục',
  speed1x: '1×',
  speed2x: '2×',
  restart: 'Chơi lại',
  pausedNotice: 'Trận đấu đang tạm dừng. Hãy tiếp tục để thao tác.',
  buildModeActive: 'Đang chọn: Xe tăng (Nhấp ô đất để xây)',
  buildModeInactive: 'Chọn xây xe tăng (100 tiền)',
  cancelBuild: 'Hủy chọn',
  tankStatsSummary: 'Sát thương: 40 · Tầm: 5.0 ô · Nổ lan: 1.5 ô · Hồi: 1.0s · Triển khai: 1.0s',
  deployingStatus: 'Đang triển khai',
  readyStatus: 'Sẵn sàng chiến đấu',
  targetNone: 'Chưa có mục tiêu',
  targetFormat: (id: number) => `Mục tiêu #${id}`,
  inspectPrompt: 'Nhấp tháp đã xây trên bản đồ để xem chi tiết.',
  m1LimitationNote: 'M1 hỗ trợ xe tăng cấp 1. Nâng cấp và bán tháp sẽ ra mắt ở M2.',
  buildSuccess: 'Đã xây xe tăng thành công.',
  buildTowerSuccess: (name: string) => `Đã xây ${name} thành công.`,
  upgradeSuccess: (name: string, level: number, cost: number) => `Đã nâng cấp ${name} lên ${level===4?'Siêu vũ khí':'cấp '+level} (-${cost} tiền).`,
  sellSuccess: (name: string, refund: number) => `Đã bán ${name} (+${refund} tiền).`,
  maxLevelReached: 'Đã đạt cấp tối đa',
  upgradeLabel: (nextLevel: number, cost: number) => `Lên ${nextLevel===4?'Siêu vũ khí':'cấp '+nextLevel} (${cost} tiền)`,
  sellLabel: (refund: number) => `Bán (+${refund} tiền)`,
  lockedWaveLabel: (wave: number) => `Mở khóa ở đợt ${wave}`,
  startWaveSuccess: 'Đợt chiến đấu đã bắt đầu.',
  previewValid: 'Vị trí hợp lệ: Nhấp chuột trái để xây xe tăng (100 tiền).',
  previewValidTower: (name: string, cost: number) => `Vị trí hợp lệ: Nhấp chuột trái để xây ${name} (${cost} tiền).`,
  creatureAssetLoading: 'Đang tải mô hình bầy sâu bọ — đang hiển thị mẫu bọ dự phòng tạm thời (không phải đồ họa chính thức).',
  creatureAssetError: 'Không tải được mô hình bầy sâu bọ — đang dùng mẫu bọ dự phòng tạm thời (không phải đồ họa chính thức).',
  winTitle: 'CHIẾN THẮNG!',
  winMessage: 'Bạn đã phòng thủ thành công toàn bộ các đợt tấn công của quái vật!',
  lossTitle: 'CĂN CỨ BỊ PHÁ HỦY!',
  lossMessage: 'Quái vật đã vượt qua phòng tuyến và tiêu diệt căn cứ của bạn.',
  instructionsTitle: 'Hướng dẫn chỉ huy',
  instructions: Object.freeze([
    'Chọn loại tháp ở bảng xây dựng rồi nhấp chuột trái vào ô đất trống trên bản đồ.',
    'Nhấn "Bắt đầu đợt" để quái vật bắt đầu tiến vào đường đi.',
    'Nhấp vào tháp đã xây để xem chỉ số, nâng cấp (tối đa Siêu vũ khí) hoặc bán hoàn tiền.',
    'Cuộn để zoom theo con trỏ. Khi phóng to, giữ chuột trái và kéo bản đồ.',
    'Sử dụng Tạm dừng hoặc 1× / 2× để kiểm soát nhịp độ trận đấu.',
  ]),
});
