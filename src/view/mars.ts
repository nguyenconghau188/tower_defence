import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { GameConfig } from '../sim/config';

// One continuous dust field across the grid. Bake once per page so restarting
// the match doesn't regenerate the surface or add any per-frame work.
const size=512;
let moon:Uint8Array|undefined;
let surface:Uint8Array | undefined;
function bakeDust(lunar=false) {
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
    data[k]=lunar?100+light:151+light;
    data[k+1]=lunar?108+light:73+light*.84;
    data[k+2]=lunar?127+light:49+light*.58;
    data[k+3]=255;
  }
  if(lunar){
    // Bake asymmetric rims and shadowed bowls into the dust so craters stay buildable.
    const craters=[[3,4.9,.91],[13,4.35,.81],[19.5,9.66,.84],[4.8,12.9,.73],
      [10.7,9.1,.52],[16.8,12.6,.47],[19,.76,.54],[6,6,.44],[1.1,11.9,.52]];
    for(let n=0;n<85;n++) craters.push([24*hash(n,1),14*hash(n,2),.09+.27*hash(n,3)]);
    for(const [cx,cz,r] of craters){
      const left=Math.max(0,Math.floor((cx-r*1.4)*size/24));
      const top=Math.max(0,Math.floor((cz-r*1.4)*size/14));
      for(let j=top;j<Math.min(size,(cz+r*1.4)*size/14);j++)
      for(let i=left;i<Math.min(size,(cx+r*1.4)*size/24);i++){
        const dx=(i*24/size-cx)/r,dz=(j*14/size-cz)/r;
        const d=Math.hypot(dx,dz)+.094*(noise(dx*4,dz*4)-.5);
        if(d>1.35) continue;
        const slope=dx*.74+dz*.62;
        const edge=Math.exp(-((d-.93)**2)*48);
        const shade=(d<.9?-31+52*slope:0)+edge*(21-43*slope);
        const k=(i+j*size)*4;
        for(let c=0;c<3;c++) data[k+c]=Math.max(12,Math.min(240,data[k+c]+shade));
      }
    }
  }
  return data;
}

export function coverWithDust(mesh:Mesh,material:StandardMaterial,grid:GameConfig['grid'],lunar=false) {
  const pos=mesh.getVerticesData('position')!;
  const uv=new Float32Array(mesh.getTotalVertices()*2);
  for(let i=0,j=0;i<pos.length;i+=3,j+=2){
    uv[j]=(pos[i]-grid.origin.x)/grid.width;
    uv[j+1]=(pos[i+2]-grid.origin.z)/grid.depth;
  }
  mesh.setVerticesData('uv',uv);
  material.diffuseColor.set(1,1,1);
  material.specularColor.set(0,0,0);
  material.diffuseTexture=RawTexture.CreateRGBATexture(lunar?(moon??=bakeDust(true)):(surface??=bakeDust()),size,size,mesh.getScene(),true,false);
}
