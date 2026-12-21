import {superweaponRange} from './roster';
import { levels } from './campaign';
import { stages, type Stage } from '../sim/stages';
import { bosses } from '../sim/tactics';
import { defaultCombat, defaultRewards, defaultStars, type BossStats } from '../sim/rules';
import { validateConfig, type GameConfig, type TankStats } from '../sim/config';
import type { Boss } from '../sim/types';

export type Balance = Record<string, number>;
export interface Field {
  path: string; label: string; value: number; unit: string;
  min: number; max: number; integer: boolean; inherit?: string;
}

// The editor and JSON reader share the same allowed numeric fields and bounds.
export const fields = new Map<string, Field>();
export const groups = new Map<string, Field[]>();
function group(prefix: string) {
  const list: Field[] = [];
  groups.set(prefix, list);
  return (key: string, label: string, value: number, unit = '', min = 0, max = 1e7, integer = false, inherit?: string) => {
    const path = prefix + '.' + key;
    const field = {path, label, value, unit, min, max, integer, inherit};
    fields.set(path, field);
    list.push(field);
  };
}

const r = group('rewards');
r('initialSlots','Suất ban đầu',defaultRewards.initialSlots,'',0,336,true);
r('maxSlots','Giới hạn suất',defaultRewards.maxSlots,'',0,336,true);
r('slotChance','Cơ hội cả trận',defaultRewards.slotChance,'%',0,100);
r('doubleChance','Tỉ lệ nhận mức lớn',defaultRewards.doubleChance,'%',0,100);
r('smallAward','Mức nhỏ',defaultRewards.smallAward,'',1,336,true);
r('largeAward','Mức lớn',defaultRewards.largeAward,'',1,336,true);
r('powerChance','Cơ hội rơi mảnh mỗi trận',defaultRewards.powerChance,'%',0,100);
r('powerPercent','Sát thương mỗi lần nhận',defaultRewards.powerPercent,'%',0.001,1000);
r('maxPowerDrops','Số lần tối đa mỗi trận',defaultRewards.maxPowerDrops,'',0,100000,true);
const stars = group('stars');
stars('damagePercent','Sát thương mỗi điểm',defaultStars.damagePercent,'%',0.001,1000);
stars('pointsPerStar','Điểm mỗi sao',defaultStars.pointsPerStar,'',0,10000,true);
stars('twoStarHealth','Độ bền tối thiểu cho 2 sao',defaultStars.twoStarHealth,'%',0,100);
stars('threeStarHealth','Độ bền tối thiểu cho 3 sao',defaultStars.threeStarHealth,'%',0,100);

export const enemyTypes = levels[2].enemies.map(e => e.type);
export const bossTypes = Object.keys(bosses) as Boss[];
export const towerTypes = levels[15].towers.map(t => t.type);
for (const e of [...levels[2].enemies, levels[4].enemies.find(e => e.type === 'splitter')!]) {
  const id = e.type === 'splitter' && e.splitOnDeath?.count === 4 ? 'mother' : e.type;
  const add = group('enemies.' + id);
  add('maxHp','Máu gốc',e.maxHp,'HP',1,1e8,true);
  add('armor','Giáp',e.armor ?? 0);
  add('speed','Tốc độ',e.speed,'ô/s',0.001,100);
  add('bounty','Tiền khi hạ',e.bounty,'',0,1e7,true);
  add('leakDamage','Độ bền mất khi lọt',e.leakDamage,'',1,1e6,true);
  if (e.type !== 'flash') add('slowResist','Kháng làm chậm',(e.slowResist ?? 0)*100,'%',0,100);
  if (e.regenRate !== undefined) {
    add('regenRate','Hồi máu',e.regenRate,'HP/s');
    add('regenDelayTicks','Chờ hồi máu',e.regenDelayTicks ?? 0,'tick',0,1e6,true);
  }
  if (e.splitOnDeath) {
    add('children','Số bọ con',e.splitOnDeath.count,'',1,100,true);
    add('childBounty','Tiền khi hạ bọ con',e.splitOnDeath.childBounty ?? 0,'',0,1e7,true);
    add('childLeak','Độ bền mất khi bọ con lọt',e.splitOnDeath.childLeakDamage ?? 1,'',0,1e6,true);
  }
}
for (const type of bossTypes) {
  const b = bosses[type], add = group('bosses.' + type);
  add('hp','Máu gốc',b.hp,'HP',1,1e8,true);
  add('armor','Giáp',b.armor);
  add('speed','Tốc độ',b.speed,'ô/s',0.001,100);
  add('reward','Tiền khi hạ',b.reward,'',0,1e7,true);
  add('leak','Độ bền mất khi lọt',b.leak,'',1,1e6,true);
}
const combat = group('bosses.modifiers');
combat('finalArmor','Giáp còn lại của boss cuối và Ong chúa',defaultCombat.finalArmor,'%',0,1000);
combat('finalSpeed','Tốc độ boss cuối',defaultCombat.finalSpeed,'%',0.01,1000);
combat('phaseSpeed','Tăng tốc mỗi pha',defaultCombat.phaseSpeed,'%',0,1000);
combat('phaseTwoArmor','Giáp pha 2',defaultCombat.phaseTwoArmor);
combat('phaseThreeArmor','Giáp pha 3',defaultCombat.phaseThreeArmor);

for (const t of levels[15].towers) {
  const prefix = 'towers.' + t.type;
  group(prefix)('unlockWave','Đợt mở trụ',t.unlockWave,'',1,24,true);
  for (const l of t.levels) {
    const section = prefix + '.levels.' + l.level;
    const add = group(section);
    const s = l.stats, w = s.weapon;
    if (l.level < 4) add('cost',l.level === 1 ? 'Giá xây' : 'Giá nâng cấp',l.cost,'',0,1e7,true);
    add('deployTicks','Thời gian triển khai',s.deployTicks,'tick',0,1e6,true);
    const stat = (key: string, label: string, value: number, unit = '', min = 0, max = 1e7, integer = false) =>
      add(key, label, value, unit, min, max, integer, l.level === 4 ? prefix + '.levels.3.' + key : undefined);
    stat('damage','Sát thương',s.damage,'',0.001);
    stat('range','Tầm bắn',s.range,'ô',0.001,100);
    stat('cooldownTicks','Hồi giữa hai phát',s.cooldownTicks,'tick',1,1e6,true);
    stat('armorPierce','Xuyên giáp',(s.armorPierce ?? 0)*100,'%',0,100);
    if (w?.kind === 'shell' || w?.kind === 'homing') {
      stat('shellSpeed','Tốc độ đạn',s.shellSpeed,'ô/s',0.001,1000);
      stat('blastRadius','Bán kính nổ',s.blastRadius,'ô',0,100);
    }
    if (w?.kind === 'cone') {
      stat('burnDamage','Sát thương cháy',w.burn.damage,'',0.001);
      stat('burnDuration','Thời gian cháy',w.burn.durationTicks,'tick',1,1e6,true);
      stat('burnInterval','Nhịp cháy',w.burn.intervalTicks,'tick',1,1e6,true);
    }
    if (w?.kind === 'pulse') {
      stat('slowPercent','Làm chậm',(1-w.slow.factor)*100,'%',0,100);
      stat('slowDuration','Thời gian làm chậm',w.slow.durationTicks,'tick',1,1e6,true);
    }
    if (w?.kind === 'line') {
      stat('pierceLimit','Số mục tiêu xuyên qua',w.pierceLimit ?? 1,'',1,10000,true);
      stat('width','Độ rộng tia',w.width,'ô',0,100);
    }
    if (w?.kind === 'laser') {
      stat('rampTicks','Thời gian tích lực',w.rampTicks,'tick',1,1e6,true);
      stat('maxMultiplier','Hệ số tối đa',w.maxMultiplier,'×',1,1000);
    }
  }
}

const growth = group('growth');
const axes = ['hp','speed','armor'] as const;
const axisLabels = {hp:'Máu', speed:'Tốc độ', armor:'Giáp'};
for (const key of axes) growth(key,axisLabels[key],key === 'hp' ? 20 : 0,'%',-90,200);
function multipliers(prefix: string) {
  const add = group(prefix);
  for (const key of axes) add(key,axisLabels[key],100,'%',key === 'armor' ? 0 : 0.01,10000);
  add('bossHp','Máu boss bổ sung',100,'%',0.01,10000);
}
for (const stage of stages) {
  const prefix = 'stages.' + stage;
  const base = levels[stage];
  const add = group(prefix);
  add('money','Tiền ban đầu',base.startingMoney,'',0,1e7,true);
  add('durability','Độ bền ban đầu',base.baseDurability,'',1,1e6,true);
  if (stage > 1) {
    const step = group(prefix + '.growth');
    for (const key of axes) step(key,axisLabels[key],key === 'hp' ? 20 : 0,'%',-90,200,false,'growth.' + key);
  }
  multipliers(prefix + '.scale');
  base.waves.forEach((_, i) => multipliers(prefix + '.waves.' + (i+1)));
}

export function valueOf(values: Balance, path: string): number {
  const field = fields.get(path)!;
  if(values[path]!==undefined) return values[path];
  if(!field.inherit) return field.value;
  const inherited=valueOf(values,field.inherit);
  return path.endsWith('.levels.4.range') ? superweaponRange(inherited) : inherited;
}

export function balanceIssue(values: Balance): {path: string; message: string} | undefined {
  for (const [path, value] of Object.entries(values)) {
    const f = fields.get(path);
    if (!f || !Number.isFinite(value) || value < f.min || value > f.max || (f.integer && !Number.isInteger(value)))
      return {path, message: 'Giá trị nằm ngoài phạm vi cho phép.'};
  }
  for (const [a, b, message] of [
    ['rewards.initialSlots','rewards.maxSlots','Suất ban đầu không được vượt giới hạn.'],
    ['rewards.smallAward','rewards.largeAward','Mức nhỏ không được lớn hơn mức lớn.'],
    ['stars.twoStarHealth','stars.threeStarHealth','Ngưỡng 2 sao không được vượt ngưỡng 3 sao.']
  ]) if (valueOf(values, a) > valueOf(values, b)) return {path: a, message};
  if (!levels[1].towers.some(t => valueOf(values, 'towers.' + t.type + '.unlockWave') === 1))
    return {path: 'towers.gatling.unlockWave', message: 'Cần ít nhất một loại trụ mở từ đợt 1.'};
}

function readGroup(values: Balance, path: string) {
  const result: Record<string, number> = {};
  for (const f of groups.get(path)!) result[f.path.slice(path.length + 1)] = valueOf(values, f.path);
  return result;
}

function tunedStats(base: TankStats, s: Record<string, number>) {
  let weapon = base.weapon;
  if (weapon?.kind === 'cone') weapon = {...weapon, burn: {
    damage: s.burnDamage, intervalTicks: s.burnInterval, durationTicks: s.burnDuration
  }};
  if (weapon?.kind === 'pulse') weapon = {...weapon, slow: {factor: 1-s.slowPercent/100, durationTicks:s.slowDuration}};
  if (weapon?.kind === 'line') weapon = {...weapon, width: s.width, pierceLimit:s.pierceLimit};
  if (weapon?.kind === 'laser') weapon = {...weapon, rampTicks:s.rampTicks, maxMultiplier:s.maxMultiplier};
  return {...base, weapon, damage:s.damage, range:s.range, cooldownTicks:s.cooldownTicks,
    deployTicks:s.deployTicks, armorPierce:s.armorPierce/100, shellSpeed:s.shellSpeed ?? base.shellSpeed,
    blastRadius:s.blastRadius ?? base.blastRadius};
}

export function growthFactor(values: Balance, stage: Stage, axis: typeof axes[number]) {
  let factor = 1;
  for (let i = 2; i <= stage; i++) {
    const step = valueOf(values, 'stages.' + i + '.growth.' + axis);
    factor *= (100 + step) / (axis === 'hp' ? 120 : 100);
  }
  return factor;
}

// Build each battle from the immutable campaign. Curves, spawns and map-specific
// rules remain intact. In particular, the original HP curve already includes +20% per stage.
export function configuredLevel(stage: Stage, values: Balance): GameConfig {
  const base = levels[stage];
  const changed = Object.keys(values);
  if (!changed.length) return base;
  const has = (prefix: string) => changed.some(key => key.startsWith(prefix + '.'));
  const read = (path: string) => readGroup(values, path);
  const section = 'stages.' + stage;
  const factors = read(section + '.scale');
  for (const axis of axes) factors[axis] *= growthFactor(values, stage, axis);
  const waves = base.waves.map((w, i) => {
    const scale = read(section + '.waves.' + (i+1));
    const hp = factors.hp * scale.hp / 10000;
    const speed = factors.speed * scale.speed / 10000;
    const armor = factors.armor * scale.armor / 10000;
    const boss = factors.bossHp * scale.bossHp / 10000;
    if (hp === 1 && speed === 1 && armor === 1 && boss === 1) return w;
    return {...w, healthScale:(w.healthScale ?? 1)*hp, speedScale:(w.speedScale ?? 1)*speed,
      ...(armor !== 1 ? {armorScale:armor} : {}),
      ...(w.bossHealthScale !== undefined || boss !== 1 ?
        {bossHealthScale:(w.bossHealthScale ?? w.healthScale ?? 1)*hp*boss} : {})};
  });
  const enemies = base.enemies.map(e => {
    const id = stage === 4 && e.type === 'splitter' ? 'mother' : e.type;
    if (!has('enemies.' + id)) return e;
    const v = read('enemies.' + id);
    return {...e, maxHp:v.maxHp, armor:v.armor, speed:v.speed, bounty:v.bounty, leakDamage:v.leakDamage,
      ...(v.slowResist === undefined ? {} : {slowResist:v.slowResist/100}),
      ...(e.regenRate === undefined ? {} : {regenRate:v.regenRate, regenDelayTicks:v.regenDelayTicks}),
      ...(e.splitOnDeath ? {splitOnDeath:{...e.splitOnDeath, count:v.children, childBounty:v.childBounty, childLeakDamage:v.childLeak}} : {})};
  });
  const towers = base.towers.map(t => {
    const prefix = 'towers.' + t.type;
    if (!has(prefix)) return t;
    let paid = 0, costChanged = false;
    const levels = t.levels.map(l => {
      const v = read(prefix + '.levels.' + l.level);
      const cost = v.cost ?? 0;
      paid += cost;
      costChanged ||= cost !== l.cost;
      const touched = has(prefix + '.levels.' + l.level) || (l.level === 4 && has(prefix + '.levels.3'));
      return {...l, cost, refund:costChanged ? Math.floor(paid * 70 / 100) : l.refund,
        stats:touched ? tunedStats(l.stats, v) : l.stats};
    });
    return {...t, levels, unlockWave:valueOf(values, prefix + '.unlockWave')};
  });
  const bossStats = {} as Record<Boss, BossStats>;
  for (const b of bossTypes) {
    const {hp, armor, speed, reward, leak} = read('bosses.' + b);
    bossStats[b] = {hp, armor, speed, reward, leak};
  }
  const economy = read(section);
  return {...base, towers, enemies, waves, startingMoney:economy.money, baseDurability:economy.durability,
    rules: { bosses:bossStats, rewards:{...defaultRewards,...read('rewards')},
      stars:{...defaultStars,...read('stars')}, combat:{...defaultCombat,...read('bosses.modifiers')} }};
}

export function validateBalance(values: Balance) {
  const issue = balanceIssue(values);
  if (issue) throw new Error(issue.message);
  for (const stage of stages) validateConfig(configuredLevel(stage, values));
}
