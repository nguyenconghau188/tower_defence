import type {TowerType} from '../sim/types';
import type {Stage} from '../sim/stages';
import {applyTowerUnlocks,LEVEL1_INTRODUCTIONS} from './introductions';
import {allTowers} from './towers';

export const unlockStage:Record<TowerType,Stage>={
  gatling:1,tank:1,missile:1,pulse:1,flame:6,railgun:8,laser:10,lance:12
};

// Applied once when level 4 completes, before branch bonuses and weather.
export function superweaponRange(range:number){
  return Number((range*1.2).toFixed(8));
}

// Keep build shortcuts stable as more towers become available.
export function towersForStage(stage:Stage){
  const roster=allTowers.filter(t=>unlockStage[t.type]<=stage)
    .sort((a,b)=>unlockStage[a.type]-unlockStage[b.type])
    .map(tower=>{
      const third=tower.levels[2].stats;
      const final={level:4 as const,cost:0,refund:tower.levels[2].refund,
        stats:{...third,range:superweaponRange(third.range)}};
      return {...tower,levels:[...tower.levels,final].map(l=>({
        ...l,stats:{...l.stats,deployTicks:(l.level*5-2)*30}
      }))};
    });
  return applyTowerUnlocks(roster,LEVEL1_INTRODUCTIONS);
}
