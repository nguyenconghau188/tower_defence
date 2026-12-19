import {electricArcs} from './electricArcs';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {Color3} from '@babylonjs/core/Maths/math.color';
import {CreateCylinder} from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import {CreateSphere} from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {Scene} from '@babylonjs/core/scene';
import type {Material} from '@babylonjs/core/Materials/material';
import type {TowerSnapshot} from '../sim/types';
import type {createTowerView} from './towerView';
import {createRocket} from './rocket';
import {createFlameJet} from './flameJet';
import {frostSprays} from './frostSpray';

// Studio timings leave a short pause for inspecting the model between bursts.
// All shots stay in model space while the camera orbits the display.
export function previewFire(scene:Scene,rig:ReturnType<typeof createTowerView>,tower:TowerSnapshot,finish:Material){
  const type=tower.towerType;
  const baseY=type==='tank'?-.23:-.34;
  const root=new TransformNode('preview-fire',scene);
  const materials:StandardMaterial[]=[];
  function light(hex:string,alpha=1){
    const m=new StandardMaterial('preview-'+hex,scene);
    m.disableLighting=true;
    m.emissiveColor=Color3.FromHexString(hex);
    m.alpha=alpha;
    materials.push(m);
    return m;
  }
  rig.update(tower,0);
  rig.root.position.y=baseY;
  const tips=rig.tips();
  const frost=type==='pulse'?frostSprays(scene):undefined;
  const spray=frost?.cast(1,0,0,0,1.15);
  if(spray){
    spray.mesh.parent=spray.snow.parent=root;
    spray.mesh.position.y=spray.snow.position.y=baseY;
  }
  const jet=type==='flame'?createFlameJet(scene,tower.id):undefined;
  if(jet) jet.mesh.parent=root;

  const arcs=type==='railgun'?electricArcs(scene,tips[0],Array.from({length:10},(_,i)=>{
    const angle=i*Math.PI/5 + .12*Math.sin(i*7);
    const radius=.78+.13*Math.cos(i*2.4);
    return {x:radius*Math.sin(angle),z:radius*Math.cos(angle)};
  }),baseY+.06,true):undefined;
  if(arcs) arcs.mesh.parent=root;
  const laser=type==='laser',rocket=type==='missile',tank=type==='tank';
  const period=rocket?2100:tank?1850:1600;
  const accent=laser?'#ff429f':'#ff9a32';
  const shots=spray||jet||arcs?[]:tips.map((tip,i)=>{
    const socket=new TransformNode('preview-muzzle-'+i,scene);
    socket.parent=root;
    socket.position.copyFrom(tip);
    const flash=CreateSphere('preview-flash',{diameter:1,segments:8},scene);
    flash.parent=socket;
    flash.material=light(accent,.58);
    const core=tank?CreateSphere('preview-core',{diameter:1,segments:8},scene):CreateCylinder('preview-core',{diameter:1,height:1,tessellation:12},scene);
    core.rotation.x=Math.PI/2;
    core.parent=socket;
    core.material=light(laser?'#fff1fd':'#fff5b9');
    const layers=[core,...[.32,.16,.075].map(alpha=>{
      const halo=core.clone('preview-halo',socket);
      halo.material=light(accent,alpha);
      return halo;
    })];
    const missile=rocket?createRocket('preview-missile',finish):undefined;
    if(missile){
      missile.parent=socket;
      missile.scaling.setAll(.52);
    }
    return (age:number,origin:typeof tip)=>{
      socket.position.copyFrom(origin);
      const beam=laser;
      const progress=Math.min(1,age/(laser?1050:rocket?820:tank?380:155));
      const fade=Math.min(1,(1-progress)*5);
      const power=laser ? .88+.12*Math.cos(age*.04):Math.max(0,1-progress*2.6);
      flash.visibility=power*fade;
      flash.scaling.setAll(.08+(tank ? .19:.095)*flash.visibility);
      const length=beam ? .83*Math.min(1,progress*12) : tank ? .15 : .17;
      const width=laser ? .025 : tank ? .062 : .023;
      const distance=beam?0:progress*.83;
      const height=rocket ? .58*distance-.19*distance*distance:0;
      if(missile){
        missile.position.set(0,height,distance);
        missile.rotation.x=-Math.atan(.58-.38*distance);
        missile.visibility=fade;
      }
      for(const [index,part] of layers.entries()){
        const radius=width*(1+index*(tank ? .6:1.05));
        part.scaling.set(radius,length,radius);
        part.position.set(0,height,distance+length/2);
        if(missile){
          part.rotation.x=Math.PI/2+missile.rotation.x;
          part.position.set(0,height/2,distance/2);
          part.scaling.y=distance;
        }
        part.visibility=fade;
      }
    };
  });
  function update(elapsed:number){
    const cycle=elapsed%period;
    const age=type==='gatling' && cycle<940?cycle%185:cycle;
    if(arcs){arcs.update(elapsed*.03);return;}
    if(spray){spray.update(Math.min(1,cycle/1150));return;}
    if(jet){
      jet.mesh.isVisible=cycle<1080;
      if(jet.mesh.isVisible) jet.update(tower,tips[0],1.27,cycle*.03,Math.min(cycle,1080-cycle)*.03);
      return;
    }
    // Reconstruct recoil from the current shot age even after a skipped frame.
    const tick=age*.03;
    if(!laser && !rocket) rig.shot(0);
    rig.update(tower,tick);
    rig.root.position.y=baseY;
    const origins=rig.tips();
    shots.forEach((shot,i)=>shot(age,origins[i]));
  }
  return {update,dispose(){
    root.dispose();
    frost?.dispose();
    for(const m of materials) m.dispose();
  }};
}
