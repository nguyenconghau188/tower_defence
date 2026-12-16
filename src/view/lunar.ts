import type {Scene} from '@babylonjs/core/scene';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {GameConfig} from '../sim/config';
import type {SimSnapshot} from '../sim/types';
import {convoy,convoyLeg} from '../sim/convoy';
import {createPath} from '../sim/path';
import {Plates} from './plates';
import {roadSurface} from './road';

export function lunarEscort(scene:Scene,config:GameConfig,metal:StandardMaterial){
  const path=createPath(config.path,config.bendRadius);
  const road=roadSurface(scene,path,true);
  road.isPickable=false;
  road.material=metal;
  const terrain=new Plates();
  const graphite='#253447',orange='#ff922e',ice='#7cf7ff',white='#e7e8ec';
  for(const {x,z} of config.grid.blockedCells){
    const seed=x*31+z*47;
    for(let i=0;i<4;i++){
      const a=i*2.4+seed,d=i===0?.8:.42;
      const h=d*(.47+.24*Math.sin(a)+.28);
      terrain.drum(x+.5+(i?.35:0)*Math.sin(a),h*.4,z+.5+(i?.32:0)*Math.cos(a),
        d,h,['#616774','#89929e','#454e64','#788696'][i],Math.cos(a)*.3,.41,6);
    }
  }
  // Illuminated landing beacon and pressure domes at the end of the road.
  const end=config.path.at(-1)!;
  for(const side of [-1,1]){
    const x=end.x,z=end.z+side;
    terrain.plate(x,.41,z,.68,.88,.52,graphite,0,.8);
    terrain.plate(x,.88,z,.55,.11,.39,ice);
    terrain.plate(x,.48,z,.72,.13,.57,orange);
    terrain.plate(x-.31,.53,z,.06,.56,.14,ice);
  }
  for(const [x,z] of [[22.6,12.69],[22.9,9.48]]){
    terrain.drum(x,.11,z,1.54,.29,graphite);
    terrain.drum(x,.35,z,1.34,.22,ice);
    terrain.drum(x,.56,z,1.4,.24,white,0,.74,16);
    terrain.drum(x,.745,z,1.05,.14,white,0,.35,16);
    terrain.drum(x,.85,z,.37,.08,orange);
  }
  // Mark the direction of travel even while the convoy is stopped.
  for(let d=1.7;d<path.length-1;d+=2.8){
    const {position:p,direction:v}=path.sample(d);
    for(const side of [-1,1]) for(let i=0;i<4;i++){
      const a=i*.06;
      terrain.plate(p.x-a*(v.x+side*v.z),.034,p.z-a*(v.z-side*v.x),.09,.01,.09,graphite);
    }
  }
  const landscape=terrain.mount('tranquility',null,metal);
  const vents=convoy.entries.map((distance,i)=>{
    const p=new Plates();
    p.drum(0,.044,0,1.49,.049,'#482c37',0,1,13);
    p.drum(0,.077,0,1.27,.03,'#ff5031',0,1,13);
    p.drum(0,.102,0,.99,.031,'#250e22');
    for(let j=0;j<10;j++){
      const a=j*Math.PI/5;
      p.drum(.72*Math.cos(a),.11,.72*Math.sin(a),.34,.16+.12*Math.cos(j*5),'#563645',0,.45,5);
    }
    const m=p.mount('lunar-fissure-'+i,null,metal);
    const {x,z}=path.sample(distance).position;
    m.position.set(x,0,z);
    return m;
  });
  const cars=[0,1,2].map(i=>{
    const p=new Plates();
    p.plate(0,.23,0,1.15,.24,.65,graphite);
    p.plate(0,.41,0,1.23,.25,.76,white,0,.92);
    p.plate(.34,.6,0,.51,.25,.68,'#187693',0,.78);
    p.plate(.34,.75,0,.49,.07,.59,white);
    p.plate(.34,.81,0,.11,.045,.45,orange);
    p.plate(-.24,.62,0,.65,.28,.63,i===1?orange:white);
    for(const x of [-.43,-.09]) p.plate(x,.78,0,.079,.05,.62,graphite);
    p.plate(-.24,.79,0,.21,.04,.32,i?graphite:orange);
    for(const s of [-1,1]){
      for(const x of [-.41,0,.41]){
        p.drum(x,.215,s*.382,.36,.158,'#121c29',Math.PI/2,1,12);
        p.drum(x,.215,s*.47,.19,.026,'#9fafc9',Math.PI/2);
      }
      p.plate(.605,.451,s*.235,.064,.11,.145,'#fff7ac');
      p.plate(-.6,.419,s*.24,.064,.12,.115,'#ff4833');
      p.plate(.42,.609,s*.32,.19,.14,.043,ice);
    }
    p.plate(-.48,.926,.2,.022,.42,.022,graphite);
    p.drum(-.48,1.141,.2,.081,.078,ice);
    return p.mount('lunar-rover-'+i,null,metal);
  });
  return {
    update(s:SimSnapshot,previous:SimSnapshot,alpha:number){
      const leg=convoyLeg(s.phase==='combat'?s.wave.current:s.wave.next??s.wave.current);
      vents.forEach((vent,i)=>vent.isVisible=i===leg && s.phase!=='won');
      const old=previous.convoyRear??convoy.start;
      const rear=old+((s.convoyRear??old)-old)*alpha;
      cars.forEach((m,i)=>{
        const {position,direction}=path.sample(Math.min(path.length,rear+i*convoy.spacing));
        m.position.set(position.x,.035,position.z);
        m.rotation.y=-Math.atan2(direction.z,direction.x);
      });
    },
    dispose(){for(const mesh of [landscape,road,...cars,...vents]) mesh.dispose();}
  };
}
