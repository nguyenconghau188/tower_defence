import type { TankStats } from './config';
import { defaultCombat, type BattleRules } from './rules';
import type { TowerType, EnemySnapshot, Boss, Branch } from './types';

export const bosses = {
  eclipse:{name:'Vương hậu Nhật thực',hp:8800,armor:24,speed:.82,reward:350,leak:15,trait:'Gọi hai Bọ chớp mỗi 8 giây'},
  hunter:{name:'Thợ săn Nguyệt thực',hp:5600,armor:19.2,speed:.79,reward:300,leak:12,trait:'Tăng tốc hai lần khi mất máu'},
  breaker:{name:'Kẻ phá cửa',hp:6200,armor:21.6,speed:.76,reward:325,leak:12,trait:'Phá cửa khoang phải · giáp dày'},
  matriarch:{name:'Mẫu Hậu Phobos',hp:6700,armor:19.2,speed:.94,reward:310,leak:10,trait:'Gọi hai Bọ chạy nhanh mỗi 6 giây'},
  guardian:{name:'Hộ vệ Lam',hp:6400,armor:16.8,speed:1.04,reward:260,leak:8,trait:'Khiên giảm 45% sát thương cho đồng minh trong 3,5 ô'},
  scorpion:{name:'Bọ cạp khổng lồ',hp:1500,armor:6.0,speed:.86,reward:105,leak:4,trait:'Giáp dày · chậm'},
  queen:{name:'Ong chúa',hp:3100,armor:4.8,speed:1.16,reward:145,leak:5,trait:'Bay · gọi ong mỗi 5 giây'},
  lord:{name:'Chúa tể Sao Hỏa',hp:8200,armor:28.8,speed:.91,reward:250,leak:8,trait:'Ba giai đoạn · tăng tốc khi mất máu'}
} as const;
export function bossPhase(enemy:EnemySnapshot) {
  return (enemy.boss==='lord'||enemy.boss==='hunter') ? (enemy.hp<=enemy.maxHp/3 ? 3 : enemy.hp<=enemy.maxHp*2/3 ? 2 : 1) : 1;
}
export function bossArmor(boss:Boss,finalWave:boolean,rules?:BattleRules,armorScale=1) {
  const b=rules?.bosses[boss] ?? bosses[boss];
  // The queen also appears in finales. Apply the reduction only once.
  return armorScale*(finalWave || boss==='queen' ? Math.round(b.armor*(rules?.combat ?? defaultCombat).finalArmor)/100 : b.armor);
}
export function promote(enemy:EnemySnapshot,boss:Boss,tick:number,healthScale=1,finalWave=false,rules?:BattleRules,armorScale=1):EnemySnapshot {
  const b=rules?.bosses[boss] ?? bosses[boss];
  const hp=Math.max(1,Math.round(b.hp*healthScale));
  const armor=bossArmor(boss,finalWave,rules,armorScale);
  return {...enemy,boss,born:tick,hp,maxHp:hp,armor,slowResist:.5,bounty:b.reward,leakDamage:b.leak};
}
export const priorities = {first:'Đi đầu',strong:'Nhiều máu',weak:'Ít máu',air:'Trên không'} as const;
const reachBonus = .5;
const laserReach = .35;
const reachLabel = 'Tầm +'+reachBonus.toLocaleString('vi-VN')+' ô';
export const branches:Record<TowerType,[string,string]>={
  tank:['Xuyên 75% giáp','Nổ lan +1 ô'],
  missile:['Sát thương +30%','Nổ lan +0,8 ô'],
  gatling:['Sát thương +30%',reachLabel],
  pulse:['Lạnh sâu hơn',reachLabel],
  flame:['Cháy ×2','Góc phun rộng'],
  railgun:['Sát thương +30%','Tầm +1 ô'],
  lance:['Sát thương +30%',reachLabel],
  laser:['Tích lực nhanh ×2','Tầm +'+laserReach.toLocaleString('vi-VN')+' ô']
};
export function specialize(stats:TankStats,type:TowerType,branch?:Branch):TankStats {
  if (!branch) return stats;
  const a=branch==='power', w=stats.weapon;
  if(type==='tank' && a) return {...stats,armorPierce:Math.max(stats.armorPierce??0,.75)};
  if(!a && (type==='tank'||type==='missile')) return {...stats,blastRadius:stats.blastRadius+(type==='tank'?1:.8)};
  if(w?.kind==='pulse' && a) return {...stats,weapon:{...w,slow:{...w.slow,factor:Math.max(.1,w.slow.factor-.162)}}};
  if(w?.kind==='laser' && a) return {...stats,weapon:{...w,rampTicks:Math.ceil(w.rampTicks/2)}};
  if(w?.kind==='cone') return {...stats,weapon:a?{...w,burn:{...w.burn,damage:w.burn.damage*2}}:{...w,halfAngle:w.halfAngle+.42}};
  if(w?.kind==='electric' && !a) return {...stats,range:stats.range+1};
  return a?{...stats,damage:Math.round(stats.damage*130)/100}:{...stats,range:stats.range+(type==='laser'?laserReach:reachBonus)};
}
export const earlyReward=(ticks:number)=>Math.ceil(Math.max(0,300-ticks)/30)*2;
export const abilities={
  nuclear:{label:'Hạt nhân',radius:3,duration:0,recharge:2700},
  freeze:{label:'Đóng băng',duration:90,recharge:1050},
  surge:{label:'Cường hóa',duration:180,recharge:1350}
} as const;
