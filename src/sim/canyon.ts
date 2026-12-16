import type { EnemySnapshot, SimSnapshot } from './types';
import type { PathGeometry } from './path';

export const stormDuration=300;
export const shieldRadius=3.5;
export const shieldReduction=.45;
export const tunnel=[5,15] as const;

export function effectiveRange(range:number,s:Pick<SimSnapshot,'stormTicks'>){
  return s.stormTicks ? Math.round(range*80)/100 : range;
}

// Underground movement cuts across the hairpin. Progress is still measured along the road.
export function dig(e:EnemySnapshot,route:PathGeometry):EnemySnapshot {
  if(e.enemyType!=='burrower') return e;
  const [start,end]=tunnel;
  if(e.pathDistance<start || e.pathDistance>=end) return e.buried?{...e,buried:false}:e;
  const a=route.sample(start,e.lane).position,b=route.sample(end,e.lane).position;
  const t=(e.pathDistance-start)/(end-start);
  return {...e,buried:true,position:{x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}};
}

export function shieldAllies(enemies:EnemySnapshot[]){
  const guardian=enemies.find(e=>e.boss==='guardian' && e.hp>0);
  if(!guardian && !enemies.some(e=>e.shielded)) return enemies;
  return enemies.map(e=>{
    const shielded=!!guardian && !e.boss && !e.buried &&
      Math.hypot(e.position.x-guardian.position.x,e.position.z-guardian.position.z)<=shieldRadius;
    return shielded===!!e.shielded ? e : {...e,shielded};
  });
}
