import {levels} from '../data/campaign';
import {expect,test} from 'vitest';
import {createProgress,victoryStars} from './progress';
import {level2Config} from '../data/level2';
import {level3Config} from '../data/level3';
import {matchStats} from '../sim/rewards';

test('each stage pays only its new stars, up to three total',()=>{
  expect([1,9,10,19,20].map(hp=>victoryStars(hp,20))).toEqual([1,1,2,2,3]);
  let value:string|null=null;
  const store=()=>({getItem:()=>value,setItem:(_:string,v:string)=>{value=v;}});
  const p=createProgress(store);
  expect(p.upgrade('tank')).toBe(false);
  p.win(1,10,20);
  expect(p.points).toBe(2);
  p.win(1,10,20);
  p.win(1,1,20);
  expect(p.points).toBe(2);
  p.win(1,20,20);
  expect(p.points).toBe(3);
  p.win(1,20,20);
  p.upgrade('flame');
  p.upgrade('flame');
  const loaded=createProgress(store);
  expect(loaded.best(1)).toBe(3);
  expect(loaded.points).toBe(1);
  expect(loaded.rank('flame')).toBe(2);
  for(const config of [levels[6],levels[9],levels[15]]){
    const next=loaded.apply(config);
    expect(next.towers[0]).toBe(config.towers[0]);
    const flame=config.towers.find(t=>t.type==='flame')!;
    next.towers.find(t=>t.type==='flame')!.levels.forEach(({stats},i)=>{
      const base=flame.levels[i].stats;
      expect(stats.damage).toBeCloseTo(base.damage*1.1);
      expect(stats.weapon).toMatchObject({kind:'cone',burn:{damage:(5+3*Math.min(i,2))*1.1}});
    });
  }
});

test('stage multiplier is independent of replay count and wave difficulty',()=>{
  expect(level2Config.waves[0].healthScale).toBeCloseTo(1.5*1.2);
  expect(level3Config.waves[0].healthScale).toBeCloseTo(1.5*1.44);
  const p=createProgress(()=>{throw Error('Storage denied');});
  p.win(3,1,20);
  expect(p.saved).toBe(false);
  expect(p.upgrade('tank')).toBe(true);
  expect(p.apply(level3Config).waves).toBe(level3Config.waves);
});
test('local bonus adds ten once and preserves the existing campaign',()=>{
  let value:string|null=null;
  const store=()=>({getItem:()=>value,setItem:(_:string,v:string)=>{value=v;}});
  const original=createProgress(store);
  original.win(5,20,20);
  original.upgrade('tank');
  const game=createProgress(store);
  game.claimLocalBonus();
  expect(game.points).toBe(12);
  game.upgrade('laser');
  const reload=createProgress(store);
  reload.claimLocalBonus();
  expect(reload.points).toBe(11);
  expect(reload.rank('tank')).toBe(1);
  expect(reload.best(5)).toBe(3);
});

test('permanent drops add to stars on base damage and burn, including the current battle', () => {
  let value = JSON.stringify({points: 1, ranks: {flame: 1}, best: {2: 3}});
  const store = () => ({getItem: () => value, setItem: (_: string, next: string) => { value = next; }});
  const game = createProgress(store);
  const before = game.apply(levels[6]);
  const flame = (config: typeof before) => config.towers.find(t => t.type === 'flame')!;
  game.gainPower('flame');
  expect(game.damagePercent('flame')).toBe(6);
  expect(game.rank('flame')).toBe(1);
  expect(game.points).toBe(1);
  const reloaded = createProgress(store);
  expect(reloaded.best(2)).toBe(3);
  expect(reloaded.damagePercent('flame')).toBe(6);
  const next = reloaded.apply(levels[6]);
  flame(before).levels.forEach(({stats}, i) => {
    const active = matchStats(stats, 'flame', {rewards: {eliteLimit: 3, power: {flame: 1}}});
    const base = flame(levels[6]).levels[i].stats;
    for (const buffed of [active, flame(next).levels[i].stats]) {
      expect(buffed.damage).toBeCloseTo(base.damage * 1.06);
      expect(buffed.weapon?.kind === 'cone' && buffed.weapon.burn.damage).toBeCloseTo((5 + 3 * Math.min(i, 2)) * 1.06);
    }
  });
  expect(reloaded.upgrade('flame')).toBe(true);
  expect(createProgress(store).damagePercent('flame')).toBe(11);
});

test('only the first victory can spend its surplus, without carrying credits across screens',()=>{
  let value=JSON.stringify({points:0,ranks:{tank:1},drops:{tank:1}});
  const load=()=>createProgress(()=>({getItem:()=>value,setItem:(_,next)=>{value=next;}}));
  const p=load();
  p.win(1,10,20,undefined,5999);
  expect(p.points).toBe(2);
  expect(p.spendSurplus('tank')).toBe(true);
  expect(p.spendSurplus('tank')).toBe(true);
  expect(p.surplus).toBe(1999);
  expect(p.spendSurplus('tank')).toBe(false);
  expect(p.points).toBe(2);
  const saved=load();
  expect(saved.surplus).toBe(0);
  expect(saved.rank('tank')).toBe(1);
  expect(saved.damagePercent('tank')).toBe(8);
  expect(saved.damagePercent('gatling')).toBe(0);
  saved.win(1,20,20,undefined,10000);
  expect(saved.points).toBe(3);
  expect(saved.surplus).toBe(0);
  expect(saved.spendSurplus('tank')).toBe(false);
  saved.win(2,1,20,undefined,3000);
  expect(saved.surplus).toBe(3000);
  saved.endVictory();
  expect(saved.surplus).toBe(0);
  expect(saved.spendSurplus('tank')).toBe(false);
  saved.apply(levels[1]).towers.find(t=>t.type==='tank')!.levels.forEach(({stats},i)=>{
    expect(stats.damage).toBeCloseTo(levels[1].towers.find(t=>t.type==='tank')!.levels[i].stats.damage*1.08);
  });
});
