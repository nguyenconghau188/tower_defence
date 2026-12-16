import {towerLayout,towerScale} from './towerLayout';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import type {Scene} from '@babylonjs/core/scene';
import {FROST_HALF_ANGLE} from '../sim/weapons/pulse';

// The two layers share one shader. Each quad travels along a seeded ray,
// then billboards in view space so the plume stays soft at the game camera.
const nozzle=towerLayout('pulse',1);
const scale=towerScale('pulse');
const vertexSource=`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldView;
uniform mat4 projection;
uniform float age;
uniform float reach;
uniform float seed;
varying vec2 corner;
varying float flake;
varying float opacity;
void main(){
  corner=position.xy;
  flake=position.z;
  float a=fract(uv.x+seed);
  float b=fract(uv.y+seed*.37);
  float c=fract(uv.x*19.31+uv.y*13.71+seed);
  float t=clamp((age-b*.29)/(1.-b*.29),0.,1.);
  float drift=sin(6.*t+31.*c);
  float heading=(a*2.-1.)*${FROST_HALF_ANGLE.toFixed(8)}*(.89+.11*sin(t*5.+c*17.));
  float speed=1.-pow(1.-t,2.3);
  float d=speed*(.57+.43*c);
  float height=mix(${((.65+nozzle.y)*scale).toFixed(5)},.16+.34*b,speed)+.12*drift*sin(t*3.14159);
  vec3 center=vec3(sin(heading)*reach*d,height,cos(heading)*reach*d);
  center.z+=${(nozzle.z*scale).toFixed(5)}*(1.-d);
  vec4 eye=worldView*vec4(center,1.);
  float radius=mix((.13+.31*d)*(.8+.42*b),.013+.019*c,flake);
  eye.xy+=corner*radius;
  gl_Position=projection*eye;
  opacity=smoothstep(0.,.09,t)*(1.-smoothstep(.46,1.,t));
  opacity*=mix(.13+.12*c,.68+.32*drift*drift,flake);
}`;
const fragmentSource=`
precision highp float;
varying vec2 corner;
varying float flake;
varying float opacity;
void main(){
  float r=dot(corner,corner);
  float soft=max(0.,1.-r);
  float alpha=mix(soft*soft,1.-smoothstep(.09,1.,r),flake)*opacity;
  gl_FragColor=vec4(mix(vec3(.56,.87,1.),vec3(.95,1.,1.),flake),alpha);
}`;

function layer(scene:Scene,name:string,count:number,flake:number){
  const positions:number[]=[],uvs:number[]=[],indices:number[]=[];
  for(let i=0;i<count;i++){
    const base=i*4;
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      positions.push(x,y,flake);
      uvs.push((i*.61803399)%1,(i*.41421356)%1);
    }
    indices.push(base,base+1,base+2,base,base+2,base+3);
  }
  const geometry=new VertexData();
  Object.assign(geometry,{positions,uvs,indices});
  const mesh=new Mesh(name,scene);
  geometry.applyToMesh(mesh);
  mesh.isPickable=false;
  mesh.isVisible=false;
  return mesh;
}

export function frostSprays(scene:Scene){
  let cloud:Mesh|undefined,dust:Mesh|undefined;
  return {
    cast(id:number,x:number,z:number,yaw:number,range:number){
      cloud??=layer(scene,'frost-mist-template',70,0);
      dust??=layer(scene,'frost-dust-template',155,1);
      const mesh=cloud.clone('fx-pulse-'+id,null,true);
      const snow=dust.clone('snow-'+id,null,true);
      const material=new ShaderMaterial('frost-'+id,scene,{vertexSource,fragmentSource},{
        attributes:['position','uv'],uniforms:['worldView','projection','age','reach','seed'],needAlphaBlending:true
      });
      material.backFaceCulling=false;
      material.disableDepthWrite=true;
      material.setFloat('seed',(id*.75487766)%1);
      material.setFloat('reach',range);
      material.setFloat('age',0);
      for(const part of [mesh,snow]){
        part.material=material;
        part.position.set(x,0,z);
        part.rotation.y=yaw;
        part.isVisible=true;
        part.alwaysSelectAsActiveMesh=true;
      }
      mesh.onDisposeObservable.addOnce(()=>material.dispose());
      return {mesh,snow,update:(age:number)=>material.setFloat('age',age)};
    },
    dispose(){cloud?.dispose();dust?.dispose();}
  };
}
