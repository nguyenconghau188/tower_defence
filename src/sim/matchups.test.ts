import {it,expect} from 'vitest';
import {matchups,matchupFactor} from './matchups';
import {selectTarget} from './targeting';
import {allTowers} from '../data/towers';
import {fireWeapon} from './weapons';
import {damageEnemy,splashDamage} from './damage';
import type {EnemySnapshot,EnemyType} from './types';

const spawn=(enemyType:EnemyType,id=1):EnemySnapshot=>({
  id,enemyType,hp:1000,maxHp:1000,pathDistance:1,position:{x:1,z:0},direction:{x:1,z:0}
});

for(const t of allTowers) it(t.type+' has distinct strong and weak targets at every level',()=>{
  const profile=matchups[t.type];
  const air = t.type === 'gatling' || t.type === 'missile' || t.type === 'laser';
  expect(profile.air).toBe(air);
  expect(!!selectTarget([spawn('wasp')],{x:0,z:0},3,t.type)).toBe(air);
  expect(profile.strong.length).toBeGreaterThan(0);
  expect(profile.weak.length).toBeGreaterThan(0);
  expect(matchupFactor(t.type,'wasp')>0).toBe(profile.air);
  for(const {stats} of t.levels){
    for(const [type,factor] of [[profile.strong[0],1.35],[profile.weak[0],.75]] as const){
      const e=spawn(type);
      const attack=fireWeapon(2,3,{x:0,z:0},e,[e],{...stats,matchup:t.type},1);
      const hit=attack.kind==='instant'?attack.hits[0]:
        splashDamage([e],e.position,1,attack.projectile.damage,attack.projectile).survivors[0];
      expect(e.hp-hit.hp).toBeCloseTo(stats.damage*factor);
      if(stats.weapon?.kind==='cone') expect(hit.status?.burn?.damage).toBeCloseTo(stats.weapon.burn.damage*factor);
    }
  }
});
it('applies bonuses per splash victim after armour and preserves Gatling chip damage',()=>{
  const heavy={...spawn('armored'),armor:100};
  expect(damageEnemy(heavy,6,{matchup:'gatling',minDamage:1}).hp).toBe(999);
  const hits=splashDamage([heavy,spawn('runner',2)],heavy.position,2,40,{matchup:'tank',minDamageRatio:.1});
  expect(hits.survivors.map(e=>e.hp)).toEqual([994.6,970]);
});
