import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import type { Scene } from '@babylonjs/core/scene';
import type { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { TowerSnapshot } from '../sim/types';

// Local +Z follows the nozzle. Scroll two scales of noise through a widening
// plume, keeping the core hot at its source and breaking up the cooler edge.
const vertexSource = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec2 jet;
void main() {
  jet = vec2(position.x*2.,position.z+.5);
  gl_Position = worldViewProjection * vec4(position,1.);
}`;
const fragmentSource = `
precision highp float;
varying vec2 jet;
uniform float clockTime;
uniform float strength;
float hash(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
void main() {
  float t=jet.y;
  vec2 flow=vec2(jet.x*5.,t*4.-clockTime);
  float n=.68*noise(flow)+.32*noise(flow*2.7+clockTime*.42);
  float x=jet.x+t*.19*sin(t*9.-clockTime*1.5);
  float edge=abs(x)/(.092+.84*t);
  float heat=1.17-edge*.83-t*.96+(n-.5)*(.48+t*1.43);
  vec3 col=mix(vec3(1.,.092,.012),vec3(1.,.57,.024),smoothstep(.04,.53,heat));
  col=mix(col,vec3(1.,1.,.81),smoothstep(.5,.97,heat));
  float a=smoothstep(-.23,.21,heat)*(1.-smoothstep(.76,1.,t));
  a*=1.-smoothstep(.83,1.,abs(jet.x));
  gl_FragColor=vec4(col,a*strength);
}`;

export function createFlameJet(scene:Scene, towerId:number) {
  const mesh=CreateGround('fx-flame-'+towerId,{width:1,height:1},scene);
  const material=new ShaderMaterial('jet-'+towerId,scene,{vertexSource,fragmentSource},{
    attributes:['position'],uniforms:['worldViewProjection','clockTime','strength'],needAlphaBlending:true
  });
  material.backFaceCulling=false;
  mesh.material=material;
  mesh.isPickable=false;
  mesh.onDisposeObservable.addOnce(()=>material.dispose());
  return {
    mesh,towerId,
    update(tower:TowerSnapshot, tip:Vector3, range:number, time:number, remaining:number) {
      const dx=tip.x-tower.position.x, dz=tip.z-tower.position.z;
      const reach=Math.hypot(dx,dz);
      const yaw=Math.atan2(dx,dz);
      const length=Math.max(.1,range-reach);
      mesh.rotation.y=yaw;
      mesh.scaling.set(length*1.22,1,length);
      mesh.position.set(tip.x+Math.sin(yaw)*length*.5,tip.y,tip.z+Math.cos(yaw)*length*.5);
      material.setFloat('clockTime',time*.43+towerId);
      material.setFloat('strength',Math.min(1,remaining/3));
    }
  };
}
