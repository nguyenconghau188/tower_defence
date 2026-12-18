import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {Camera} from '@babylonjs/core/Cameras/camera';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Color4} from '@babylonjs/core/Maths/math.color';
import type {TowerDefinition} from '../sim/config';
import type {Level,TowerSnapshot} from '../sim/types';
import {studioShadow,towerFinish} from './towerFinish';
import {createTowerView} from './towerView';
import {previewFire} from './previewFire';

export function towerPreview(canvas:HTMLCanvasElement, electricSound?:()=>void){
  const engine=new Engine(canvas,true,{alpha:true},true);
  const scene=new Scene(engine);
  scene.clearColor=new Color4(0,0,0,0);
  const camera=new FreeCamera('preview',new Vector3(0,4,-6),scene);
  camera.setTarget(Vector3.Zero());
  camera.mode=Camera.ORTHOGRAPHIC_CAMERA;
  const material=towerFinish(scene);
  const shadow=studioShadow(scene);
  const target=new Vector3(0,0,.19);
  let rig:ReturnType<typeof createTowerView>|undefined;
  let fire:ReturnType<typeof previewFire>|undefined;
  let angle=2.46,last=0;
  const resize=()=>{
    engine.resize();
    const aspect=engine.getRenderWidth()/Math.max(1,engine.getRenderHeight());
    const half=Math.max(.93,1.09/aspect);
    camera.orthoLeft=-half*aspect;
    camera.orthoRight=half*aspect;
    camera.orthoTop=half;
    camera.orthoBottom=-half;
  };
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);last=e.clientX;};
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId)) return;
    angle-=(e.clientX-last)*.014;
    last=e.clientX;
  };
  function reset(){
    rig?.dispose();
    fire?.dispose();
    fire=undefined;
  }
  let start=0;
  engine.runRenderLoop(()=>{
    if(!rig) return;
    camera.position.set(6*Math.sin(angle),4,target.z-6*Math.cos(angle));
    camera.setTarget(target);
    fire?.update(performance.now()-start);
    if(rig.towerType==='railgun') electricSound?.();
    scene.render();
  });
  function show(def:TowerDefinition,level:Level){
    reset();
    const tower:TowerSnapshot={id:1,level,towerType:def.type,position:{x:0,z:0},cell:{x:0,z:0},
      footprint:def.footprint,state:'ready',deployProgress:1,cooldownTicks:0,targetId:null,aimPoint:null};
    rig=createTowerView(scene,tower,material,material);
    fire=previewFire(scene,rig,tower,material);
    shadow.position.y=rig.root.position.y-.01;
    shadow.scaling.setAll(def.type==='tank'?1.04:.82);
    start=performance.now();
    resize();
  }
  return {show,dispose(){
    observer.disconnect();
    engine.stopRenderLoop();
    canvas.onpointerdown=canvas.onpointermove=null;
    reset();scene.dispose();engine.dispose();
  }};
}
