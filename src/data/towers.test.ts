import {levels} from './campaign';
import { specialize } from '../sim/tactics';
import { expect, it } from 'vitest';
import { validateConfig } from '../sim/config';
import { prototypeConfig } from './prototype';
import { coreTowers, allTowers } from './towers';
import { coreEnemies, allEnemies } from './enemies';

it('validates exactly eight distinct level-1 tower roles', () => {
  expect(allTowers.map(t => t.type)).toEqual(['gatling', 'tank', 'missile', 'pulse', 'railgun', 'flame', 'laser', 'lance']);
  expect(new Set(allTowers.map(t => t.levels[0].stats.weapon.kind)).size).toBe(8);
  expect(allTowers.every(t => t.levels.length === 3)).toBe(true);
  expect(() => validateConfig({ ...prototypeConfig, towers: allTowers, enemies: allEnemies })).not.toThrow();
});

it('defines exactly four distinct level-1 core weapon roles without changing prototype', () => {
  expect(coreTowers.map(t => t.type)).toEqual(['gatling', 'tank', 'missile', 'pulse']);
  expect(coreTowers.map(t => t.levels[0].stats.weapon.kind)).toEqual(['direct', 'shell', 'homing', 'pulse']);
  expect(() => validateConfig({ ...prototypeConfig, towers: coreTowers, enemies: coreEnemies })).not.toThrow();
  expect(coreTowers.every(t => t.levels.length === 1 && t.levels[0].level === 1)).toBe(true);
  expect(prototypeConfig.towers[0].levels[0].stats).not.toHaveProperty('weapon');
  expect(prototypeConfig.enemies).toHaveLength(1);
});

it('limits base range, both level gains and the optional reach bonus',()=>{
  const original={gatling:4,tank:5,missile:6,pulse:3,flame:2.5,laser:4.5,lance:5.8/.9};
  for(const tower of allTowers){
    for(const level of tower.levels){
      const step=level.level-1;
      const expected=tower.type==='railgun'?2+.14*step
        :(original[tower.type]*.9+.2*step)*(tower.type==='laser'?.7:1);
      expect(level.stats.range).toBeCloseTo(expected,5);
    }
    const stats=tower.levels[2].stats;
    const bonus=tower.type==='railgun' ? 1 : tower.type==='laser' ? .35 : ['gatling','pulse','lance'].includes(tower.type) ? .5 : 0;
    expect(specialize(stats,tower.type,'reach').range).toBeCloseTo(stats.range+bonus);
    expect(specialize(stats,tower.type,'power').range).toBe(stats.range);
  }
});

it('reduces missile flight speed at every level while keeping launch intervals',()=>{
  const missile=allTowers.find(t=>t.type==='missile')!;
  missile.levels.forEach(({stats},i)=>{
    expect(stats.shellSpeed).toBeCloseTo(9*.75*(1+i*.15));
    expect(stats.cooldownTicks).toBe(Math.floor(48*(1-i*.12)));
  });
});

it('both tank specializations retain the superweapon range boost',()=>{
  const stats=levels[1].towers.find(t=>t.type==='tank')!.levels[3].stats;
  expect(stats).toMatchObject({range:5.88,armorPierce:.25});
  expect(specialize(stats,'tank','power')).toMatchObject({range:5.88,armorPierce:.75});
  expect(specialize(stats,'tank','reach')).toMatchObject({range:5.88,blastRadius:stats.blastRadius+1});
});
