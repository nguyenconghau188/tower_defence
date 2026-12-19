import { defaultPriority, matchups } from './matchups';
import type { EnemySnapshot, TowerType, Priority, VecXZ } from './types';

// Most pairs are far apart. Preserve Math.hypot at the inclusive boundary.
function inRange(a: VecXZ, b: VecXZ, range: number) {
  const x = a.x-b.x, z = a.z-b.z;
  if (Math.abs(x)>range || Math.abs(z)>range) return false;
  return Math.hypot(x,z)<=range;
}

/** Inclusive XZ range; greatest progress first, then lowest numeric entity ID. */
export function selectTarget(enemies: readonly EnemySnapshot[], position: VecXZ, range: number, tower?: TowerType, priority:Priority=defaultPriority(tower), excluded?:ReadonlySet<number>): EnemySnapshot | null {
  const progress=(e:EnemySnapshot)=>e.pathDistance/(e.routeLength??1);
  let best: EnemySnapshot | null = null;
  for (const enemy of enemies) {
    if (excluded?.has(enemy.id) || enemy.buried || enemy.hp <= 0 || !inRange(enemy.position,position,range)) continue;
    if(enemy.enemyType==='flash' && tower!=='gatling') continue;
    if(tower==='gatling' && best && (enemy.enemyType==='flash') !== (best.enemyType==='flash')){
      if(enemy.enemyType==='flash') best=enemy;
      continue;
    }
    const air = enemy.enemyType === 'wasp';
    if (air && tower && !matchups[tower].air) continue;
    if (priority === 'air' && best && air !== (best.enemyType === 'wasp')) {
      if (air) best = enemy;
      continue;
    }
    // Stay on the queen when her escorts fly ahead.
    if (priority === 'air' && tower === 'laser' && air && best && !!enemy.boss !== !!best.boss) {
      if (enemy.boss) best = enemy;
      continue;
    }
    if(best && (priority==='strong'||priority==='weak') && enemy.hp!==best.hp){
      if(priority==='strong'?enemy.hp>best.hp:enemy.hp<best.hp) best=enemy;
      continue;
    }
    if (!best || progress(enemy) > progress(best) ||
        (progress(enemy) === progress(best) && enemy.id < best.id)) best = enemy;
  }
  return best;
}

function liveUnique(enemies: readonly EnemySnapshot[]): EnemySnapshot[] {
  const seen = new Set<number>();
  return [...enemies].sort((a, b) => a.id - b.id).filter(e => {
    if (e.buried || e.enemyType === 'wasp' || e.enemyType==='flash' || e.hp <= 0 || seen.has(e.id)) return false;
    seen.add(e.id); return true;
  });
}

/** width is full beam width; point enemies project onto the finite heading segment. */
export function lineTargets(enemies: readonly EnemySnapshot[], origin: VecXZ, heading: VecXZ,
  range: number, width = 0, pierceLimit = Infinity): EnemySnapshot[] {
  const length = Math.hypot(heading.x, heading.z);
  if (length === 0) return [];
  const x = heading.x / length, z = heading.z / length;
  return liveUnique(enemies).map(enemy => {
    const dx = enemy.position.x - origin.x, dz = enemy.position.z - origin.z;
    return { enemy, distance: dx * x + dz * z, offset: Math.abs(dx * z - dz * x) };
  }).filter(hit => hit.distance >= 0 && hit.distance <= range && hit.offset <= width / 2)
    .sort((a, b) => a.distance - b.distance || a.enemy.id - b.enemy.id)
    .slice(0, pierceLimit).map(hit => hit.enemy);
}

/** Inclusive XZ radius/angle, radians; origin itself is inside any nonzero heading cone. */
export function coneTargets(enemies: readonly EnemySnapshot[], origin: VecXZ, heading: VecXZ,
  range: number, halfAngle: number): EnemySnapshot[] {
  const length = Math.hypot(heading.x, heading.z);
  if (length === 0) return [];
  return liveUnique(enemies).filter(enemy => {
    const dx = enemy.position.x - origin.x, dz = enemy.position.z - origin.z;
    const distance = Math.hypot(dx, dz);
    return distance <= range && (distance === 0 ||
      (dx * heading.x + dz * heading.z) / (distance * length) >= Math.cos(halfAngle));
  });
}

export function electricTargets(first:EnemySnapshot, enemies:readonly EnemySnapshot[], origin:VecXZ, range:number, priority?:Priority){
  // Only ground units are eligible, so air priority reduces to path progress.
  // Rank the nearby group once instead of scanning the whole wave up to ten times.
  const nearby = enemies.filter(e=>e.id!==first.id && !e.buried && e.hp>0 &&
    e.enemyType!=='wasp' && e.enemyType!=='flash' && inRange(e.position,origin,range));
  nearby.sort((a,b)=>{
    if(priority==='strong' && a.hp!==b.hp) return b.hp-a.hp;
    if(priority==='weak' && a.hp!==b.hp) return a.hp-b.hp;
    return b.pathDistance/(b.routeLength??1)-a.pathDistance/(a.routeLength??1) || a.id-b.id;
  });
  const targets=[first];
  for(const enemy of nearby){
    if(!targets.some(t=>t.id===enemy.id)) targets.push(enemy);
    if(targets.length===10) break;
  }
  return targets;
}
