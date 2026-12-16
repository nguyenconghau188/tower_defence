import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { crashedShuttle } from './wreck';
import { createPath, LANE_OFFSET } from '../sim/path';
import { roadSurface } from './road';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import type { GameConfig } from '../sim/config';
import { cellToWorld } from '../sim/grid';

// Bake the scenery into a single vertex-coloured mesh, with no picking or per-frame work.
export function createOutpost(scene: Scene, config: GameConfig) {
  const pieces: Mesh[] = [];
  const paint = (m: Mesh, x:number, y:number, z:number, hex:string) => {
    const {r,g,b} = Color3.FromHexString(hex);
    const colors = [];
    for (let i=0; i<m.getTotalVertices(); i++) colors.push(r,g,b,1);
    m.setVerticesData('color', colors);
    m.position.set(x,y,z);
    pieces.push(m);
    return m;
  };
  const box = (x:number,y:number,z:number,width:number,height:number,depth:number,color:string) =>
    paint(CreateBox('plate',{width,height,depth},scene),x,y,z,color);
  const spire = (x:number,y:number,z:number,d:number,h:number,top:number,color:string) =>
    paint(CreateCylinder('ore',{diameterBottom:d,diameterTop:top,height:h,tessellation:6},scene),x,y,z,color);
  const {width,depth,origin,blockedCells} = config.grid;
  const cx=origin.x+width/2, cz=origin.z+depth/2;
  box(cx,-.22,cz,width+.13,.26,depth+.13,'#582f2b');
  box(cx,-.38,cz,width+.08,.08,depth+.08,'#46cabe');
  box(cx,-.54,cz,width,.26,depth,'#213046');
  for(let i=0;i<width;i+=2) {
    box(origin.x+i+.5,-.41,origin.z-.04,.72,.38,.14,'#3d5269');
  }
  for(let i=0;i<depth;i+=2) {
    box(origin.x+width+.04,-.41,origin.z+i+.5,.14,.38,.72,'#3d5269');
  }
  // Neighbouring peaks share the same saddle at each blocked edge.
  const canyon=config.stage===2;
  const basalt:Record<string,string>={
    '#64342e':'#262641','#48272b':'#232237','#753b2e':'#303750','#884332':'#384060',
    '#b7613b':'#416989','#813926':'#37436a','#984628':'#43567c','#bd6845':'#567fa1',
    '#e5915b':'#7ab4c8','#ce7746':'#4b91ac'
  };
  const deposits=new Set(blockedCells.map(c=>c.x+','+c.z));
  const ridge=new Mesh('martian-ridges',scene);
  const positions:number[]=[],colors:number[]=[],indices:number[]=[],normals:number[]=[];
  type Point=[number,number,number];
  function facet(a:Point,b:Point,c:Point,hex:string) {
    const index=positions.length/3;
    positions.push(...a,...b,...c);
    indices.push(index,index+1,index+2);
    const tint=Color3.FromHexString(canyon ? basalt[hex]??hex : hex);
    for(let i=0;i<3;i++) colors.push(tint.r,tint.g,tint.b,1);
  }
  blockedCells.forEach((cell,i)=>{
    const {x,z}=cellToWorld(config.grid,cell);
    const neighbours=(dx:number,dz:number)=>deposits.has((cell.x+dx)+','+(cell.z+dz));
    const high=.59+.57*(.5+.5*Math.sin(i*4.3+1.5));
    if(canyon && i%4===1){
      for(const side of [-1,0,1]){
        const u=x+side*.21, h=side===0?.76:.42;
        const crystal=spire(u,high*.79,z,.22,h,.17,'#28b8e3');
        crystal.rotation.z=-side*.26;
        spire(u+side*h*.125,high*.79+h*.5+.086,z,.176,.2,0,'#abfaff').rotation.z=-side*.26;
      }
    }
    const summit:Point=[x+.18*Math.sin(i*3.7),high,z+.15*Math.cos(i*4.7)];
    const profile=[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]];
    const base=profile.map(([dx,dz]):Point=>[
      x+dx*.5, (!dx||!dz)&&neighbours(dx,dz) ? .36 : -.02,z+dz*.5]);
    const ledge=base.map(([u,h,v],j):Point=>{
      const k=.41+.14*Math.sin(i*8+j*3.5);
      return [u+(summit[0]-u)*k,h+(high-h)*(.36+.13*Math.cos(i+j*2.3)),v+(summit[2]-v)*k];
    });
    const cap=ledge.map(([u,h,v],j):Point=>[
      u*.41+summit[0]*.59,h*.30+high*.70+.033*Math.sin(j*2),v*.41+summit[2]*.59]);
    for(let j=0;j<8;j++){
      const k=(j+1)%8;
      facet(base[j],base[k],ledge[j],j%2?'#64342e':'#48272b');
      facet(base[k],ledge[k],ledge[j],j%3?'#753b2e':'#884332');
      facet(ledge[j],ledge[k],cap[k],j%2?'#b7613b':'#813926');
      facet(ledge[j],cap[k],cap[j],j%3?'#984628':'#bd6845');
      facet(cap[j],cap[k],summit,j%2?'#e5915b':'#ce7746');
    }
  });
  VertexData.ComputeNormals(positions,indices,normals);
  const relief=new VertexData();
  relief.positions=positions; relief.indices=indices; relief.normals=normals; relief.colors=colors;
  relief.uvs=new Float32Array(positions.length/3*2);
  relief.applyToMesh(ridge);
  pieces.push(ridge);
  const road = new Set(config.grid.pathCells.map(c=>c.x+','+c.z));
  for(let col=0;col<width;col++) for(let row=0;row<depth;row++) {
    const key=col+','+row;
    if (road.has(key)||deposits.has(key)) continue;
    const seed=(col*931+row*397+col*row*73)%113;
    if(seed>24) continue;
    const x=origin.x+col+.5+.29*Math.sin(seed),z=origin.z+row+.5+.29*Math.cos(seed);
    // Rounded ironstone clusters are low enough to build over.
    for(let i=0;i<3;i++) {
      const d=(.135+.035*Math.cos(seed))*(1-i*.27);
      const ox=x+i*.098,oz=z+Math.sin(seed+i)*.07;
      spire(ox-.02,-.017,oz,d*1.45,.004,d*1.45,'#56281e').scaling.z=.67;
      spire(ox,-.012,oz,d,d*.66,d*.57,i===0?'#843d29':'#bc6541').rotation.y=seed+i;
    }
  }
  const path=config.path;
  const route=createPath(path,config.bendRadius,config.bottlenecks);
  function drawRoute(route:ReturnType<typeof createPath>,limit=route.length){
  pieces.push(roadSurface(scene,route,canyon,limit));
  for(let d=1.5;d<limit-1;d+=4) {
    for(const lane of route.laneSpread(d)<.6?[0]:[-LANE_OFFSET,LANE_OFFSET]) {
      const {position:p,direction:v}=route.sample(d,lane);
      const angle=Math.atan2(v.z,v.x);
      for(const sign of [-1,1]) {
        box(p.x-sign*.068*v.z,.024,p.z+sign*.068*v.x,.216,.008,.048,'#445d71').rotation.y=-angle+sign*.72;
      }
    }
  }
  }
  drawRoute(route);
  if(config.secondaryPath && config.mergeDistance){
    drawRoute(createPath(config.secondaryPath,config.bendRadius,config.bottlenecks),config.mergeDistance+.8);
    const {x,z}=route.sample(config.mergeDistance).position;
    spire(x,.029,z,1.46,.012,1.46,'#425a71');
    spire(x,.038,z,1.28,.01,1.28,'#ffc150');
    spire(x,.046,z,1.1,.01,1.1,'#415872');
    for(const s of [-1,1]) box(x,.06,z+s*.115,.41,.015,.085,'#fff6bc').rotation.y=s*.65;
  }
  // Armoured breach door at the red end, open power pylons at the colony.
  for(const gate of [path[0],config.secondaryPath?.[0],path[path.length-1]]) {
    if(!gate) continue;
    const end=gate===path[path.length-1];
    const {x,z}=gate;
    const dir=end?-1:1;
    const light=end?'#65ffff':'#ff5233', trim=end?'#118fb7':'#bb3022';
    const shell=end?'#d5e5ed':'#8d5550', base='#182438',plate='#40556a';
    const part=(u:number,y:number,v:number,w:number,h:number,d:number,c:string)=>
      box(x+dir*u,y,z+v,w,h,d,c);
    part(-.05,.026,0,.96,.038,1.49,base);
    part(.02,.052,0,.78,.02,1.14,plate);
    for(const s of [-1,1]){
      part(.1,.073,s*.52,.69,.024,.05,light);
      part(.12,.079,s*.14,.31,.02,.068,light).rotation.y=s*dir*.65;
      const zSide=s*.696;
      part(-.03,.15,zSide,.92,.27,.31,base);
      part(.19,.36,zSide,.36,.57,.29,plate).rotation.z=dir*.28;
      part(.35,.28,zSide,.086,.36,.22,trim).rotation.z=dir*.28;
      const h=end?1.28:.95;
      part(-.18,h/2,zSide,.51,h,.31,base);
      part(-.22,h*.63,zSide,.42,h*.72,.355,shell);
      part(-.22,h*.61,zSide+s*.18,.22,h*.48,.033,plate);
      part(.012,h*.63,zSide,.052,h*.72,.16,light);
      part(-.22,h,zSide,.48,.12,.37,plate);
      part(-.22,h+.08,zSide,.35,.055,.235,light);
      if(end){
        // Inward-facing tips frame the floating colony core.
        part(-.21,1.4,s*.612,.35,.36,.22,shell).rotation.x=-s*.57;
        part(-.21,1.56,s*.505,.32,.065,.2,light).rotation.x=-s*.57;
      } else {
        part(-.19,1.035,s*.538,.5,.23,.46,base).rotation.x=-s*.76;
        part(.077,1.033,s*.53,.051,.068,.44,light).rotation.x=-s*.76;
        for(const i of [-1,0,1])
          part(-.18+i*.123,1.056,zSide,.056,.02,.28,'#ffb544').rotation.y=.26;
      }
    }
    if(end){
      spire(x+.34,.19,z,.63,.32,.49,base);
      spire(x+.34,.38,z,.5,.066,.47,light);
      spire(x+.34,.53,z,.42,.23,.27,plate);
      spire(x+.34,.97,z,.01,.52,.6,'#0bc3e8');
      spire(x+.34,1.37,z,.6,.28,.01,'#c0ffff');
    } else {
      part(-.19,1.19,0,.54,.21,.82,plate);
      part(-.19,1.316,0,.38,.05,.66,trim);
      part(-.19,1.35,0,.14,.023,.46,light);
      part(.094,1.18,0,.04,.067,.74,light);
      part(-.445,.54,0,.08,1.05,1.12,'#4b1926');
      for(let i=-3;i<=3;i++) part(-.39,.52,i*.147,.04,.94,.047,trim);
    }
  }
  if(config.flight){
    // A tilted induction ring on a cantilever beside the plateau.
    const {x,z}=config.flight.start;
    box(x,-.19,z,.97,.29,1.42,'#263546');
    for(const sign of [-1,1]){
      box(x,.13,z+.42*sign,.46,.44,.26,'#485263');
      box(x,.34,z+.42*sign,.5,.095,.28,'#ffad24');
      box(x+.13,.53,z+.42*sign,.24,.43,.17,'#242c41');
    }
    const tilt=.73;
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      function segment(r:number,front:number,w:number,h:number,d:number,color:string){
        const y=Math.cos(a)*r;
        const m=box(x-y*Math.sin(tilt)+front*Math.cos(tilt),
          1.2+y*Math.cos(tilt)+front*Math.sin(tilt),z+r*Math.sin(a),w,h,d,color);
        m.rotationQuaternion=Quaternion.RotationYawPitchRoll(0,a,tilt);
      }
      segment(.72,0,.28,.19,.299,i%4===0?'#bc671d':'#32394f');
      segment(.615,.126,.08,.065,.25,'#ffdf62');
      if(i%4===0) segment(.75,.163,.066,.105,.19,'#ffaf28');
    }
  }
  if(canyon){
    // Photovoltaic arrays and a relay sit on the perimeter ridges.
    for(const [col,row] of [[1,13],[8,12],[17,12],[22,12],[5,0]]){
      const {x,z}=cellToWorld(config.grid,{x:col,z:row});
      spire(x,1,z,.24,.95,.15,'#243753');
      box(x,1.45,z,1.78,.12,.86,'#a1bfce');
      for(const side of [-1,1]){
        for(let j=0;j<3;j++) box(x+side*(.17+j*.27),1.52,z,.245,.044,.755,'#22456c');
        box(x,1.554,z+side*.125,1.61,.009,.019,'#4b9dd1');
      }
      box(x,1.54,z,.056,.025,.82,'#6cf9fd');
    }
    for(const [col,row] of [[0,0],[23,0]]){
      const {x,z}=cellToWorld(config.grid,{x:col,z:row});
      spire(x,1.19,z,.62,1.1,.33,'#364e68');
      spire(x,1.82,z,.41,.19,1.04,'#7ea1be');
      spire(x,1.95,z,.98,.11,.75,'#d3e4e9');
      spire(x,2.12,z,.085,.42,.055,'#253f60');
      spire(x,2.34,z,.135,.09,.13,'#ff8057');
    }
  } else {
    pieces.push(crashedShuttle(scene,cellToWorld(config.grid,{x:1,z:12})));
    const mine=cellToWorld(config.grid,{x:22,z:12});
    spire(mine.x,.67,mine.z,1.12,.62,.93,'#354254');
    spire(mine.x,1,mine.z,1,.1,.98,'#e9a959');
    spire(mine.x,1.1,mine.z,.89,.17,.76,'#839aaa');
    for(const dx of [-.25,.25]){
      box(mine.x+dx,1.28,mine.z,.17,.36,.46,'#27364b');
      box(mine.x+dx,1.47,mine.z,.13,.066,.42,'#6dfdf1');
    }
    for(const cell of [{x:17,z:0},{x:23,z:1}]){
      const p=cellToWorld(config.grid,cell);
      spire(p.x,.72,p.z,.31,1.41,.065,'#627389');
      spire(p.x,1.42,p.z,.19,.15,.135,'#ff7154');
      box(p.x,1.23,p.z,.6,.076,.092,'#c7d3d6');
    }
  }
  const mesh=Mesh.MergeMeshes(pieces,true,true)!;
  mesh.name='outpost';
  mesh.isPickable=false;
  mesh.freezeWorldMatrix();
  return mesh;
}
