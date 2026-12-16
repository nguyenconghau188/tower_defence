import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';

// Samples live in world coordinates so zooming never displaces old smoke.
export function rocketExhaust(){
  type Puff={pos:Vector3;born:number};
  const last=new Map<Mesh,Puff>();
  const samples:Puff[]=[];
  const nozzle=new Vector3(0,0,-.39);
  const life=14;
  function update(time:number){
    for(const [mesh,puff] of last) if(mesh.isDisposed() || time-puff.born>life) last.delete(mesh);
    let expired=0;
    while(expired<samples.length && time-samples[expired].born>=life) expired++;
    if(expired) samples.splice(0,expired);
  }
  function emit(mesh:Mesh,time:number){
    const old=last.get(mesh);
    if(old && time-old.born<.48) return;
    const pos=Vector3.TransformCoordinates(nozzle,mesh.getWorldMatrix());
    const count=old?Math.min(8,Math.max(1,Math.ceil(Vector3.Distance(old.pos,pos)/.105))):1;
    if(old) for(let i=1;i<count;i++){
      const t=i/count;
      samples.push({pos:Vector3.Lerp(old.pos,pos,t),born:old.born+(time-old.born)*t});
    }
    const sample={pos,born:time};
    last.set(mesh,sample);
    samples.push(sample);
    if(samples.length>480) samples.splice(0,samples.length-480);
  }
  return {samples,life,emit,update,dispose(){last.clear();samples.length=0;}};
}
