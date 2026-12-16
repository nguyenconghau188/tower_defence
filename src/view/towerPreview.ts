import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {Camera} from '@babylonjs/core/Cameras/camera';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Color4} from '@babylonjs/core/Maths/math.color';
import type {TowerDefinition} from '../sim/config';
import type {Level,TowerSnapshot} from '../sim/types';
import {towerFinish} from './towerFinish';
import {createTowerView} from './towerView';
import {frostSprays} from './frostSpray';

export function towerPreview(canvas:HTMLCanvasElement){
  const engine=new Engine(canvas,true,{alpha:true},true);
  const scene=new Scene(engine);
  scene.clearColor=new Color4(0,0,0,0);
  const camera=new FreeCamera('preview',new Vector3(0,4,-6),scene);
  camera.setTarget(Vector3.Zero());
  camera.mode=Camera.ORTHOGRAPHIC_CAMERA;
  const material=towerFinish(scene);
  const frost=frostSprays(scene);
  let rig:ReturnType<typeof createTowerView>|undefined;
  let spray:ReturnType<typeof frost.cast>|undefined;
  let angle=2.46,last=0;
  const resize=()=>{
    engine.resize();
    const aspect=engine.getRenderWidth()/Math.max(1,engine.getRenderHeight());
    const half=Math.max(.86,.89/aspect);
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
    spray?.snow.dispose();
    spray?.mesh.dispose();
    spray=undefined;
  }
  let start=0;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  engine.runRenderLoop(()=>{
    if(!rig) return;
    rig.root.rotation.y=angle;
    if(spray){
      spray.mesh.rotation.y=spray.snow.rotation.y=angle;
      spray.update(reduced.matches?.48:Math.min(1,((performance.now()-start)%1600)/1150));
    }
    scene.render();
  });
  function show(def:TowerDefinition,level:Level){
    reset();
    const tower:TowerSnapshot={id:1,level,towerType:def.type,position:{x:0,z:0},cell:{x:0,z:0},
      footprint:def.footprint,state:'ready',deployProgress:1,cooldownTicks:0,targetId:null,aimPoint:null};
    rig=createTowerView(scene,tower,material,material);
    rig.update(tower,0);
    rig.root.position.y=def.type==='tank'?-.23:-.34;
    if(def.type==='pulse'){
      spray=frost.cast(1,0,0,angle,1.15);
      spray.mesh.position.y=spray.snow.position.y=-.34;
      start=performance.now();
    }
    resize();
  }
  return {show,dispose(){
    observer.disconnect();
    engine.stopRenderLoop();
    canvas.onpointerdown=canvas.onpointermove=null;
    reset();frost.dispose();scene.dispose();engine.dispose();
  }};
}
