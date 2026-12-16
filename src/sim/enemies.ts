import type { EnemyDefinition } from './config';
import { SIM_DT } from './clock';
import type { PathGeometry } from './path';
import type { EnemySnapshot, EntityId } from './types';

export function spawnEnemy(definition: EnemyDefinition, id: EntityId, path: PathGeometry,lane=0): EnemySnapshot {
  return { id, routeLength:path.length, enemyType: definition.type, ...path.sample(0,lane), ...(lane?{lane}:{}), pathDistance: 0,
    ...(definition.armor === undefined ? {} : { armor: definition.armor }),
    ...(definition.slowResist === undefined ? {} : { slowResist: definition.slowResist }),
    hp: definition.maxHp, maxHp: definition.maxHp, generation: 0 };
}

/** Only original enemies split. Children inherit geometry, not damage/status or rewards. */
export function splitEnemy(parent: EnemySnapshot, definition: EnemyDefinition,
  childDefinition: EnemyDefinition, nextId: () => EntityId, path: PathGeometry): EnemySnapshot[] {
  const split = definition.splitOnDeath;
  if (parent.hp > 0 || (parent.generation ?? 0) !== 0 || !split) return [];
  return Array.from({ length: split.count }, (_,i) => {
    const lane=parent.lane??0;
    const distance=lane?Math.max(0,parent.pathDistance-i*.65):parent.pathDistance;
    return {
    ...spawnEnemy(childDefinition, nextId(), path,lane), generation: 1 as const,...(parent.secondary?{secondary:true}:{}),
    pathDistance:distance, ...(lane?path.sample(distance,lane):{position:{...parent.position},direction:{...parent.direction}}),
    bounty: split.childBounty ?? 0, leakDamage: split.childLeakDamage ?? childDefinition.leakDamage,
    };
  });
}

export function moveEnemy(enemy: EnemySnapshot, speed: number, path: PathGeometry, limit=path.length): Readonly<{
  enemy: EnemySnapshot; escaped: boolean;
}> {
  const pathDistance = Math.min(path.length, Math.max(enemy.pathDistance,limit), enemy.pathDistance + speed * SIM_DT);
  const sample=path.sample(pathDistance,enemy.lane);
  let direction=sample.direction;
  if(enemy.lane && path.laneSpread(pathDistance)!==path.laneSpread(enemy.pathDistance)){
    const dx=sample.position.x-enemy.position.x,dz=sample.position.z-enemy.position.z;
    const distance=Math.hypot(dx,dz);
    if(distance>0) direction={x:dx/distance,z:dz/distance};
  }
  return {enemy:{...enemy,position:sample.position,direction,pathDistance},escaped:pathDistance>=path.length};
}
