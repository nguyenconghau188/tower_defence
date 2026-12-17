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
  p.drum(0,.235,0,.72,.10,ink);
  p.drum(0,.31,0,.64,.055,color);
  p.drum(0,.44,0,.64,.21,steel,0,.73);
  p.drum(0,.56,0,.56,.06,silver);
  for (const side of [-1,1]) {
    for (const z of [-.32,.32]) {
      p.plate(side*.33,.18,z,.21,.22,.27,steel,0,.76);
      p.plate(side*.33,.30,z,.15,.04,.14,steel);
      p.plate(side*.33,.323,z,.132,.021,.084,color);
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
          p.drum(x,.415,.352,.305,.08,ink,horizontal+tilt);
          p.drum(x,layout.y,layout.z,.184,.063,gold,horizontal+tilt,.42);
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
        p.plate(0,.11,-.13,.62,.35,.62,steel,0,.85);
        p.plate(0,.31,-.19,.32,.08,.39,color);
        for(const side of sides) {
          const x=side*.174;
          p.plate(x,.14,.30,.173,.22,.84,steel);
          p.plate(x,.255,.33,.124,.037,.72,silver);
          p.plate(x,.281,.33,.055,.028,.66,ice);
          p.plate(x,.145,.654,.21,.253,.18,color);
          p.plate(x,.14,.751,.117,.115,.024,white);
          p.plate(side*.32,.13,-.16,.163,.29,.49,silver,-.16);
        }
      } else {
        for (const side of sides) for (const i of [0,1,2]) {
          const z=(tier===2?-.34:.128)+i*.132;
          p.plate(side*.306,.193,z,.22,.37,.096,iron);
          p.plate(side*.306,.39,z,.18,.046,.084,color);
        }
        if(tier===3) p.plate(0,.32,.49,.56,.10,.14,silver);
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
        p.drum(0,.11,.81,.17,.04,gold,horizontal);
        for(const side of sides) {
          const x=side*.26;
          p.drum(x,.14,-.22,.335,.52,silver,0,1,12);
          for(const y of [-.07,.32]) p.drum(x,y,-.22,.355,.069,color);
          p.drum(x,.43,-.22,.30,.09,steel,0,.64);
          p.drum(x,.51,-.22,.148,.095,gold);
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
    case 'laser':
      if(tier===1) {
        p.plate(0,.075,-.12,.52,.31,.63,iron);
        p.plate(0,.14,-.328,.358,.357,.229,steel);
        p.plate(0,.16,-.451,.29,.24,.057,ink);
        for(const y of [.11,.21]) p.plate(0,y,-.49,.206,.046,.035,color);
        p.drum(0,.15,.16,.448,.62,silver,horizontal);
        for(const z of [.014,.235,.43]) p.drum(0,.15,z,.49,.073,ink,horizontal);
        p.drum(0,.15,.51,.41,.12,color,horizontal,.83);
        p.drum(0,.15,.61,.31,.135,'#ff65b9',horizontal,.61,8);
        p.drum(0,.15,.69,.175,.077,white,horizontal,.45);
        p.plate(0,.397,.105,.14,.05,.52,color);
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

export function createOutpostTower(tower:TowerSnapshot, root:TransformNode, modules:TransformNode, surface:Material) {
  const {towerType:type,id,level}=tower;
  if(type!=='tank') {
    const base=new Plates();
    footing(base,towerTrim(level).paint,level);
    if(tower.rail) base.drum(0,.596,0,1.27,.115,steel,0,1,12);
    base.mount('foundation-'+id,root,surface);
  }
  for(let tier=type==='tank'?2:1;tier<=Math.min(3,level);tier++) {
    const assembly=new Plates();
    buildAssembly(assembly,type,tier,level);
    const name = type === 'tank' ? (tier === 2 ? 'reactive-armor' : 'auxiliary-launcher') : type;
    assembly.mount(name+'-'+id+'-tier-'+tier,modules,surface);
  }
}
