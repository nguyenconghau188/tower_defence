import {finish,towerTrim} from './towerFinish';
import { towerLayout } from './towerLayout';
import { Plates } from './plates';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Material } from '@babylonjs/core/Materials/material';
import type { Scene } from '@babylonjs/core/scene';
import type { TowerSnapshot } from '../sim/types';

const {rubber,graphite,steel,silver,edge,sensor}=finish;

export function createTankView(
  scene: Scene,
  id: number,
  armor: Material,
  dark: Material,
  surface: Material = armor,
  level: TowerSnapshot['level'] = 1,
) {
  const {paint:red,shade:crimson}=towerTrim(level);
  const root = new TransformNode(`tank-${id}`, scene);


  const tracks = new Plates();
  tracks.plate(0,.155,0,1.27,.23,1.42,graphite);
  for(const side of [-1,1]){
    const x=side*.62;
    // A continuous dark belt behind separate steel shoes keeps the gaps readable.
    tracks.plate(x,.17,0,.374,.296,1.68,rubber,0,.94);
    for(const end of [-1,1]){
      // Wrap the tread over the end wheels instead of leaving a flat black face.
      tracks.plate(x,.181,end*.821,.407,.085,.177,graphite,end*1.48);
      tracks.plate(x,.181,end*.866,.364,.024,.058,steel,end*1.48);
      tracks.plate(x,.072,end*.766,.396,.063,.141,graphite,end*2.42);
    }
    for(const z of [-.645,-.215,.215,.645]){
      tracks.wheel(x+side*.151,.166,z,.272,.084,graphite);
      tracks.wheel(x+side*.197,.166,z,.16,.022,steel);
    }
    for(let i=-4;i<=4;i++){
      const z=i*.19;
      const tilt=Math.sign(i)*Math.max(0,Math.abs(i)-3)*.32;
      const y=Math.abs(i)===4?.313:.352;
      tracks.plate(x,y,z,.416,.089,.153,graphite,tilt,.94);
      tracks.plate(x,y+.048,z,.369,.032,.061,steel,tilt);
      tracks.plate(x+side*.182,y-.052,z,.055,.124,.116,steel,tilt,.88);
    }
    tracks.plate(x-side*.106,.405,-.01,.141,.082,1.13,silver,0,.78);
    // Three overlapping skirts expose the road wheels below the armoured belt.
    for(const z of [-.433,0,.433]){
      tracks.plate(side*.814,.26,z,.065,.22,.406,steel,0,.78);
      tracks.plate(side*.851,.266,z,.022,.132,.335,graphite);
      tracks.plate(side*.864,.267,z,.013,.055,.241,z===0?red:silver);
    }
    tracks.plate(x-side*.106,.453,-.01,.077,.02,.93,red);
  }
  tracks.mount('track-'+id,root,surface);

  const deck = new Plates();
  const hull=[[-.38,-.79],[.38,-.79],[.59,-.57],[.59,.39],[.44,.74],[.23,.82],[-.23,.82],[-.44,.74],[-.59,.39],[-.59,-.57]];
  deck.panel(-.111,.22,hull,graphite,.97);
  deck.panel(-.008,.058,hull,crimson,.97);
  deck.panel(.05,.145,hull,silver,.88);
  deck.plate(0,.109,.55,.68,.071,.28,steel,.22,.91);
  deck.plate(0,.146,.571,.12,.036,.274,red,.22);
  for(const side of [-1,1]){
    deck.plate(side*.344,.112,.624,.193,.107,.127,graphite,.2);
    deck.plate(side*.344,.136,.691,.139,.059,.037,sensor,.2);
    for(const x of [.139,.201,.263]) deck.plate(side*x,.16,.546,.032,.035,.173,graphite,.22);
    deck.plate(side*.31,.08,-.61,.199,.062,.17,graphite);
    deck.plate(side*.31,.116,-.677,.15,.035,.047,red);
  }
  deck.drum(0,.13,0,.93,.114,graphite,0,1,16);
  deck.drum(0,.177,0,.844,.052,red,0,1,16);
  const body = deck.mount('body-'+id,root,surface);
  const turret = new TransformNode('turret-'+id,scene);
  turret.parent = body;
  const cap = new Plates();
  const outline=[[-.31,-.57],[.31,-.57],[.49,-.33],[.46,.13],[.25,.41],[-.25,.41],[-.46,.13],[-.49,-.33]];
  cap.panel(.254,.138,outline,steel,.965);
  cap.panel(.321,.076,outline,red,.95);
  cap.panel(.404,.158,outline,silver,.77);
  cap.plate(0,.477,-.095,.52,.078,.62,edge,0,.87);
  cap.plate(0,.52,-.1,.117,.024,.56,red);
  cap.drum(-.195,.525,-.221,.20,.055,graphite);
  cap.drum(-.195,.557,-.221,.147,.025,steel);
  cap.plate(.183,.527,.026,.128,.052,.202,graphite);
  cap.plate(.183,.554,.079,.091,.026,.065,sensor);
  cap.plate(0,.312,.312,level>=3 ? .597 : .404,.246,.254,graphite);
  for(const side of [-1,1]){
    for(const z of [-.33,-.25,-.17]) cap.plate(side*.31,.482,z,.106,.032,.043,graphite);
    if(level===4){
      cap.plate(side*.452,.478,-.234,.154,.213,.52,graphite,-.32,.8);
      cap.plate(side*.452,.582,-.271,.13,.068,.424,red,-.32);
      for(const y of [.48,.55]) cap.drum(side*.45,y,-.016,.086,.14,steel,Math.PI/2-.32);
      cap.plate(side*.451,.638,-.32,.075,.037,.135,sensor,-.32);
    }
  }
  cap.mount('turret-cap-'+id,turret,surface);

  const elevation = new TransformNode('elevation-'+id,scene);
  elevation.parent = turret;
  elevation.position.set(0,.315,.22);
  const tubes = new Plates();
  for (const x of towerLayout('tank',level).xs) {
    tubes.drum(x,0,-.07,.164,.62,steel,Math.PI/2);
    tubes.drum(x,0,-.169,.217,.234,silver,Math.PI/2);
    tubes.drum(x,0,-.052,.211,.05,red,Math.PI/2);
    tubes.drum(x,0,.182,.215,.167,graphite,Math.PI/2);
    tubes.drum(x,0,.226,.221,.055,red,Math.PI/2);
    tubes.drum(x,0,.097,.187,.047,silver,Math.PI/2);
    tubes.drum(x,0,.259,.204,.018,steel,Math.PI/2);
    tubes.drum(x,0,.268,.156,.032,rubber,Math.PI/2);
  }
  const barrel = tubes.mount('barrel-'+id,elevation,surface);
  // Compact sliding corners stay tucked against the track guards.
  const supports = [-1,1].flatMap(x => [-1,1].map(z => {
    const pad = new Plates();
    pad.plate(-x*.17,0,-z*.13,.271,.21,.266,graphite);
    return {mesh:pad.mount('pad-'+id+'-'+x+'-'+z,root,surface),x,z};
  }));

  let shotTick = -Infinity;
  return {
    root,
    body,
    turret,
    barrel,
    supports,
    shot(tick: number) { shotTick = tick; },
    update(tower: TowerSnapshot, time: number) {
      root.position.set(tower.position.x, 0, tower.position.z);
      const p = tower.deployProgress;
      body.position.y = 0.68 - 0.22 * p;
      for (const { mesh, x, z } of supports) {
        mesh.position.set(x * (0.45 + p * 0.4), 0.15, z * (0.4 + p * 0.4));
      }
      elevation.rotation.x = (1 - p) * 0.65;
      if (tower.aimPoint) {
        turret.rotation.y = Math.atan2(tower.aimPoint.x - tower.position.x, tower.aimPoint.z - tower.position.z);
      }
      const age = Math.max(0, time - shotTick);
      barrel.position.z = 0.48 - (age < 6 ? 0.22 * (1 - age / 6) : 0);
    },
    dispose() { root.dispose(false); },
  };
}
