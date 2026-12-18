import {CreateLineSystem} from '@babylonjs/core/Meshes/Builders/linesBuilder';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Color4} from '@babylonjs/core/Maths/math.color';
import type {Scene} from '@babylonjs/core/scene';
import type {VecXZ} from '../sim/types';

// Draw the core and blue corona in one batch. Spread the strands across the
// camera plane so even a vertical bolt keeps its width at any viewing angle.
export function electricArcs(scene:Scene, start:Vector3, ends:readonly VecXZ[], ground:number, preview=false){
  const spread=preview?.009:.021;
  const strands=9;
  const lines=Array.from({length:ends.length*strands},()=>Array.from({length:9},()=>new Vector3()));
  const colors=lines.map((line,i)=>{
    const d=Math.abs(i%strands-4);
    const color=d<=1?new Color4(.88,1,1,1):d===2?new Color4(.08,.95,1,1):new Color4(.08,.36,1,d===3?.95:.48);
    return line.map(()=>color);
  });
  function shape(frame:number,points:readonly VecXZ[]){
    const view=scene.activeCamera?.getViewMatrix().m;
    points.forEach((end,i)=>{
      const dx=end.x-start.x,dy=ground-start.y,dz=end.z-start.z;
      const u=view?dx*view[0]+dy*view[4]+dz*view[8]:dx;
      const v=view?dx*view[1]+dy*view[5]+dz*view[9]:dy;
      const scale=spread/(Math.hypot(u,v)||1);
      const sx=view?(u*view[1]-v*view[0])*scale:0;
      const sy=view?(u*view[5]-v*view[4])*scale:spread;
      const sz=view?(u*view[9]-v*view[8])*scale:0;
      for(let j=0;j<=8;j++){
        const p=j/8, jitter=j===0||j===8?0:.075;
        const phase=frame*17+i*53+j*123.4;
        const x=start.x+dx*p+jitter*Math.sin(phase);
        const y=start.y+dy*p+jitter*Math.sin(phase*4)+(preview?0:1.8*p*(1-p));
        const z=start.z+dz*p+jitter*Math.cos(phase*3);
        for(let k=-4;k<=4;k++) lines[i*strands+k+4][j].set(x+k*sx,y+k*sy,z+k*sz);
      }
    });
  }
  shape(0,ends);
  const mesh=CreateLineSystem('electric-arcs',{lines,colors,updatable:true},scene);
  mesh.isPickable=false;
  // Keep short bolts visible even when a large boss overlaps the tower.
  if(!preview) mesh.renderingGroupId=1;
  let last=0;
  return {mesh,count:ends.length,update(time:number,points=ends){
    const frame=Math.floor(time/2);
    if(frame===last) return;
    shape(frame,points);
    CreateLineSystem('electric-arcs',{lines,instance:mesh},scene);
    last=frame;
  }};
}
