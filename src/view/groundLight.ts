import {convoy} from '../sim/convoy';
import {createPath} from '../sim/path';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import type { Scene } from '@babylonjs/core/scene';
import type { GameConfig } from '../sim/config';
import type { SimSnapshot } from '../sim/types';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';

export function groundLight(scene:Scene,config:GameConfig){
  const pixels=new Uint8Array(64*64*4);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const r=Math.hypot(x-31.5,y-31.5)/32;
    pixels[(y*64+x)*4+3]=Math.round(143*Math.max(0,1-r*r)**2);
  }
  const mat=new StandardMaterial('soft-shadow',scene);
  mat.disableLighting=true;
  mat.opacityTexture=RawTexture.CreateRGBATexture(pixels,64,64,scene,true,false);
  const ground=CreateGround('contact-shadow',{width:1,height:1},scene);
  ground.material=mat;ground.isPickable=false;ground.isVisible=false;
  const shadows:Mesh[]=[];
  const dome=CreateSphere('base-shield',{diameter:2.08,segments:14,slice:.5},scene);
  const shield=new StandardMaterial('shield',scene);
  shield.disableLighting=true;
  const road=config.stage===5?createPath(config.path,config.bendRadius):null;
  const base=config.path.at(-1)!;
  dome.position.set(base.x,.075,base.z);
  dome.isPickable=false;dome.material=shield;
  function update(snapshot:SimSnapshot,previous:SimSnapshot,time:number,alpha:number){
    const health=snapshot.baseDurability/config.baseDurability;
    shield.emissiveColor.set(1-health,.26+.62*health,.18+.82*health);
    shield.alpha=.26+.075*Math.sin(time*(health<.35?.44:.09));
    dome.scaling.set(1,.78+.58*health,1);
    dome.isVisible=!road && health>0;
    let n=0;
    function shadow(x:number,z:number,size:number){
      let m=shadows[n];
      if(!m){m=ground.clone('shadow-'+n,null,true);shadows.push(m);}
      m.isVisible=true;m.position.set(x-.09,.054,z+.075);m.scaling.set(size,1,size*.86);n++;
    }
    if(road && snapshot.convoyRear!==undefined){
      const old=previous.convoyRear??snapshot.convoyRear;
      for(let i=0;i<3;i++){
        const p=road.sample(Math.min(road.length,old+alpha*(snapshot.convoyRear-old)+i*convoy.spacing)).position;
        shadow(p.x,p.z,1.6);
      }
    }
    for(const cell of config.grid.blockedCells) shadow(cell.x+.5+config.grid.origin.x,cell.z+.5+config.grid.origin.z,1.67);
    for(const t of snapshot.towers) shadow(t.position.x,t.position.z,t.towerType==='tank'?1.69:1.19);
    const old=new Map(previous.enemies.map(e=>[e.id,e.position]));
    for(const enemy of snapshot.enemies){
      if(enemy.buried) continue;
      const p=enemy.position,q=old.get(enemy.id)??p;
      shadow(q.x+(p.x-q.x)*alpha,q.z+(p.z-q.z)*alpha,enemy.boss?2:enemy.enemyType==='wasp' ? .85 : 1.13);
    }
    for(let i=n;i<shadows.length;i++) shadows[i].isVisible=false;
  }
  return {update,dispose(){
    shadows.forEach(m=>m.dispose());ground.dispose();mat.opacityTexture?.dispose();mat.dispose();
    dome.dispose();shield.dispose();
  }};
}
