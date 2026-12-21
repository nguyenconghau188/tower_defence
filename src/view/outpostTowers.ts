import {finish,towerTrim} from './towerFinish';
import { towerLayout } from './towerLayout';
import type { Material } from '@babylonjs/core/Materials/material';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { TowerSnapshot } from '../sim/types';
import { Plates } from './plates';

const {rubber:ink, graphite:iron, steel, silver, edge:white, sensor:ice}=finish;
const gold='#ffad45', horizontal=Math.PI/2;

function footing(p:Plates, color:string, level:number) {
  p.plate(0,.045,0,.96,.11,.96,ink);
  p.plate(0,.14,0,.86,.15,.86,steel,0,.81);
  // Recessed turntable, machined shoulder and illuminated locking ring.
  p.plate(0,.188,0,.87,.056,.87,iron);
  p.drum(0,.228,0,.81,.055,silver,0,1,16);
  p.drum(0,.262,0,.75,.046,ink,0,1,16);
  p.drum(0,.286,0,.68,.026,level===4?gold:ice,0,1,16);
  p.drum(0,.31,0,.64,.055,color);
  p.drum(0,.44,0,.64,.21,steel,0,.73);
  p.drum(0,.47,0,.573,.076,iron,0,1,12);
  p.drum(0,.525,0,.546,.042,ink,0,1,12);
  p.drum(0,.56,0,.56,.06,silver);
  for(const side of [-1,1]){
    p.plate(0,.114,side*.446,.35,.103,.037,ink);
    p.plate(0,.122,side*.468,.245,.033,.014,level===4?gold:ice);
    p.plate(side*.44,.117,0,.043,.112,.387,iron);
    for(const z of [-.09,0,.09]) p.plate(side*.466,.123,z,.022,.081,.042,silver);
  }
  for (const side of [-1,1]) {
    for (const z of [-.32,.32]) {
      p.plate(side*.33,.18,z,.21,.22,.27,steel,0,.76);
      p.plate(side*.33,.30,z,.164,.047,.157,silver);
      p.plate(side*.33,.327,z,.132,.026,.096,color);
      p.drum(side*.33,.345,z,.058,.019,ink,0,1,6);
      p.plate(side*.33,.177,z+Math.sign(z)*.113,.122,.115,.026,iron);
      p.plate(side*.33,.184,z+Math.sign(z)*.129,.094,.047,.018,silver);
    }
    for (let i=0;i<level;i++) p.plate((i-(level-1)*.5)*.12,.174,side*.398,.078,.07,.046,white);
  }
}

function buildAssembly(p:Plates, type:TowerSnapshot['towerType'], tier:number, level:TowerSnapshot['level']) {
  const {paint:color}=towerTrim(level);
  const sides=[-1,1];
  switch(type) {
    case 'missile': {
      const tilt=-.59;
      const layout=towerLayout(type,level);
      if(tier===1) {
        p.plate(0,.015,0,.73,.20,.42,iron);
        for(const side of sides) p.plate(side*.29,.105,-.058,.15,.23,.35,steel,tilt);
        for(const x of layout.xs) {
          p.plate(x,.18,0,.414,.42,.78,silver,tilt);
          p.plate(x,.28,-.095,.431,.36,.12,color,tilt);
          p.plate(x,.40,.316,.405,.393,.076,color,tilt);
          p.drum(x,.415,.352,.34,.078,iron,horizontal+tilt,1,12);
          p.drum(x,.434,.378,.293,.036,silver,horizontal+tilt,1,12);
          p.drum(x,.445,.394,.25,.024,ink,horizontal+tilt,1,12);
          p.drum(x,.456,.407,.188,.052,gold,horizontal+tilt,.42);
          for(const side of sides){
            p.plate(x+side*.155,.52,.126,.053,.041,.398,iron,tilt);
            p.plate(x+side*.155,.58,.168,.035,.025,.143,gold,tilt);
          }
          p.drum(x,layout.y+.038,layout.z+.05,.082,.022,white,horizontal+tilt,.45);
        }
      } else if(tier===2) {
        for(const x of layout.xs) {
          p.plate(x,.391,-.15,.34,.11,.46,steel,tilt);
          for(const k of [-1,0,1]) p.plate(x,.445+.06*k,-.185+.09*k,.27,.04,.054,color,tilt);
        }
        if(level===2) for(const side of sides) {
          p.plate(side*.266,.205,0,.13,.284,.54,steel,tilt);
          p.plate(side*.266,.338,-.09,.105,.044,.34,ice,tilt);
        }
      } else {
        p.plate(0,.42,-.16,.203,.31,.50,iron,tilt);
        p.plate(0,.565,-.26,.19,.09,.42,color,tilt);
        for(const x of [-.078,.078]) p.drum(x,.62,-.26,.037,.43,silver);
        p.plate(0,.82,-.26,.29,.065,.105,ice);
      }
      break;
    }
    case 'pulse': {
      const blue='#148af0', frost='#bcfbff', navy='#103453';
      const {y,z}=towerLayout('pulse',level);
      if(tier===1){
        // Recessed hexagonal ice core with a bright crown above a silver collar.
        p.drum(0,.045,-.04,.77,.2,iron,0,.86,12);
        p.drum(0,.122,-.04,.76,.075,color,0,1,12);
        p.drum(0,.193,-.04,.738,.08,silver,0,.88,12);
        p.drum(0,.245,-.088,.55,.09,navy,0,1,12);
        p.drum(0,.294,-.088,.49,.038,ice,0,1,12);
        p.drum(0,.326,-.088,.436,.055,steel,0,.91,12);
        p.drum(0,.396,-.088,.297,.095,blue,0,1.25,6);
        p.drum(0,.529,-.088,.371,.171,'#37cbff',0,.86,6);
        p.drum(0,.684,-.088,.319,.139,frost,0,.16,6);
        for(const side of sides){
          p.drum(side*.15,.41,-.16,.148,.29,blue,-.28,.8,6);
          p.drum(side*.15,.601,-.215,.119,.119,frost,-.28,.06,6);
          p.plate(side*.147,.321,.324,.053,.034,.17,ice);
        }
        // A short flared outlet with a cold slit facing along the local Z axis.
        p.plate(0,y,.31,.38,.245,.38,steel);
        p.plate(0,y,.432,.435,.288,.095,color);
        p.plate(0,y,z-.066,.5,.276,.123,silver);
        p.plate(0,y,z,.43,.206,.035,navy);
        p.plate(0,y,z+.02,.347,.095,.019,ice);
        for(const side of sides) p.plate(side*.105,y,z+.031,.023,.14,.02,steel);
      }else if(tier===2){
        for(const side of sides){
          const x=side*.335;
          p.drum(x,.19,-.044,.208,.48,steel,0,1,8);
          p.drum(x,.306,-.044,.218,.185,blue,0,1,8);
          p.drum(x,.38,-.044,.226,.063,color,0,1,8);
          p.drum(x,.45,-.044,.223,.082,silver,0,.76,8);
          p.drum(x,.498,-.044,.116,.021,ice,0,1,8);
        }
      }else{
        for(const side of sides){
          const x=side*.25;
          p.plate(x,.301,-.305,.156,.5,.176,silver,-.36,.8);
          p.plate(x,.463,-.367,.163,.078,.178,color,-.36);
          p.plate(x,.551,-.395,.103,.105,.104,ice,-.36,.54);
          p.plate(side*.252,y,.32,.097,.166,.31,iron);
          p.plate(side*.252,y+.088,.32,.061,.036,.243,ice);
        }
      }
      break;
    }
    case 'railgun':
      if(tier===1) {
        p.drum(0,.04,0,.68,.18,iron,0,.82,12);
        p.drum(0,.4,0,.22,.66,steel);
        for(let i=0;i<5;i++){
          p.drum(0,.16+i*.105,0,.47-i*.035,.056,i%2?ice:gold,0,1,16);
        }
        p.drum(0,.642,0,.403,.052,iron,0,1,16);
        p.drum(0,.71,0,.54,.106,silver,0,1,16);
        p.drum(0,.735,0,.55,.038,ice,0,1,16);
        p.drum(0,.764,0,.414,.025,ink,0,1,16);
        p.drum(0,.8,0,.36,.09,ice,0,.64,16);
        p.drum(0,.86,0,.16,.06,white);
      } else {
        for(const side of sides){
          const x=tier===2?side*.34:0,z=tier===3?side*.34:0;
          p.drum(x,.18,z,.13,.46,steel);
          p.drum(x,.39,z,.18,.09,color);
          p.drum(x,.47,z,.12,.08,ice);
          p.drum(x,.55,z,.075,.133,silver,0,.52);
          p.drum(x,.635,z,.09,.05,ice);
        }
      }
      break;
    case 'flame':
      if(tier===1) {
        p.plate(0,.09,-.075,.57,.313,.62,iron);
        p.plate(0,.256,.054,.244,.081,.29,steel,.21);
        p.plate(0,.30,.064,.141,.043,.14,gold,.21);
        p.drum(0,.11,.34,.227,.61,steel,horizontal);
        p.drum(0,.11,.635,.373,.32,ink,horizontal,.74);
        for(const z of [.535,.666,.778]) p.drum(0,.11,z,.374-(z-.535)*.31,.051,color,horizontal);
        p.drum(0,.11,.806,.241,.026,iron,horizontal);
        p.drum(0,.11,.824,.173,.018,'#ff7417',horizontal);
        p.drum(0,.11,.835,.096,.012,'#fff296',horizontal);
        for(const side of sides){
          p.drum(side*.116,.174,.385,.057,.301,gold,horizontal);
          p.plate(side*.26,.146,-.06,.095,.317,.065,iron);
          p.plate(side*.26,.159,-.023,.043,.215,.028,'#ff8c20');
        }
        for(const side of sides) {
          const x=side*.26;
          p.drum(x,.14,-.22,.335,.52,silver,0,1,12);
          for(const y of [-.07,.32]) p.drum(x,y,-.22,.355,.069,color);
          p.drum(x,.43,-.22,.30,.09,steel,0,.64);
          p.drum(x,.51,-.22,.156,.095,iron);
          p.drum(x,.555,-.22,.113,.036,gold);
          p.drum(x,.579,-.22,.057,.019,'#fff296');
        }
      } else if(tier===2) {
        for(const x of sides) {
          p.plate(x*.22,.17,.208,.153,.34,.42,steel,.3);
          p.plate(x*.22,.347,.245,.107,.04,.31,color,.3);
        }
      } else {
        p.plate(0,.32,-.13,.206,.176,.595,iron);
        for(const z of [-.30,-.12,.06]) p.plate(0,.42,z,.18,.05,.099,gold);
        for(const x of sides) p.drum(x*.206,.11,.546,.134,.32,color,horizontal,.7);
      }
      break;
    case 'lance':
      if(tier===1){
        p.plate(0,.12,-.17,.62,.4,.63,iron);
        p.plate(0,.16,.5,.085,.09,.95,'#b6ff55');
        for(const side of sides){
          p.plate(side*.16,.16,.41,.15,.25,1.16,silver);
          p.plate(side*.16,.3,.41,.07,.04,1.02,'#9ae340');
          p.plate(side*.16,.16,.86,.19,.31,.14,ink);
          p.plate(side*.32,.14,-.16,.12,.42,.46,color);
        }
      }else if(tier===2){
        for(const z of [.16,.38,.6]) p.plate(0,.16,z,.55,.31,.066,steel);
      }else{
        for(const side of sides){
          p.drum(side*.32,.36,-.12,.225,.53,iron,horizontal);
          p.drum(side*.32,.36,.16,.17,.055,'#b6ff55',horizontal);
        }
      }
      break;
    case 'laser':
      if(tier===1) {
        p.plate(0,.075,-.12,.52,.31,.63,iron);
        p.plate(0,.14,-.328,.358,.357,.229,steel);
        p.plate(0,.16,-.451,.29,.24,.057,ink);
        for(const y of [.11,.21]) p.plate(0,y,-.49,.206,.046,.035,color);
        p.drum(0,.15,.16,.448,.62,silver,horizontal);
        for(const z of [.014,.235,.43]) p.drum(0,.15,z,.49,.073,ink,horizontal);
        p.drum(0,.15,.51,.41,.12,color,horizontal,.83);
        for(const z of [.105,.337,.543]) p.drum(0,.15,z,z>.5?.417:.467,.038,'#ff47a2',horizontal,1,16);
        p.drum(0,.15,.575,.36,.04,ink,horizontal);
        p.drum(0,.15,.61,.31,.135,'#ff65b9',horizontal,.61,8);
        p.drum(0,.15,.69,.175,.077,white,horizontal,.45);
        p.plate(0,.397,.105,.14,.05,.52,color);
        p.plate(0,.427,.105,.083,.025,.405,ink);
        p.plate(0,.443,.119,.042,.014,.302,'#ff72cc');
        for(const side of sides) for(const z of [-.34,-.20,-.06]) {
          p.plate(side*.288,.17,z,.205,.45,.081,silver,-.39,.64);
        }
      } else if(tier===2) {
        for(const x of sides) {
          p.plate(x*.29,.164,.28,.139,.24,.59,iron,-.24);
          p.plate(x*.29,.29,.26,.094,.035,.54,color,-.24);
        }
      } else {
        for(const x of sides) {
          p.drum(x*.178,.416,-.18,.179,.509,silver,horizontal);
          p.drum(x*.178,.416,-.39,.207,.13,color,horizontal);
          p.drum(x*.178,.416,.07,.194,.109,silver,horizontal);
        }
        p.plate(0,.47,-.28,.081,.37,.125,steel,-.47);
      }
      break;
    case 'tank':
      for(const side of sides) {
        if(tier===2) {
          p.plate(side*.462,.317,-.086,.163,.21,.62,iron,0,.84);
          p.plate(side*.459,.422,-.086,.151,.072,.56,silver,0,.74);
          p.plate(side*.47,.46,-.089,.082,.029,.41,color);
        } else {
          p.plate(side*.316,.46,-.23,.128,.139,.41,steel,0,.87);
          p.plate(side*.316,.536,-.235,.096,.035,.328,color);
        }
      }
      break;
  }
}

// Elite hardware is baked into the last moving assembly, keeping the draw count fixed.
function eliteKit(p:Plates,type:TowerSnapshot['towerType']){
  const {paint, lamp}=towerTrim(4);
  for(const s of [-1,1]){
    switch(type){
      case 'missile':
        p.plate(s*.474,.233,-.033,.11,.373,.731,iron,-.59);
        p.plate(s*.48,.4,-.12,.095,.143,.582,paint,-.59);
        p.plate(s*.48,.482,-.157,.059,.055,.38,lamp,-.59);
        break;
      case 'pulse':
        p.drum(s*.248,.564,-.165,.163,.396,'#148af0',-.38,.72,6);
        p.drum(s*.248,.816,-.265,.117,.147,'#bcfbff',-.38,.05,6);
        p.drum(s*.248,.511,-.145,.18,.068,paint,-.38);
        break;
      case 'railgun':
        for(const z of [-1,1]){
          p.drum(s*.237,.282,z*.237,.082,.574,iron);
          p.drum(s*.237,.557,z*.237,.14,.079,paint);
          p.drum(s*.237,.668,z*.237,.056,.17,ice,0,.33);
        }
        break;
      case 'flame':
        p.drum(s*.243,.179,.436,.152,.453,iron,horizontal);
        p.drum(s*.243,.179,.651,.163,.103,paint,horizontal);
        p.drum(s*.243,.179,.707,.103,.026,lamp,horizontal);
        p.plate(s*.241,.266,.454,.075,.041,.235,gold);
        break;
      case 'laser':
        p.plate(s*.289,.178,.516,.094,.147,.425,silver,.24,.65);
        p.plate(s*.289,.258,.499,.075,.041,.353,paint,.24);
        p.drum(s*.289,.14,.719,.108,.052,'#ff65b9',horizontal,.57);
        break;
    }
  }
}

export function createOutpostTower(tower:TowerSnapshot, root:TransformNode, modules:TransformNode, surface:Material) {
  const {towerType:type,id,level}=tower;
  if(type!=='tank') {
    const base=new Plates();
    footing(base,towerTrim(level).paint,level);
    base.mount('foundation-'+id,root,surface);
  }
  for(let tier=type==='tank'?2:1;tier<=Math.min(3,level);tier++) {
    const assembly=new Plates();
    buildAssembly(assembly,type,tier,level);
    if(level===4 && tier===3) eliteKit(assembly,type);
    const name = type === 'tank' ? (tier === 2 ? 'reactive-armor' : 'auxiliary-launcher') : type;
    assembly.mount(name+'-'+id+'-tier-'+tier,modules,surface);
  }
}
