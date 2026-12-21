import { expect, test } from 'vitest';
import { balanceDocument, balanceStore, readBalanceDocument } from './balance';
import { createProgress } from './progress';
import { configuredLevel, fields, validateBalance, valueOf } from '../data/balance';
import { levels } from '../data/campaign';
import { stages } from '../sim/stages';
import { createMatchRewards } from '../sim/rewards';
import { createSimulation } from '../sim/simulation';
import { bossArmor } from '../sim/tactics';

const memory = () => {
  const map = new Map<string,string>();
  return {getItem: (k:string) => map.get(k) ?? null, setItem: (k:string,v:string) => { map.set(k,v); }};
};

test.each(stages)('a single reward edit preserves the exact stage %i campaign, including rounded refunds', stage => {
  const original = levels[stage];
  expect(configuredLevel(stage,{})).toBe(original);
  const {rules,...result} = configuredLevel(stage,{'rewards.slotChance':37});
  expect(rules?.rewards.slotChance).toBe(37);
  expect(result).toStrictEqual(original);
  expect(result.towers.every((tower,i) => tower === original.towers[i])).toBe(true);
  expect(result.waves.every((w,i) => w === original.waves[i])).toBe(true);
});

test('all declared numeric fields round trip through a profile-specific JSON document', () => {
  const values = Object.fromEntries([...fields].map(([path,f])=>[path,f.value]));
  const doc = balanceDocument('legacy',values);
  expect(doc).toMatchObject({schemaVersion:3,profileId:'legacy',settings:{
    stages:{8:{waves:{30:{hp:100}}}},rewards:{slotChance:60,powerChance:75},towers:{gatling:{levels:{1:{damage:6}}}}
  }});
  expect(readBalanceDocument('legacy',JSON.parse(JSON.stringify(doc)))).toEqual(values);
  expect(() => readBalanceDocument('other',doc)).toThrow('hồ sơ khác');
});

test('rejects unknown paths, invalid JSON types, conflicting bounds and invalid percentages', () => {
  const doc = {schemaVersion:1,profileId:'A',settings:{}};
  for (const input of [null,[],{...doc,schemaVersion:4},{...doc,extra:0},{...doc,settings:[]},
    ...[{constructor:1},{'rewards.slotChance':20},{towers:{gatling:{levels:[1]}}},{stages:{1:{waves:{25:{hp:50}}}}},
      {rewards:{slotChance:'20'}},{rewards:{powerChance:101}},{rewards:{initialSlots:9}},
      {stars:{twoStarHealth:60,threeStarHealth:50}},{stars:{pointsPerStar:1.5}},
      {bosses:{queen:{speed:0}}},{enemies:{flash:{maxHp:NaN}}},{growth:{hp:Infinity}},
      {towers:{gatling:{unlockWave:2},tank:{unlockWave:3},missile:{unlockWave:2},pulse:{unlockWave:2}}}].map(settings=>({...doc,settings}))])
    expect(()=>readBalanceDocument('A',input)).toThrow();
});

test('separates balance from old saves, rejects malformed and unavailable storage without rewriting anything', () => {
  const db = memory(), a = balanceStore('A',()=>db), b = balanceStore('B',()=>db);
  db.setItem('tower-defence.upgrades.v1','prior');
  a.save({'stars.pointsPerStar':3});
  expect(a.read()).toEqual({invalid:false,values:{'stars.pointsPerStar':3}});
  expect(b.read()).toEqual({invalid:false,values:{}});
  expect(db.getItem('tower-defence.upgrades.v1')).toBe('prior');
  db.setItem('tower-defence.profile.B.balance.v1','{');
  expect(b.read()).toEqual({invalid:true,values:{}});
  expect(db.getItem('tower-defence.profile.B.balance.v1')).toBe('{');
  const denied = balanceStore('A',()=>{throw new Error('denied');});
  expect(denied.read().invalid).toBe(true);
  expect(()=>denied.save({})).toThrow();
  expect(()=>a.save({'rewards.initialSlots':10})).toThrow();
  expect(a.read().values).toEqual({'stars.pointsPerStar':3});
});

test('global and local growth replace the original 20% step, while stage and wave factors multiply', () => {
  const settings = {'growth.hp':50, 'growth.armor':10, 'growth.speed':5, 'stages.3.growth.hp':0,
    'stages.3.scale.hp':150, 'stages.3.scale.armor':200,'stages.3.waves.1.hp':50,
    'stages.3.waves.1.speed':150, 'stages.3.waves.1.bossHp':140,
    'stages.3.money':1234, 'stages.3.durability':25};
  const config = configuredLevel(3,settings);
  const first = config.waves[0], base = levels[3].waves[0];
  expect(config.startingMoney).toBe(1234);
  expect(config.baseDurability).toBe(25);
  expect(first.healthScale).toBeCloseTo(base.healthScale!*1.5/1.2/1.2*1.5*.5);
  expect(first.bossHealthScale).toBeCloseTo(first.healthScale!*1.4);
  expect(first.armorScale).toBeCloseTo(1.1*1.1*2);
  expect(first.speedScale).toBeCloseTo(base.speedScale!*1.05*1.05*1.5);
  expect(config.waves[1].healthScale).toBeCloseTo(levels[3].waves[1].healthScale!*1.5/1.2/1.2*1.5);
  expect(config.waves.every((w,i)=>w.spawns===levels[3].waves[i].spawns)).toBe(true);
  expect(configuredLevel(4,settings).waves[0].healthScale).toBeCloseTo(levels[4].waves[0].healthScale!*1.5**2/1.2**3);
  expect(valueOf(settings,'stages.2.growth.hp')).toBe(50);
});

test('the simulation uses enemy HP, armor, speed and boss modifiers and never rounds HP to zero', () => {
  const values = {'enemies.swarm.maxHp':23,'enemies.swarm.armor':12,'enemies.swarm.speed':3,
    'stages.1.waves.1.armor':150,'stages.1.waves.1.speed':120,'stages.1.waves.1.bossHp':0.01,
    'bosses.queen.hp':1,'bosses.queen.armor':40,'bosses.queen.speed':2,'bosses.queen.reward':404,
    'bosses.modifiers.finalArmor':60,'bosses.modifiers.finalSpeed':50};
  validateBalance(values);
  const config = configuredLevel(1,values);
  const sim = createSimulation({...config,waves:[{...config.waves[0],spawns:[
    {atTick:0,enemyType:'swarm'},{atTick:0,enemyType:'wasp',boss:'queen'}
  ]}]},42);
  sim.dispatch({type:'StartWave',requestId:'start'});
  sim.step();
  const [swarm,queen] = sim.snapshot().enemies;
  expect(swarm).toMatchObject({maxHp:35,armor:18});
  expect(swarm.pathDistance).toBeCloseTo(3*1.2/30);
  expect(queen).toMatchObject({maxHp:1,hp:1,armor:36,bounty:404});
  expect(queen.pathDistance).toBeCloseTo(2*1.2*.5/30);
  expect(bossArmor('queen',false,config.rules,1.5)).toBe(36);
  expect(bossArmor('lord',true,config.rules,1.5)).toBeCloseTo(28.8*.6*1.5);
});

test('enemy variants, level 4 inheritance, weapon stats, prices and unlocks are independent', () => {
  const values = {'enemies.mother.children':7,'enemies.splitter.children':5,'enemies.burrower.bounty':223,
    'towers.tank.levels.1.cost':120,'towers.tank.levels.3.damage':87,'towers.flame.levels.3.burnDamage':9,
    'towers.flame.levels.4.burnDamage':12,'towers.laser.unlockWave':2,'towers.laser.levels.1.rampTicks':9};
  validateBalance(values);
  const config = configuredLevel(2,values);
  expect(config.enemies.find(e=>e.type==='splitter')?.splitOnDeath?.count).toBe(5);
  expect(config.enemies.find(e=>e.type==='burrower')?.bounty).toBe(223);
  expect(configuredLevel(4,values).enemies.find(e=>e.type==='splitter')?.splitOnDeath?.count).toBe(7);
  const tank = config.towers.find(t=>t.type==='tank')!;
  expect(tank.levels[0].refund).toBe(84);
  expect(tank.levels[3]).toMatchObject({cost:0,refund:336,stats:{damage:87}});
  const flame = configuredLevel(6,values).towers.find(t=>t.type==='flame')!;
  expect(flame.levels[2].stats.weapon).toMatchObject({burn:{damage:9}});
  expect(flame.levels[3].stats.weapon).toMatchObject({burn:{damage:12}});
  const laser = configuredLevel(10,values).towers.find(t=>t.type==='laser')!;
  expect(laser.unlockWave).toBe(2);
  expect(laser.levels[0].stats.weapon).toMatchObject({rampTicks:9});
});

test('dropping both rewards respects custom caps and amounts, old point investment survives future changes', () => {
  const config = configuredLevel(1,{'rewards.initialSlots':1,'rewards.maxSlots':4,'rewards.slotChance':100,
    'rewards.doubleChance':100,'rewards.largeAward':4,'rewards.powerChance':100,'rewards.powerPercent':2.75,
    'rewards.maxPowerDrops':1,'stars.damagePercent':3.5,'stars.pointsPerStar':2,'stars.threeStarHealth':80});
  const rewards = createMatchRewards(config,()=>0);
  rewards.onKill(true,()=>{},1);
  rewards.onKill(true,()=>{},1);
  expect(rewards.state).toEqual({eliteLimit:4,power:{gatling:2.75}});
  expect(createMatchRewards(config,()=>0).state).toEqual({eliteLimit:1,power:{}});
  const db = memory();
  db.setItem('tower-defence.upgrades.v1',JSON.stringify({points:2,ranks:{gatling:2},drops:{gatling:1}}));
  const progress = createProgress(()=>db);
  expect(progress.damagePercent('gatling')).toBe(11);
  expect(progress.win(1,8,10,config.rules!.stars)).toBe(3);
  expect(progress.points).toBe(8);
  progress.upgrade('gatling',config.rules!.stars.damagePercent);
  progress.gainPower('gatling',rewards.state.power.gatling);
  const loaded = createProgress(()=>db);
  expect(loaded.damagePercent('gatling')).toBe(17.25);
  expect(loaded.apply(levels[1]).towers[0].levels[0].stats.damage).toBeCloseTo(6*1.1725);
});

test('legacy rail settings preserve valid overrides and use the new defaults on all stages',()=>{
  const values=readBalanceDocument('legacy',{schemaVersion:1,profileId:'legacy',settings:{
    towers:{railgun:{levels:{1:{width:.6,pierceLimit:5,damage:93}}}}
  }});
  expect(values).toEqual({'towers.railgun.levels.1.damage':93});
  for(const stage of stages){
    const tower=configuredLevel(stage,values).towers.find(t=>t.type==='railgun')!;
    if(stage<8){expect(tower).toBeUndefined();continue;}
    expect(tower.levels[0].stats.damage).toBe(93);
    expect(tower.levels.map(l=>l.stats.range)).toEqual([2,2.14,2.28,2.736]);
    expect(tower.levels.every(l=>l.stats.weapon?.kind==='electric')).toBe(true);
  }
});

test('legacy wave overrides follow retained encounters and migrate only once',()=>{
  const values=readBalanceDocument('A',{schemaVersion:1,profileId:'A',settings:{stages:{
    5:{waves:{9:{hp:90},11:{hp:150}}},8:{money:700,waves:{19:{bossHp:115},38:{hp:130}}}
  }}});
  expect(values).toEqual({'stages.5.waves.9.hp':150,'stages.8.money':700,
    'stages.8.waves.19.bossHp':115,'stages.8.waves.30.hp':130});
  expect(readBalanceDocument('A',balanceDocument('A',values))).toEqual(values);
});

test('version 2 preserves finale and boss overrides when tracks change length',()=>{
  const values=readBalanceDocument('A',{schemaVersion:2,profileId:'A',settings:{stages:{
    5:{waves:{10:{hp:111},20:{speed:112},30:{bossHp:113}}},
    9:{waves:{26:{hp:114},28:{hp:115},30:{hp:116}}},
    15:{waves:{30:{armor:117}}}
  }}});
  expect(values).toEqual({'stages.5.waves.9.hp':111,'stages.5.waves.18.speed':112,
    'stages.5.waves.27.bossHp':113,'stages.9.waves.23.hp':114,'stages.9.waves.25.hp':115,
    'stages.9.waves.26.hp':116,'stages.15.waves.35.armor':117});
  expect(readBalanceDocument('A',balanceDocument('A',values))).toEqual(values);
});

test('each superweapon inherits 120% range, including custom level 3 ranges',()=>{
  const base=levels[15];
  for(const tower of base.towers){
    const [,,third,final]=tower.levels;
    expect(final.stats.range).toBeCloseTo(third.stats.range*1.2,8);
    const prefix='towers.'+tower.type+'.levels.';
    const custom=configuredLevel(15,{[prefix+'3.range']:5,[prefix+'4.damage']:80});
    expect(custom.towers.find(t=>t.type===tower.type)!.levels[3].stats.range).toBe(6);
  }
  const custom=configuredLevel(15,{'towers.tank.levels.3.range':5,'towers.tank.levels.4.range':7});
  expect(custom.towers.find(t=>t.type==='tank')!.levels[3].stats.range).toBe(7);
});
