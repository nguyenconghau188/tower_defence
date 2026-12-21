import type { GameConfig } from '../sim/config';
import type { TowerType } from '../sim/types';
import { allTowers } from '../data/towers';
import { addDamagePercent } from '../sim/rewards';
import { defaultStars } from '../sim/rules';

import {stages,type Stage} from '../sim/stages';
export const surplusCost = 2000;
const key = 'tower-defence.upgrades.v1';

export function victoryStars(hp:number, max:number, rules = defaultStars) {
  return hp * 100 >= max * rules.threeStarHealth ? 3 : hp * 100 >= max * rules.twoStarHealth ? 2 : 1;
}

export function createProgress(storage:()=>Pick<Storage,'getItem'|'setItem'> = ()=>localStorage) {
  let surplus = 0, points = 0, saved = true, localBonusClaimed = false;
  const best = Object.fromEntries(stages.map(stage=>[stage,0]));
  const ranks:Partial<Record<TowerType,number>> = {};
  const drops: Partial<Record<TowerType, number>> = {};
  const purchases: Partial<Record<TowerType, number>> = {};
  const starPower: Partial<Record<TowerType, number>> = {};
  const percent = (n: unknown, fallback = 0) => typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : fallback;
  const rank = (type:TowerType)=>ranks[type] ?? 0;
  const damagePercent = (type: TowerType) => (starPower[type] ?? 0) + (drops[type] ?? 0) + (purchases[type] ?? 0);
  const count = (n:unknown)=>typeof n==='number' && Number.isSafeInteger(n) && n>=0 ? n : 0;
  try {
    const data = JSON.parse(storage().getItem(key) ?? '{}');
    points = count(data?.points);
    localBonusClaimed = data?.localBonusClaimed === true;
    for(const stage of stages) best[stage] = Math.min(3,count(data?.best?.[stage]));
    for(const {type} of allTowers) {
      purchases[type] = count(data?.purchases?.[type]);
      ranks[type] = count(data?.ranks?.[type]);
      // Older saves recorded one percent per drop and five percent per rank.
      drops[type] = percent(data?.drops?.[type]);
      starPower[type] = percent(data?.starPower?.[type], rank(type) * 5);
    }
  } catch { saved=false; }
  function save(){
    try {
      storage().setItem(key,JSON.stringify({points,purchases,best,ranks,drops,starPower,localBonusClaimed}));
      saved=true;
    } catch { saved=false; }
  }
  return {
    claimLocalBonus(){
      if(localBonusClaimed || !saved) return;
      points+=10;
      localBonusClaimed=true;
      save();
    },
    get surplus(){return surplus;},
    get points(){return points;},
    get saved(){return saved;},
    best:(stage:Stage)=>best[stage],
    rank,
    damagePercent,
    gainPower(type: TowerType, amount = 1) {
      drops[type] = (drops[type] ?? 0) + amount;
      save();
    },
    win(stage:Stage,hp:number,max:number,rules = defaultStars, remaining = 0){
      const stars=victoryStars(hp,max,rules);
      // Only the first victory screen owns the unspent match credits.
      surplus=best[stage]===0?count(remaining):0;
      points+=Math.max(0,stars-best[stage])*rules.pointsPerStar;
      best[stage]=Math.max(best[stage],stars);
      save();
      return stars;
    },
    endVictory(){surplus=0;},
    spendSurplus(type:TowerType){
      if(surplus<surplusCost) return false;
      surplus-=surplusCost;
      purchases[type]=(purchases[type]??0)+1;
      save();
      return true;
    },
    upgrade(type:TowerType, amount = defaultStars.damagePercent){
      if(!points) return false;
      ranks[type]=rank(type)+1;
      starPower[type] = (starPower[type] ?? 0) + amount;
      points--;
      save();
      return true;
    },
    apply(base:GameConfig):GameConfig {
      return {...base,towers:base.towers.map(tower=>{
        const bonus = damagePercent(tower.type);
        if(!bonus) return tower;
        return {...tower,levels:tower.levels.map(level=>({
          ...level, stats:addDamagePercent(level.stats, bonus)
        }))};
      })};
    }
  };
}
export type Progress = ReturnType<typeof createProgress>;
