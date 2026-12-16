import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import type { PathGeometry } from '../sim/path';

// Use the simulation's centreline for both the concrete slabs and inset lights.
export function roadSurface(scene:Scene,path:PathGeometry,canyon=false,limit=path.length,ship=false) {
  const positions:number[]=[], indices:number[]=[], normals:number[]=[], colors:number[]=[];
  const concrete = ship ? ['#536780','#637692','#576f89','#667d94'] : canyon ? ['#8298ab','#91a9c2','#8aa4b7','#9bafc3'] : ['#91a5b5','#9eafbc','#97aab9','#94a8b7'];
  for(let i=0;i<Math.ceil(limit*10);i++) {
    const start=i/10,end=Math.min(limit,(i+1)/10);
    const a=path.sample(start), b=path.sample(end);
    const bend=Math.abs(a.direction.x-b.direction.x)+Math.abs(a.direction.z-b.direction.z)>.001;
    function strip(lo:number,hi:number,y:number,hex:string,seam=false) {
      const base=positions.length/3;
      const {r,g,b:blue}=Color3.FromHexString(hex);
      const tip=seam && i%10===9 ? path.sample(end-.024) : b;
      function vertex({position:p,direction:v}:typeof a,side:number,d:number) {
        side*=.63+.37*path.laneSpread(d);
        positions.push(p.x-v.z*side,y+(limit<path.length ? .002 : 0),p.z+v.x*side);
        normals.push(0,1,0);
        colors.push(r,g,blue,1);
      }
      const stop=tip===b?end:end-.024;
      vertex(a,lo,start); vertex(tip,lo,stop); vertex(tip,hi,stop); vertex(a,hi,start);
      indices.push(base,base+1,base+2,base,base+2,base+3);
    }
    strip(-.68,.68,.006,'#34485c');
    strip(-.56,.56,.012,concrete[Math.floor(i/10)%4],true);
    if(!ship && path.laneSpread(start)>.72 && i%10<6) strip(-.022,.022,.019,'#eff4eb');
    for(const side of [-1,1]) {
      const edge=(offset:number,width:number,color:string)=>
        strip(side*offset-width/2,side*offset+width/2,.023,color);
      edge(.661,.032,'#8195a5');
      edge(.526,.022,'#d7e2e5');
      if(path.laneSpread(start)<1 && i%5<3) edge(.604,.078,'#ffaa27');
      else if(i%10>=3 && i%10<=6) edge(.604,.046,ship?'#ffac51':bend?'#ffb533':canyon?'#91bdff':'#64faff');
    }
  }
  const surface=new Mesh('road',scene);
  const data=new VertexData();
  Object.assign(data,{positions,indices,normals,colors,uvs:new Float32Array(positions.length/3*2)});
  data.applyToMesh(surface);
  return surface;
}
