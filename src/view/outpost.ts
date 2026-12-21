import {greenhouseBeds,waspNest} from '../data/greenhouse';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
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
  let roof:Mesh|undefined;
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
  // Bake each continuous strip of the platform, including its illuminated fascia.
  const missing=new Set(config.grid.cutouts?.map(c=>c.x+','+c.z));
  for(let z=0;z<depth;z++){
    let x=0;
    while(x<width){
      if(missing.has(x+','+z)){x++;continue;}
      const start=x;
      while(x<width && !missing.has(x+','+z)) x++;
      const cx=origin.x+(start+x)/2,cz=origin.z+z+.5;
      box(cx,-.22,cz,x-start+.06,.26,1.01,'#582f2b');
      box(cx,-.38,cz,x-start+.04,.08,1.01,'#46cabe');
      box(cx,-.54,cz,x-start,.26,1,'#213046');
      if(z%2===0) box(origin.x+x+.04,-.41,cz,.14,.38,.72,'#3d5269');
      for(let i=start;i<x;i+=2) if(!z || missing.has(i+','+(z-1)))
        box(origin.x+i+.5,-.41,cz-.54,.72,.38,.14,'#3d5269');
    }
  }
  // Neighbouring peaks share the same saddle at each blocked edge.
  const canyon=config.stage===2, station=config.stage===3, ice=config.stage===8;
  const moonRock=station || config.stage===6 || (config.stage??0)>=7;
  const lunar:Record<string,string>={
    '#64342e':'#252135','#48272b':'#191b30','#753b2e':'#3a354d','#884332':'#423d55',
    '#b7613b':'#68627d','#813926':'#444361','#984628':'#505172','#bd6845':'#807e9b',
    '#e5915b':'#aeaac1','#ce7746':'#8e8da5'
  };
  const basalt:Record<string,string>={
    '#64342e':'#262641','#48272b':'#232237','#753b2e':'#303750','#884332':'#384060',
    '#b7613b':'#416989','#813926':'#37436a','#984628':'#43567c','#bd6845':'#567fa1',
    '#e5915b':'#7ab4c8','#ce7746':'#4b91ac'
  };
  const structures=config.stage===6?[...greenhouseBeds,waspNest]:
    ice?blockedCells.filter(c=>c.x>=12 && c.x<=15 && c.z>=12):[];
  const nest=(config.stage??0)>=9 ? config.flight?.start : undefined;
  const ridges=blockedCells.filter(cell=>!structures.some(b=>b.x===cell.x && b.z===cell.z) &&
    !(nest && cell.x+.5===nest.x && cell.z+.5===nest.z));
  const deposits=new Set(ridges.map(c=>c.x+','+c.z));
  const ridge=new Mesh('martian-ridges',scene);
  const positions:number[]=[],colors:number[]=[],indices:number[]=[],normals:number[]=[];
  type Point=[number,number,number];
  function facet(a:Point,b:Point,c:Point,hex:string) {
    const index=positions.length/3;
    positions.push(...a,...b,...c);
    indices.push(index,index+1,index+2);
    const tint=Color3.FromHexString(moonRock ? lunar[hex]??hex : canyon ? basalt[hex]??hex : hex);
    for(let i=0;i<3;i++) colors.push(tint.r,tint.g,tint.b,1);
  }
  ridges.forEach((cell,i)=>{
    const {x,z}=cellToWorld(config.grid,cell);
    const neighbours=(dx:number,dz:number)=>deposits.has((cell.x+dx)+','+(cell.z+dz));
    const high=.59+.57*(.5+.5*Math.sin(i*4.3+1.5));
    if((canyon || ice) && i%4===1){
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

  // Sloped, broken basalt rim around a recessed throat. The low eastern lip
  // leaves both ground lanes visible from the fixed oblique camera.
  function den(center:{x:number;z:number},air=false) {
    const count=18, x=center.x-(air?0:.16), z=center.z;
    const rings:Point[][]=[[],[],[],[],[],[]];
    const core:Point=[x,.046,z];
    for(let i=0;i<count;i++){
      const a=2*Math.PI*i/count;
      const u=Math.cos(a),v=Math.sin(a);
      const rough=1+.08*Math.sin(7*a+z)+.045*Math.cos(5*a);
      const rear=Math.max(0,.48-.42*u+.32*v);
      const notch=air ? 1 : Math.min(1,Math.max(0,(.85-u)*3));
      const h=.08+notch*(.14+rear*(.72+.23*Math.sin(i*4+z)));
      const point=(r:number,y:number):Point=>[
        x+u*r*rough*(air ? .68 : .84), y, z+v*r*rough*(air ? .68 : .93)];
      rings[0].push(point(1.08,air?-.31:-.035));
      rings[1].push(point(.89,h*.72));
      rings[2].push(point(.73,h));
      rings[3].push(point(.66,.061+.23*(h-.06)));
      rings[4].push(point(.61,.059+.14*(h-.06)));
      rings[5].push(point(.48,.053));
    }
    for(let i=0;i<count;i++){
      const k=(i+1)%count;
      const ember=air?'#ffd66b':station?'#ed63ff':'#ff4b23';
      const palette=[
        ['#48272b','#753b2e'],['#984628','#e5915b'],['#481d21','#230f1a'],
        [i%4===0?'#551624':ember,i%3===0?'#93201e':ember],
        ['#5c1420','#260e1a']
      ];
      for(let j=0;j<palette.length;j++){
        const outer=rings[j],inner=rings[j+1],colors=palette[j];
        facet(outer[i],outer[k],inner[i],colors[i%2]);
        facet(outer[k],inner[k],inner[i],colors[(i+1)%2]);
      }
      facet(rings[5][i],rings[5][k],core,'#100a15');
    }
  }
  den(config.path[0]);
  if(config.secondaryPath) den(config.secondaryPath[0]);
  if(config.flight) den(config.flight.start,true);
  VertexData.ComputeNormals(positions,indices,normals);
  const relief=new VertexData();
  relief.positions=positions; relief.indices=indices; relief.normals=normals; relief.colors=colors;
  relief.uvs=new Float32Array(positions.length/3*2);
  relief.applyToMesh(ridge);
  pieces.push(ridge);
  for(const b of structures) deposits.add(b.x+','+b.z);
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
      spire(ox,-.012,oz,d,d*.66,d*.57,moonRock ? '#77738b' : i===0?'#843d29':'#bc6541').rotation.y=seed+i;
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
  // Colony power pylons.
  {
    const {x,z}=path[path.length-1];
    const dir=-1;
    const light='#65ffff', trim='#118fb7';
    const shell='#d5e5ed', base='#182438',plate='#40556a';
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
      const h=1.28;
      part(-.18,h/2,zSide,.51,h,.31,base);
      part(-.22,h*.63,zSide,.42,h*.72,.355,shell);
      part(-.22,h*.61,zSide+s*.18,.22,h*.48,.033,plate);
      part(.012,h*.63,zSide,.052,h*.72,.16,light);
      part(-.22,h,zSide,.48,.12,.37,plate);
      part(-.22,h+.08,zSide,.35,.055,.235,light);
      // Inward-facing tips frame the floating colony core.
      part(-.21,1.4,s*.612,.35,.36,.22,shell).rotation.x=-s*.57;
      part(-.21,1.56,s*.505,.32,.065,.2,light).rotation.x=-s*.57;
    }
    spire(x+.34,.19,z,.63,.32,.49,base);
    spire(x+.34,.38,z,.5,.066,.47,light);
    spire(x+.34,.53,z,.42,.23,.27,plate);
    spire(x+.34,.97,z,.01,.52,.6,'#0bc3e8');
    spire(x+.34,1.37,z,.6,.28,.01,'#c0ffff');
  }
  if(ice){
    // Three insulated tanks and a common header occupy the 4x2 pump foundation.
    box(14,.12,13,4,.24,2,'#21354c');
    box(14,.48,12.22,3.64,.17,.17,'#57eaff');
    for(const x of [12.8,14,15.2]){
      spire(x,.87,13.14,1.04,1.28,1.04,'#b5d3e1');
      for(const y of [.35,.83,1.42]) spire(x,y,13.14,1.1,.14,1.1,'#284761');
      spire(x,.84,13.14,1.12,.068,1.12,'#51edff');
      spire(x,1.58,13.14,1.06,.19,.64,'#e4f5ff');
      spire(x,1.73,13.14,.32,.16,.32,'#ffb352');
      box(x,.48,12.48,.16,.16,.56,'#87a4ba');
    }
  } else if(config.stage===7){
    // Dish, receiver and antenna mast on three blocked ridges.
    for(const [x,z] of [[2,2.5],[21.5,2.5],[19.5,12.5]]){
      spire(x,1,z,.92,.32,.71,'#233c55');
      spire(x,1.3,z,.36,.52,.24,'#728b9c');
      spire(x,1.68,z,.38,.5,1.9,'#c6dae6');
      spire(x,1.94,z,1.66,.055,1.72,'#719bac');
      spire(x,1.99,z,1.26,.045,1.32,'#acc8d8');
      spire(x,2.24,z,.08,.54,.05,'#293843');
      spire(x,2.53,z,.2,.15,.14,'#ffad48');
      for(const sign of [-1,1]){
        box(x+sign*.36,2.19,z,.05,.88,.05,'#edfaff').rotation.z=sign*.94;
        box(x+sign*.47,1.18,z,.36,.08,.26,'#63ebff');
      }
    }
  } else if(config.stage===6){
    // Grow lights, planter trays and tomato vines under a glazed barrel vault.
    const x=14,z=7;
    box(x,.13,z,4,.26,2,'#172f43');
    box(x,.29,z,3.95,.09,1.97,'#4ee7d9');
    for(const side of [-1,1]){
      box(x,.39,z+side*.45,3.88,.15,.79,'#214438');
      for(let i=0;i<8;i++){
        const u=x-1.72+i*.49,v=z+side*.46;
        spire(u,.61,v,.32,.36,.43,i%2?'#52b639':'#82cb31');
        spire(u,.82,v,.37,.28,.1,'#c2ea48');
        spire(u+.13,.76,v-.12,.16,.16,.13,'#ff5023');
      }
      box(x,.66,z+side*.94,4,.08,.07,'#9cefff');
    }
    const panes:Mesh[]=[];
    for(let i=0;i<8;i++){
      const angle=(i-3.5)*Math.PI/8;
      const y=.68+.91*Math.cos(angle),v=z+.91*Math.sin(angle);
      const pane=CreateBox('greenhouse-pane',{width:3.96,height:.015,depth:.37},scene);
      pane.position.set(x,y,v);
      pane.rotation.x=angle;
      panes.push(pane);
      for(let rib=0;rib<=4;rib++){
        box(x-1.96+rib*.98,y,v,.065,.065,.39,'#daf5ff').rotation.x=angle;
      }
    }
    box(x,1.61,z,4,.07,.09,'#84fff7');
    roof=Mesh.MergeMeshes(panes,true,true)!;
    const glass=new StandardMaterial('greenhouse-glass',scene);
    glass.diffuseColor.set(.24,.86,.94);
    glass.emissiveColor.set(.03,.28,.35);
    glass.alpha=.32;
    roof.material=glass;
    roof.isPickable=false;
    roof.freezeWorldMatrix();
  } else if(station){
    // Pressure vessels and observation bands along the quarantine perimeter.
    for(const [x,z] of [[1,1],[8,12.9],[17.4,12.85],[23,12.9]]){
      spire(x,.48,z,1.87,1.05,1.74,'#262d46');
      spire(x,1.24,z,1.67,.52,1.67,'#a7b4c9');
      spire(x,1.26,z,1.71,.18,1.71,'#61f4ff');
      spire(x,1.63,z,1.86,.3,1.19,'#e4edff');
      spire(x,1.82,z,1.13,.12,1.02,'#59647c');
      box(x,2.04,z,.075,.46,.075,'#18213f');
      box(x,2.29,z,.105,.09,.105,'#ff7733');
    }
    for(const [x,z] of [[3.5,6.9],[16.9,5.5],[21.5,4]]){
      box(x,.55,z,.96,1.23,1.78,'#39374f');
      box(x,1.21,z,.91,.18,1.72,'#db702c');
      for(const k of [-.64,0,.64]) box(x,1.32,z+k,.97,.07,.08,'#2b334e');
      box(x,1.33,z+.3,.28,.03,.08,'#e67cff');
    }
    for(let i=1;i<24;i+=2) box(i,.025,.04,1.18,.065,.085,'#c091ff');
  } else if(canyon){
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
  } else if((config.stage??1)<9){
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
  if(roof) mesh.onDisposeObservable.addOnce(()=>roof?.dispose(false,true));
  mesh.isPickable=false;
  mesh.freezeWorldMatrix();
  return mesh;
}
