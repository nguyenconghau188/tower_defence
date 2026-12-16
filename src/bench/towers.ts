import {languagePicker,localize} from '../ui/language';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { allTowers } from '../data/towers';
import { createTowerView } from '../view/towerView';
import type { TowerSnapshot } from '../sim/types';

const gallery=document.querySelector('main')!;
gallery.querySelector('header a')!.before(languagePicker());
const stopLanguage=localize(gallery,'Tiền đồn khai khoáng · Kho tháp');
if(import.meta.hot) import.meta.hot.dispose(stopLanguage);

const canvas=document.querySelector('canvas')!;
const engine=new Engine(canvas,true,{alpha:true},true);
const scene=new Scene(engine);
scene.clearColor=new Color4(0,0,0,0);
const light=new HemisphericLight('sky',new Vector3(.4,1,-.3),scene);
light.intensity=1.15;
const camera=new FreeCamera('viewer',new Vector3(0,16,-20),scene);
camera.setTarget(Vector3.Zero());
camera.mode=Camera.ORTHOGRAPHIC_CAMERA;
camera.orthoTop=3.5; camera.orthoBottom=-3.5;
camera.orthoLeft=-7; camera.orthoRight=7;
const surface=new StandardMaterial('surface',scene);
surface.emissiveColor=Color3.FromHexString('#1a1d24');
surface.specularColor.set(.16,.16,.2);
const rigs: ReturnType<typeof createTowerView>['root'][]=[];
for(const [i,def] of allTowers.entries()) for(const level of [1,2,3] as const) {
  const scale=def.type==='tank' ? .78 : 1.12;
  const position={x:2*(i-3),z:((2-level)*7/3-.49)*Math.hypot(16,20)/16};
  const snapshot:TowerSnapshot={id:i*3+level,level,towerType:def.type,position,cell:{x:0,z:0},
    footprint:def.footprint,state:'ready',deployProgress:1,cooldownTicks:0,targetId:null,aimPoint:null};
  const rig=createTowerView(scene,snapshot,surface,surface);
  rig.root.scaling.scaleInPlace(scale);
  rig.update(snapshot,0);
  rigs.push(rig.root);
}
const draw=(angle:number)=>{
  for(const root of rigs) root.rotation.y=angle;
  scene.render();
};
const initial=2.48;
let angle=initial,last=0;
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);last=e.clientX;};
canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId)) return;
  angle-=(e.clientX-last)*.015;
  last=e.clientX;
  draw(angle);
};
document.querySelector('button')!.onclick=()=>draw(angle=initial);
window.onresize=()=>{engine.resize();draw(angle);};
scene.executeWhenReady(()=>draw(angle));
