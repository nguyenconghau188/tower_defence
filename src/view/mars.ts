import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { GameConfig } from '../sim/config';

// One continuous dust field across the grid. Bake once per page so restarting
// the match doesn't regenerate the surface or add any per-frame work.
const size=512;
let surface:Uint8Array | undefined;
function bakeDust() {
  const data=new Uint8Array(size*size*4);
  const hash=(x:number,y:number)=>{
    let h=Math.imul(x,1597334677)^Math.imul(y,3812015801);
    h=Math.imul(h^(h>>>16),2246822507);
    return ((h^(h>>>13))>>>0)/4294967296;
  };
  const noise=(x:number,y:number)=>{
    const i=Math.floor(x), j=Math.floor(y);
    let u=x-i,v=y-j;
    u*=u*(3-2*u); v*=v*(3-2*v);
    return (1-v)*((1-u)*hash(i,j)+u*hash(i+1,j))+v*((1-u)*hash(i,j+1)+u*hash(i+1,j+1));
  };
  for(let j=0;j<size;j++) for(let i=0;i<size;i++){
    const x=i*24/size,z=j*14/size;
    const drift=noise(x*.48,z*.7);
    const wind=z+.29*x+.82*drift;
    const band=noise(x*.43,wind*2.2);
    const sand=noise(x*2.3,wind*8.4);
    const light=(drift-.5)*39+(band-.5)*21+(sand-.5)*15+(hash(i,j)-.5)*22;
    const k=(i+j*size)*4;
    data[k]=151+light;
    data[k+1]=73+light*.84;
    data[k+2]=49+light*.58;
    data[k+3]=255;
  }
  return data;
}

export function coverWithDust(mesh:Mesh,material:StandardMaterial,grid:GameConfig['grid']) {
  const pos=mesh.getVerticesData('position')!;
  const uv=new Float32Array(mesh.getTotalVertices()*2);
  for(let i=0,j=0;i<pos.length;i+=3,j+=2){
    uv[j]=(pos[i]-grid.origin.x)/grid.width;
    uv[j+1]=(pos[i+2]-grid.origin.z)/grid.depth;
  }
  mesh.setVerticesData('uv',uv);
  material.diffuseColor.set(1,1,1);
  material.specularColor.set(0,0,0);
  material.diffuseTexture=RawTexture.CreateRGBATexture(surface??=bakeDust(),size,size,mesh.getScene(),true,false);
}
