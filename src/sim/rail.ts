import {LANE_OFFSET} from './path';
import type {EnemySnapshot,VecXZ} from './types';

// The camera looks towards +Z. Right is relative to the fixed barrel, not the road.
export const headings={up:{x:0,z:1},right:{x:1,z:0},down:{x:0,z:-1},left:{x:-1,z:0}} as const;
export type RailSetting=Readonly<{direction:keyof typeof headings;lane:'left'|'right'}>;
export const defaultRail:RailSetting=Object.freeze({direction:'up',lane:'left'});

export function railTrack(position:VecXZ,setting:RailSetting,range:number){
  const heading=headings[setting.direction];
  const offset=setting.lane==='right'?LANE_OFFSET:-LANE_OFFSET;
  const origin={x:position.x+heading.z*offset,z:position.z-heading.x*offset};
  const end={x:origin.x+heading.x*range,z:origin.z+heading.z*range};
  return {heading,origin,end,offset};
}

// Lane signs follow travel direction. Reverse them for oncoming traffic.
// Centerline units (including bosses) still use the physical beam bounds.
export function inRailLane(enemy:EnemySnapshot,track:ReturnType<typeof railTrack>){
  if(!enemy.lane) return true;
  const dot=enemy.direction.x*track.heading.x+enemy.direction.z*track.heading.z;
  return (dot<0?-enemy.lane:enemy.lane)*track.offset<0;
}
