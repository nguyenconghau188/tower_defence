import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Boss, EnemyType } from '../sim/types';

type Species = EnemyType;
type Point = [number,number,number];
const morphs = {
  wasp: ['#25152e','#a45318','#fff59a',.81],
  swarm: ['#2a1029','#7a2145','#ffd365',.64],
  burrower: ['#352322','#ba632a','#ffe995',.82],
  flash: ['#311335','#ba265d','#fff36d',.52],
  runner: ['#092336','#086176','#bafffb',.68],
  beast: ['#2a102a','#8d1630','#ffbe62',1.02],
  armored: ['#161e30','#493646','#ffb833',1.12],
  regenerator: ['#101e30','#12604d','#c6ff56',.86],
  electricResistant: ['#1f113c','#472786','#8bf2ff',.88],
  splitter: ['#2d122f','#791655','#ffb1cd',.89],
} as const;

// Three shared geometry buffers per species: shell and two alternating leg groups.
export function buildBrood(scene:Scene,type:Species,material:StandardMaterial,boss?:Boss) {
  const [hide,shell,glow,scale]=morphs[type];
  const dark='#110d1b',bone='#ffdf9c';
  const groups:Mesh[][]=[[],[],[]];
  function paint(mesh:Mesh,hex:string,group=0) {
    const c=Color3.FromHexString(hex);
    const colors=new Float32Array(mesh.getTotalVertices()*4);
    for(let i=0;i<colors.length;i+=4) colors.set([c.r,c.g,c.b,1],i);
    mesh.setVerticesData('color',colors);
    groups[group].push(mesh);
    return mesh;
  }
  function oval(x:number,y:number,z:number,w:number,h:number,d:number,color:string,tilt=0) {
    const part=paint(CreateSphere('shell',{diameterX:w,diameterY:h,diameterZ:d,segments:3},scene),color);
    part.position.set(x,y,z);
    part.rotation.x=tilt;
  }
  function spine(a:Point,b:Point,r:number,tip:number,color:string,group=0) {
    const start=new Vector3(...a), end=new Vector3(...b), delta=end.subtract(start);
    const mesh=paint(CreateCylinder('spine',{diameterBottom:r,diameterTop:tip,height:delta.length(),tessellation:6},scene),color,group);
    mesh.position.copyFrom(start.add(end).scale(.5));
    mesh.rotationQuaternion=Quaternion.FromUnitVectorsToRef(Vector3.Up(),delta.normalize(),new Quaternion());
  }
  const heavy=type==='beast'||type==='armored';
  const width=heavy ? .70:type==='flash' ? .36:type==='runner' ? .40:.56;
  oval(0,.31,0,width,.40,.92,dark);
  oval(0,.34,.327,.458,.32,.40,hide,.27);
  for(let i=0;i<3;i++) {
    const z=-.31+i*.215;
    oval(0,.415,z,width*(i===1?1.08:.95),heavy ? .465:.315,.435,shell,-.28);
    oval(0,heavy ? .634:.563,z,.095,.05,.136,glow,-.28);
  }
  for (const s of [-1,1]) {
    if (type==='wasp') {
      const wing=s===1?1:2;
      for (const rear of [false,true]) {
        const part=paint(CreateSphere('wing',{diameterX:rear ? .59:.86,diameterY:.055,
          diameterZ:rear ? .225:.33,segments:4},scene),rear?'#49d2ee':'#87bed2',wing);
        part.position.set(s*(rear ? .42:.54),0,rear?-.18:.11);
        part.rotation.y=s*(rear ? .69:-.26);
      }
      spine([s*.08,.42,.39],[s*.26,.57,.69],.06,.014,hide);
      if(s===1) spine([0,.33,-.37],[0,.28,-.8],.22,.01,dark);
    } else for(let i=0;i<3;i++) {
      const group=1+((i+(s===1?1:0))%2);
      const z=(i-1)*.248;
      const knee:Point=[s*(width*.5+.125),.386,z*1.46];
      const ankle:Point=[s*(width*.5+.22),.09,z*1.85];
      spine([s*.12,.255,z],knee,heavy ? .18:.12,.10,hide,group);
      spine(knee,ankle,heavy ? .155:.108,.049,shell,group);
      spine(ankle,[ankle[0]+s*.025,.006,ankle[2]+.087],.069,.006,bone,group);
    }
    oval(s*.125,.394,.469,.119,.084,.099,'#ffed72');
    spine([s*.13,.26,.445],[s*.187,.206,.58],.118,.083,hide);
    spine([s*.187,.206,.58],[s*.064,.29,.682],.085,.005,bone);
    switch(type) {
      case 'burrower':
        spine([s*.18,.32,.28],[s*.36,.18,.67],.32,.09,'#e99947');
        spine([s*.38,.18,.64],[s*.15,.1,.76],.14,.025,bone);
        break;
      case 'flash':
        spine([s*.08,.55,.32],[s*.23,.55,-.27],.13,.03,glow);
        spine([s*.12,.40,-.18],[s*.29,.43,-.82],.16,.01,'#ff7646');
        break;
      case 'runner':
        spine([s*.12,.482,.094],[s*.30,.62,-.58],.157,.008,glow);
        spine([s*.108,.4,.385],[s*.26,.51,.745],.048,.004,hide);
        break;
      case 'beast':
        spine([s*.212,.34,.27],[s*.34,.496,.506],.219,.165,hide);
        spine([s*.34,.496,.506],[s*.244,.696,.749],.17,.008,bone);
        for(const z of [-.31,-.09,.13]) spine([s*.14,.538,z],[s*.268,.775,z-.172],.174,.007,glow);
        break;
      case 'armored':
        for(const z of [-.30,-.06,.18]) {
          oval(s*.218,.50,z,.422,.337,.377,hide,-.45);
          spine([s*.155,.628,z],[s*.41,.554,z-.141],.083,.019,glow);
        }
        if(s === 1) spine([0,.394,.375],[0,.574,.756],.255,.013,bone);
        break;
      case 'regenerator':
        for(const z of [-.277,.027,.27]) {
          spine([s*.092,.38,z],[s*.24,.647,z-.129],.10,.044,hide);
          oval(s*.24,.665,z-.129,.186,.234,.216,glow,-.47);
        }
        break;
      case 'electricResistant':
        for(const z of [-.35,-.125,.10]) {
          spine([s*.156,.407,z],[s*.372,.69,z-.11],.175,.081,shell);
          spine([s*.372,.69,z-.11],[s*.34,.86,z-.27],.09,.01,glow);
        }
        break;
      case 'splitter':
        oval(s*.238,.49,-.155,.424,.50,.621,hide);
        oval(s*.238,.568,-.152,.395,.414,.52,shell);
        for(const z of [-.282,-.066]) oval(s*.24,.749,z,.141,.102,.13,glow);
        break;
    }
  }
  if(boss==='scorpion'){
    for(const s of [-1,1]){
      spine([s*.24,.35,.25],[s*.62,.43,.72],.18,.21,'#a6502e');
      oval(s*.62,.44,.77,.34,.28,.49,'#b53326');
      for(const side of [-1,1]) spine([s*.62+side*.086,.45,.87],[s*.62+side*.05,.54,1.18],.13,.012,bone);
    }
    const tail:Point[]=[[0,.3,-.22],[0,.45,-.74],[0,.93,-.84],[0,1.27,-.58],[0,1.32,-.21],[0,1.08,.02]];
    tail.slice(1).forEach((pt,i)=>spine(tail[i],pt,.205-i*.015,i===4?.004:.148,i===4?'#ffc54c':'#ae4325'));
  }
  if(boss==='queen'){
    for(const s of [-1,0,1]) spine([s*.13,.47,.23],[s*.24,s===0?1:.87,.19],.14,.016,'#ffdb59');
    for(const z of [-.4,-.21,0]) oval(0,.376,z,.592,.38,.12,'#ffd85e');
  }
  if(boss==='guardian'){
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,x=Math.cos(a),z=Math.sin(a);
      spine([x*.21,.36,z*.26],[x*.43,.92,z*.45],.36,.12,'#206d96');
      spine([x*.43,.92,z*.45],[x*.46,1.13,z*.49],.14,0,'#80faff');
    }
    oval(0,.87,0,.52,.63,.52,'#8cfaff');
  }
  if(boss==='lord'){
    for(const s of [-1,1]){
      for(let i=0;i<4;i++) spine([s*.13,.49,.29-i*.176],[s*(.46+i*.045),1.01-i*.102,.18-i*.27],.21,.008,'#e86d38');
      spine([s*.25,.42,.32],[s*.45,.95,.86],.227,.014,'#ffda9e');
    }
    oval(0,.696,.06,.308,.24,.52,'#f53668');
  }
  return groups.map((parts,index)=>{
    const mesh=Mesh.MergeMeshes(parts,true,true)!;
    mesh.name='brood-'+type+'-'+index;
    mesh.material=material;
    mesh.isPickable=false;
    mesh.scaling.setAll(scale);
    mesh.setEnabled(false);
    return mesh;
  });
}
