import type { GameConfig } from './config';
import type { VecXZ } from './types';

export const LANE_OFFSET = .33;

export interface PathGeometry {
  laneSpread(distance:number):number;
  readonly length: number;
  sample(distance: number, offset?: number): Readonly<{ position: VecXZ; direction: VecXZ }>;
}

/** Config validation guarantees at least two distinct adjacent waypoints. */
export function createPath(points: readonly VecXZ[], bendRadius=0,bottlenecks:GameConfig['bottlenecks']=[]): PathGeometry {
  const segments = points.slice(1).map((end, index) => {
    const start = { ...points[index] };
    const length = Math.hypot(end.x - start.x, end.z - start.z);
    return { start, length, direction: { x: (end.x - start.x) / length, z: (end.z - start.z) / length } };
  });
  const length = segments.reduce((total, segment) => total + segment.length, 0);
  // The deck, markings and moving units share the same smooth merge profile.
  function laneSpread(distance:number) {
    let t=1;
    for(const {center,length,taper} of bottlenecks){
      t=Math.min(t,Math.max(0,(Math.abs(distance-center)-length/2)/taper));
    }
    return t*t*(3-2*t);
  }
  const bends=segments.slice(1).map((out,i)=>{
    const incoming=segments[i],a=incoming.direction,b=out.direction;
    const radius=Math.min(bendRadius,incoming.length/2,out.length/2);
    if(!radius || Math.abs(a.x*b.x+a.z*b.z)>1e-6) return null;
    const center={x:out.start.x+radius*(b.x-a.x),z:out.start.z+radius*(b.z-a.z)};
    const side=Math.sign(a.x*b.z-a.z*b.x);
    return {radius,at(d:number,offset:number){
      const angle=(d/radius+1)*Math.PI/4;
      const c=Math.cos(angle),s=Math.sin(angle);
      const direction={x:c*a.x+s*b.x,z:c*a.z+s*b.z};
      const normal=offset-radius*side;
      return {direction,position:{x:center.x-normal*direction.z,z:center.z+normal*direction.x}};
    }};
  });
  return {
    length,laneSpread,
    sample(distance,offset=0) {
      offset*=laneSpread(distance);
      let remaining = Math.max(0, Math.min(distance, length));
      for (let index = 0; index < segments.length; index++) {
        const segment = segments[index];
        if (remaining < segment.length || index === segments.length - 1) {
          const start=bends[index-1],end=bends[index];
          if(start && remaining<start.radius) return start.at(remaining,offset);
          if(end && segment.length-remaining<end.radius) return end.at(remaining-segment.length,offset);
          return { position: { x: segment.start.x + segment.direction.x * remaining-offset*segment.direction.z,
            z: segment.start.z + segment.direction.z * remaining+offset*segment.direction.x }, direction: { ...segment.direction } };
        }
        remaining -= segment.length;
      }
      throw new Error('path: missing segment');
    },
  };
}

// Sample the parabola by arc length so flight speed stays steady on the slopes.
export function flightPath(config:GameConfig) {
  if(!config.flight) return;
  const {start,arc}=config.flight,end=config.path[config.path.length-1];
  const segments=160;
  return createPath(Array.from({length:segments+1},(_,i)=>{
    const t=i/segments;
    return {x:start.x+(end.x-start.x)*t,z:start.z+(end.z-start.z)*t+4*arc*t*(1-t)};
  }));
}
