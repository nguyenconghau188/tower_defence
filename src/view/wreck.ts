import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import type { VecXZ } from '../sim/types';

type Point=[number,number,number];
// Cross sections along the shuttle's local spine: station, height, radius Y/Z.
type Section=[number,number,number,number];

export function crashedShuttle(scene:Scene,site:VecXZ){
  const positions:number[]=[],indices:number[]=[],colors:number[]=[],normals:number[]=[];
  const white='#d6d6c6', grey='#8594a0', steel='#425469', soot='#161e2b', orange='#ff6727';
  function face(points:Point[],hex:string){
    const base=positions.length/3;
    const c=Color3.FromHexString(hex);
    for(const [x,y,z] of points){
      // Nose buried in the ridge, broken wing banked down into the rock.
      positions.push(site.x-.365+.7*x+.51*z, .79+y-.36*x+.18*z, site.z+.06-.51*x+.7*z);
      colors.push(c.r,c.g,c.b,1);
    }
    for(let j=2;j<points.length;j++) indices.push(base,base+j-1,base+j);
  }
  function hull(z:number,sections:Section[],paint:string[],sides=8){
    const rings=sections.map(([x,y,h,w])=>Array.from({length:sides},(_,i):Point=>{
      const a=(i+.5)*2*Math.PI/sides;
      return [x,y+h*Math.cos(a),z+w*Math.sin(a)];
    }));
    face(rings[0],soot);
    for(let k=1;k<rings.length;k++){
      const a=rings[k-1],b=rings[k];
      for(let i=0;i<sides;i++){
        const j=(i+1)%sides;
        face([a[i],b[i],b[j],a[j]], i>=sides/2-1 && i<=sides/2 ? steel : paint[k-1]);
      }
    }
    face([...rings.at(-1)!].reverse(),steel);
  }
  hull(0,[[-.92,0,.21,.33],[-.57,0,.31,.39],[-.45,0,.33,.4],
    [.15,.015,.32,.38],[.65,0,.255,.29],[1.03,-.03,.16,.18],[1.21,-.05,.085,.085]],
    [steel,orange,grey,white,white,soot]);
  // Recessed canopy and its surviving blue glass.
  hull(0,[[.01,.24,.07,.24],[.25,.28,.205,.26],[.65,.21,.09,.19],[.83,.16,.03,.12]],
    [soot,'#15405c','#4ea8bd']);
  for(const s of [-1,1]){
    const tip=s===1?1.22:.77;
    function wing(a:number,b:number,hex:string){
      const edge=(d:number,y:number):Point[]=>[
        [-.68-.14*d,y,d*s],[.74-.95*d,y,d*s]
      ];
      const [p,q]=edge(a,.04),[r,t]=edge(b,.04);
      const [u,v]=edge(a,-.1),[w,f]=edge(b,-.1);
      for(const [points,color] of [[[p,q,t,r],hex],[[r,t,f,w],steel],[[t,q,v,f],grey],[[p,r,w,u],steel]] as const)
        face(s===1?[...points]:[...points].reverse(),color);
    }
    wing(.22,tip-.23,white);
    wing(tip-.23,tip-.09,orange);
    wing(tip-.09,tip,s===1?steel:soot);
    const z=.48*s;
    hull(z,[[-1.19,.05,.14,.15],[-1.04,.05,.19,.19],[-.92,.05,.18,.18],
      [-.86,.05,.21,.21],[-.37,.05,.19,.18],[-.21,.05,.12,.12]],[steel,soot,orange,grey,steel]);
    // Split tail fins. One is snapped at its root.
    const top=s===1?.68:.36;
    const fin:Point[]=[[-.96,.17,z],[-1.14,top,z+s*.15],[-.92,top,z+s*.15],[-.38,.16,z]];
    face(fin,orange);
    face([...fin].reverse(),orange);
  }
  const mesh=new Mesh('derelict',scene);
  VertexData.ComputeNormals(positions,indices,normals);
  const data=new VertexData();
  Object.assign(data,{positions,indices,normals,colors,uvs:new Float32Array(positions.length/3*2)});
  data.applyToMesh(mesh);
  return mesh;
}
