import {CreatePlane} from '@babylonjs/core/Meshes/Builders/planeBuilder';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Scene} from '@babylonjs/core/scene';
import type {GameConfig} from '../sim/config';
import type {SimSnapshot} from '../sim/types';
import {createPath} from '../sim/path';
import {Plates} from './plates';
import {roadSurface} from './road';

export function createShip(scene:Scene,config:GameConfig,metal:StandardMaterial){
  const deck=new Plates(),alarm=new Plates();
  const navy='#182b40',steel='#647d94',ice='#65f5ff',red='#ff352d';
  const beacon=new StandardMaterial('warning-lights',scene);
  const corridors=[config.path,config.secondaryPath!].map((path,index)=>{
    const route=createPath(path,config.bendRadius);
    const surface=roadSurface(scene,route,false,route.length-.64,true);
    surface.material=metal;
    surface.isPickable=false;
    for(let d=1.6;d<route.length-1;d+=3.25){
      const {position:p,direction:v}=route.sample(d);
      for(const sign of [-1,1]) for(let i=0;i<4;i++){
        const a=i*.055;
        deck.plate(p.x-a*(v.x+v.z*sign),.032,p.z-a*(v.z-v.x*sign),.08,.009,.08,'#f5fcff');
      }
    }
    const {x,z}=path[0],inward=index?-1:1;
    deck.plate(x-inward*.41,.68,z,.24,1.4,2.16,'#070f1c');
    for(const side of [-1,1]){
      deck.plate(x,.64,z+side*.98,.88,1.37,.44,steel,0,.78);
      deck.plate(x+inward*.36,.61,z+side*.92,.22,1.21,.24,navy);
      alarm.plate(x+inward*.48,.7,z+side*.92,.05,.91,.1,red);
      alarm.plate(x,1.4,z+side*.96,.45,.09,.23,red);
    }
    deck.plate(x,1.42,z,.64,.21,2.34,navy);
    alarm.plate(x,1.54,z,.15,.04,1.29,red);
    const doors=[-1,1].map(sign=>{
      const panel=new Plates();
      panel.plate(0,0,0,.15,1.32,.85,steel);
      panel.plate(inward*.09,0,0,.052,.99,.62,navy);
      panel.plate(inward*.135,0,-sign*.37,.04,1.23,.06,red);
      for(let n=0;n<4;n++) panel.plate(0,.68,(n-1.5)*.18,.18,.04,.095,'#ffaf45');
      const mesh=panel.mount('hatch-'+index+'-'+sign,null,metal);
      return {mesh,sign};
    });
    return {x,z,inward,doors,surface};
  });
  // Recessed corners leave the centers of the build tiles clear.
  for(let x=0;x<24;x++) for(let z=0;z<13;z++){
    deck.plate(x+.18,-.014,z+.1,.19,.009,.046,'#446079');
    deck.plate(x+.86,-.014,z+.88,.061,.009,.061,'#516f8e');
  }
  const vent=config.flight!.start;
  deck.drum(vent.x,.19,vent.z,1,.44,navy);
  deck.drum(vent.x,.434,vent.z,.94,.059,'#ffb53b');
  deck.drum(vent.x,.47,vent.z,.74,.035,'#101822');
  for(let i=-2;i<=2;i++) deck.plate(vent.x,.51,vent.z+.12*i,.57,.03,.061,'#ffe27a');
  // Cargo and recessed vents mark cells that cannot hold towers.
  for(const cell of config.grid.blockedCells){
    if(cell.z===11 && cell.x===0 || cell.z===13 || cell.x===12 && [5,7].includes(cell.z) || (cell.x===0 || cell.x===23) && [5,7].includes(cell.z)) continue;
    const x=cell.x+.5,z=cell.z+.5;
    deck.plate(x,.24,z,.91,.53,.88,navy);
    deck.plate(x,.54,z,.85,.1,.81,steel);
    for(const s of [-1,1]) deck.plate(x+s*.28,.61,z,.08,.045,.77,'#ed9440');
    for(let i=-2;i<=2;i++) deck.plate(x,.61,z+.115*i,.32,.04,.07,navy);
  }
  for(let i=0;i<24;i++){
    for(const z of [.06,13.02]){
      deck.plate(i+.5,.055,z,.98,.16,.14,steel);
      if(i%3===1) deck.plate(i+.5,.145,z,.63,.027,.077,ice);
    }
  }
  for(const x of [.06,23.94]) for(let i=0;i<14;i++){
    if(i===6) continue;
    deck.plate(x,.14,i+.5,.16,.34,.96,steel);
    if(i%3===0) alarm.plate(x,.32,i+.5,.09,.05,.55,red);
  }
  // A continuous viewport with ribs, sill lights and a view of Earth.
  const glass=CreatePlane('earth-window',{width:23.8,height:1.94},scene);
  glass.position.set(12,.82,13.62);
  glass.rotation.x=.65;
  glass.isPickable=false;
  const windowMat=new StandardMaterial('earthlight',scene);
  const sky=new Texture(new URL('../ui/docking.png',import.meta.url).href,scene);
  sky.vScale=.175;sky.vOffset=.014;
  windowMat.emissiveTexture=sky;
  windowMat.disableLighting=true;
  glass.material=windowMat;
  for(let i=0;i<=8;i++){
    deck.plate(.07+2.98*i,.82,13.55,.23,2.1,.24,navy,.65);
    deck.plate(.07+2.98*i,.83,13.4,.07,1.6,.07,steel,.65);
  }
  deck.plate(12,1.61,14.18,24,.18,.3,navy);
  deck.plate(12,.09,13.09,24,.12,.18,ice);
  const {x,z}=config.path.at(-1)!;
  for(const side of [-1,1]){
    deck.plate(x,.16,z+side*.96,.75,.38,.85,navy);
    deck.plate(x,.37,z+side*.99,.41,.065,.57,ice);
  }
  deck.drum(x,.13,z,1.92,.24,navy);
  deck.drum(x,.26,z,1.67,.08,ice);
  deck.drum(x,.36,z,1.52,.17,steel);
  deck.drum(x,.83,z,.96,.86,'#1fceff');
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    deck.drum(x+.59*Math.cos(a),.83,z+.59*Math.sin(a),.117,.98,navy);
  }
  deck.drum(x,1.33,z,1.46,.18,navy);
  deck.drum(x,1.44,z,1.19,.07,ice);
  deck.drum(x,1.51,z,.91,.11,steel);
  deck.drum(x,1.59,z,.63,.08,'#cfffff');
  const hull=deck.mount('reactor-deck',null,metal);
  const lamps=alarm.mount('alarm-strips',null,beacon);
  let breach:number|undefined;
  function update(s:SimSnapshot,time:number){
    const boss=s.enemies.find(e=>e.boss==='breaker');
    if(boss && breach===undefined) breach=boss.born??s.tick;
    const flashing=s.phase==='combat' ? .55+.45*Math.sin(time*.22) : .12;
    beacon.emissiveColor.set(flashing,.035,.01);
    for(const [index,c] of corridors.entries()){
      const broken=index===1 && breach!==undefined;
      const age=broken?Math.min(1,Math.max(0,(time-breach!)/17)):0;
      const waiting=index===1 && config.waves[s.wave.current-1]?.spawns[0].boss==='breaker';
      const open=s.phase==='combat' && !waiting ? Math.min(1,s.wave.elapsedTicks/9):0;
      for(const {mesh,sign} of c.doors){
        mesh.position.set(c.x+c.inward*age*1.18,.67+age*(1-age)*2-.53*age,c.z+sign*(.43+(broken?age*.88:open*.68)));
        mesh.rotation.z=c.inward*age*1.52;
        mesh.rotation.y=sign*age*.49;
      }
    }
  }
  return {update,dispose(){
    for(const c of corridors){c.surface.dispose();for(const d of c.doors)d.mesh.dispose();}
    hull.dispose();lamps.dispose();beacon.dispose();glass.dispose();sky.dispose();windowMat.dispose();
  }};
}
