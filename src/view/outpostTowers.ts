import { towerLayout } from './towerLayout';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { TowerSnapshot } from '../sim/types';
import { Plates } from './plates';

const ink='#0a1525', iron='#29394d', steel='#607992', silver='#c1d4e2', white='#eefaff';
const gold='#ffb330', ice='#4ef5ff', horizontal=Math.PI/2;
const trim = {
  gatling:gold, tank:'#23deb6', missile:'#ff493d', pulse:ice,
  railgun:'#478bff', flame:'#ff7619', laser:'#f541a9'
};

function footing(p:Plates, color:string, level:number) {
  p.plate(0,.045,0,.96,.11,.96,ink);
  p.plate(0,.14,0,.86,.15,.86,steel,0,.81);
  p.drum(0,.235,0,.72,.10,ink);
  p.drum(0,.31,0,.64,.055,color);
  p.drum(0,.44,0,.64,.21,iron,0,.73);
  p.drum(0,.56,0,.56,.06,silver);
  for (const side of [-1,1]) {
    for (const z of [-.32,.32]) {
      p.plate(side*.33,.18,z,.21,.22,.27,iron,0,.76);
      p.plate(side*.33,.30,z,.15,.04,.14,steel);
      p.plate(side*.33,.323,z,.115,.015,.07,gold);
    }
    for (let i=0;i<level;i++) p.plate((i-(level-1)*.5)*.12,.174,side*.398,.078,.07,.046,white);
  }
}

function buildAssembly(p:Plates, type:TowerSnapshot['towerType'], tier:number, level:TowerSnapshot['level']) {
  const color=trim[type];
  const sides=[-1,1];
  switch(type) {
    case 'missile': {
      const tilt=-.59;
      const layout=towerLayout(type,level);
      if(tier===1) {
        p.plate(0,.015,0,.73,.20,.42,iron);
        for(const side of sides) p.plate(side*.29,.105,-.058,.15,.23,.35,steel,tilt);
        for(const x of layout.xs) {
          p.plate(x,.18,0,.414,.42,.78,color,tilt);
          p.plate(x,.28,-.095,.421,.27,.23,silver,tilt);
          p.plate(x,.40,.316,.385,.373,.07,iron,tilt);
          p.drum(x,.415,.352,.305,.08,ink,horizontal+tilt);
          p.drum(x,layout.y,layout.z,.184,.063,gold,horizontal+tilt,.42);
        }
      } else if(tier===2) {
        for(const x of layout.xs) {
          p.plate(x,.391,-.15,.34,.11,.46,iron,tilt);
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
      const crystal=(x:number,z:number,y:number,d:number,h:number)=>{
        p.drum(x,y+h*.32,z,d,h*.64,ice,0,.86,6);
        p.drum(x,y+h*.82,z,d*.86,h*.36,white,0,.025,6);
      };
      if(tier===1) {
        p.drum(0,.07,0,.77,.23,iron,0,.82,8);
        p.drum(0,.202,0,.68,.071,silver,0,.87,8);
        p.drum(0,.253,0,.52,.062,'#188adc',0,1,8);
        crystal(0,0,.27,.36,.72);
      } else {
        for(const s of sides) {
          if(tier===2) crystal(.26*s,.035,.18,.193,.49);
          else crystal(0,s*.246,.19,.18,.38);
        }
      }
      break;
    }
    case 'railgun':
      if(tier===1) {
        p.plate(0,.11,-.13,.62,.35,.62,iron,0,.85);
        p.plate(0,.31,-.19,.32,.08,.39,color);
        for(const side of sides) {
          const x=side*.174;
          p.plate(x,.14,.30,.173,.22,.84,steel);
          p.plate(x,.255,.33,.124,.037,.72,ink);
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
          p.drum(x,.14,-.22,.335,.52,color,0,1,12);
          for(const y of [-.07,.32]) p.drum(x,y,-.22,.355,.069,iron);
          p.drum(x,.43,-.22,.30,.09,silver,0,.64);
          p.drum(x,.51,-.22,.148,.095,ink);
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
        p.drum(0,.15,.61,.31,.135,'#ffabe1',horizontal,.61,8);
        p.drum(0,.15,.69,.175,.077,white,horizontal,.45);
        p.plate(0,.397,.105,.14,.05,.52,color);
        for(const side of sides) for(const z of [-.34,-.20,-.06]) {
          p.plate(side*.288,.17,z,.205,.45,.081,steel,-.39,.64);
        }
      } else if(tier===2) {
        for(const x of sides) {
          p.plate(x*.29,.164,.28,.139,.24,.59,iron,-.24);
          p.plate(x*.29,.29,.26,.094,.035,.54,color,-.24);
        }
      } else {
        for(const x of sides) {
          p.drum(x*.178,.416,-.18,.179,.509,color,horizontal);
          p.drum(x*.178,.416,-.39,.207,.13,ink,horizontal);
          p.drum(x*.178,.416,.07,.194,.109,silver,horizontal);
        }
        p.plate(0,.47,-.28,.081,.37,.125,steel,-.47);
      }
      break;
    case 'tank':
      for(const side of sides) {
        if(tier===2) {
          p.plate(side*.43,.285,-.09,.15,.205,.665,silver,0,.78);
        } else {
          p.plate(side*.318,.406,-.155,.118,.074,.48,color);
        }
      }
      break;
  }
}

export function createOutpostTower(tower:TowerSnapshot, root:TransformNode, modules:TransformNode, surface:StandardMaterial) {
  const {towerType:type,id,level}=tower;
  if(type!=='tank') {
    const base=new Plates();
    footing(base,trim[type],level);
    base.mount('foundation-'+id,root,surface);
  }
  for(let tier=type==='tank'?2:1;tier<=level;tier++) {
    const assembly=new Plates();
    buildAssembly(assembly,type,tier,level);
    const name = type === 'tank' ? (tier === 2 ? 'reactive-armor' : 'auxiliary-launcher') : type;
    assembly.mount(name+'-'+id+'-tier-'+tier,modules,surface);
  }
}
