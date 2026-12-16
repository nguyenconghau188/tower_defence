import type { GameConfig } from '../sim/config';
import type { TowerType } from '../sim/types';
import { allTowers } from '../data/towers';

type Stage = NonNullable<GameConfig['stage']>;
const key = 'tower-defence.upgrades.v1';

export function victoryStars(hp:number, max:number) {
  return hp >= max ? 3 : hp * 2 >= max ? 2 : 1;
}

export function createProgress(storage:()=>Pick<Storage,'getItem'|'setItem'> = ()=>localStorage) {
  let points = 0, saved = true, localBonusClaimed = false;
  const best = {1:0,2:0,3:0,4:0,5:0};
  const ranks:Partial<Record<TowerType,number>> = {};
  const rank = (type:TowerType)=>ranks[type] ?? 0;
  const count = (n:unknown)=>typeof n==='number' && Number.isSafeInteger(n) && n>=0 ? n : 0;
  try {
    const data = JSON.parse(storage().getItem(key) ?? '{}');
    points = count(data?.points);
    localBonusClaimed = data?.localBonusClaimed === true;
    for(const stage of [1,2,3,4,5] as const) best[stage] = Math.min(3,count(data?.best?.[stage]));
    for(const {type} of allTowers) ranks[type] = count(data?.ranks?.[type]);
  } catch { saved=false; }
  function save(){
    try {
      storage().setItem(key,JSON.stringify({points,best,ranks,localBonusClaimed}));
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
    get points(){return points;},
    get saved(){return saved;},
    best:(stage:Stage)=>best[stage],
    rank,
    win(stage:Stage,hp:number,max:number){
      const stars=victoryStars(hp,max);
      points+=stars;
      best[stage]=Math.max(best[stage],stars);
      save();
      return stars;
    },
    upgrade(type:TowerType){
      if(!points) return false;
      ranks[type]=rank(type)+1;
      points--;
      save();
      return true;
    },
    apply(base:GameConfig):GameConfig {
      return {...base,towers:base.towers.map(tower=>{
        const factor=1+rank(tower.type)/10;
        if(factor===1) return tower;
        return {...tower,levels:tower.levels.map(level=>{
          const {stats}=level, {weapon}=stats;
          return {...level,stats:{...stats,damage:stats.damage*factor,
            ...(weapon?.kind==='cone' ? {weapon:{...weapon,burn:{...weapon.burn,damage:weapon.burn.damage*factor}}} : {})}};
        })};
      })};
    }
  };
}
export type Progress = ReturnType<typeof createProgress>;
