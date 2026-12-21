import type { EnemyType, Priority, TowerType } from './types';

interface Matchup {
  strong: readonly EnemyType[];
  weak: readonly EnemyType[];
  air: boolean;
}

export const matchups:Record<TowerType,Matchup>={
  gatling:{strong:['flash','runner','swarm'],weak:['armored','beast'],air:true},
  tank:{strong:['beast','splitter','armored'],weak:['runner'],air:false},
  pulse:{strong:['runner','splitter'],weak:['electricResistant','armored'],air:false},
  missile:{strong:['wasp','armored'],weak:['swarm','runner'],air:true},
  flame:{strong:['swarm','regenerator'],weak:['armored','beast'],air:false},
  railgun:{strong:['armored','electricResistant'],weak:['swarm','runner'],air:false},
  lance:{strong:['armored','beast'],weak:['runner','splitter'],air:false},
  laser:{strong:['beast','regenerator'],weak:['swarm','splitter'],air:true},
};
export function defaultPriority(type?:TowerType):Priority {
  return type==='laser'||type==='missile' ? 'air' : 'first';
}
export const bonusPercent=35, penaltyPercent=25;
export function matchupFactor(type:TowerType|undefined,enemy:EnemyType){
  if(enemy==='flash' && type!=='gatling') return 0;
  if(!type) return 1;
  const rule=matchups[type];
  if(enemy==='wasp' && !rule.air) return 0;
  if(rule.strong.includes(enemy)) return 1+bonusPercent/100;
  if(rule.weak.includes(enemy)) return 1-penaltyPercent/100;
  return 1;
}
