import {level1Config} from '../data/level1';
import { describe, expect, it } from 'vitest';
import { prototypeConfig } from '../data/prototype';
import { allTowers, coreTowers } from '../data/towers';
import { validateConfig, type GameConfig } from './config';
import { createSimulation } from './simulation';
import { querySell, queryUpgrade } from './commands';
import { createClock } from './clock';
import type { Command, SimEvent, Simulation } from './types';

const config: GameConfig = { ...prototypeConfig, towers: allTowers, startingMoney: 10000 };
function send(sim: Simulation, command: Command) { sim.dispatch(command); return sim.step()[0]; }
function build(sim: Simulation, type = 'tank' as GameConfig['towers'][number]['type']) {
  expect(send(sim, { type: 'BuildTower', requestId: 'build', towerType: type, cell: { x: 1, z: 1 } }).accepted).toBe(true);
  return sim.snapshot().towers[0].id;
}
describe('CP-13 transactions', () => {
  for (const tower of allTowers) it(`${tower.type}: three levels, incremental costs, total refunds, stable footprint`, () => {
    const sim = createSimulation(config, 1), id = build(sim, tower.type);
    const original = sim.snapshot(), footprint = original.towers[0].footprint;
    let money = original.money;
    for (const level of [2, 3] as const) {
      const next = tower.levels[level - 1];
      expect(queryUpgrade(config, sim.snapshot(), id)).toEqual({ cost: next.cost, nextLevel: level, verdict: { accepted: true } });
      expect(send(sim, { type: 'UpgradeTower', requestId: `up${level}`, towerId: id }).accepted).toBe(true);
      money -= next.cost;
      expect(sim.snapshot().money).toBe(money);
      expect(sim.snapshot().towers[0]).toMatchObject({ level, footprint, cell: { x: 1, z: 1 } });
    }
    expect(original.towers[0].level).toBe(1);
    expect(queryUpgrade(config, sim.snapshot(), id).verdict).toEqual({ accepted: false, reason: 'MAX_LEVEL' });
    expect(send(sim, { type: 'UpgradeTower', requestId: 'max', towerId: id })).toMatchObject({ reason: 'MAX_LEVEL' });
    const refund = tower.levels[2].refund;
    expect(querySell(config, sim.snapshot(), id)).toEqual({ refund, verdict: { accepted: true } });
    expect(send(sim, { type: 'SellTower', requestId: 'sell', towerId: id }).accepted).toBe(true);
    expect(sim.snapshot().money).toBe(money + refund);
    expect(sim.snapshot().towers).toEqual([]);
    expect(send(sim, { type: 'SellTower', requestId: 'again', towerId: id })).toMatchObject({ reason: 'NOT_FOUND' });
    expect(send(sim, { type: 'SellTower', requestId: 'sell', towerId: id })).toMatchObject({ reason: 'DUPLICATE_REQUEST' });
    expect(send(sim, { type: 'BuildTower', requestId: 'rebuild', towerType: tower.type, cell: { x: 1, z: 1 } }).accepted).toBe(true);
    const events = sim.drainEvents();
    expect(events.filter(e => e.type === 'TowerUpgraded').map(e => e.level)).toEqual([2, 3]);
    expect(events.filter(e => e.type === 'TowerSold')).toHaveLength(1);
  });
  it('validates full content and rejects invalid refunds/costs/gaps without changing core exports', () => {
    validateConfig(config);
    expect(coreTowers.every(t => t.levels.length === 1)).toBe(true);
    for (const field of ['cost', 'refund'] as const) for (const value of [-1, .5, NaN, Infinity]) {
      const bad = structuredClone(config);
      (bad.towers[0].levels[1] as unknown as Record<string, unknown>)[field] = value;
      expect(() => validateConfig(bad)).toThrow(field);
    }
    expect(() => validateConfig({ ...config, towers: [{ ...allTowers[0], levels: [allTowers[0].levels[0], allTowers[0].levels[2]] }] })).toThrow('contiguous');
    for (const t of allTowers) {
      expect(new Set(t.levels.map(l => l.stats.damage)).size).toBe(3);
      expect(new Set(t.levels.map(l => l.cost)).size).toBe(3);
      expect(new Set(t.levels.map(l => l.refund)).size).toBe(3);
    }
  });
  it('rejects unknown IDs, insufficient funds and duplicate requests atomically, including FIFO', () => {
    const poor = { ...config, startingMoney: 100 };
    const sim = createSimulation(poor, 1), id = build(sim);
    expect(queryUpgrade(poor, sim.snapshot(), id).verdict).toEqual({ accepted: false, reason: 'INSUFFICIENT_FUNDS' });
    expect(querySell(poor, sim.snapshot(), -1).verdict).toEqual({ accepted: false, reason: 'NOT_FOUND' });
    for (const type of ['UpgradeTower', 'SellTower'] as const) {
      expect(send(sim, { type, requestId: type, towerId: 999 })).toMatchObject({ reason: 'NOT_FOUND' });
    }
    expect(send(sim, { type: 'UpgradeTower', requestId: 'poor', towerId: id })).toMatchObject({ reason: 'INSUFFICIENT_FUNDS' });
    expect(sim.snapshot().money).toBe(0);
    expect(send(sim, { type: 'UpgradeTower', requestId: 'poor', towerId: id })).toMatchObject({ reason: 'DUPLICATE_REQUEST' });
    sim.dispatch({ type: 'SellTower', requestId: 's1', towerId: id });
    sim.dispatch({ type: 'SellTower', requestId: 's2', towerId: id });
    expect(sim.step().map(r => r.accepted)).toEqual([true, false]);
    expect(sim.snapshot().money).toBe(70);
    const rich = createSimulation({ ...config, startingMoney: 240 }, 1), rid = build(rich);
    rich.dispatch({ type: 'UpgradeTower', requestId: 'u1', towerId: rid });
    rich.dispatch({ type: 'UpgradeTower', requestId: 'u1', towerId: rid });
    rich.dispatch({ type: 'UpgradeTower', requestId: 'u2', towerId: rid });
    expect(rich.step().map(r => r.accepted ? 'OK' : r.reason)).toEqual(['OK', 'DUPLICATE_REQUEST', 'INSUFFICIENT_FUNDS']);
    expect(rich.snapshot().money).toBe(0);
    expect(rich.snapshot().towers[0].level).toBe(2);
  });
  for (const outcome of ['won', 'lost'] as const) it(`rejects queries/commands in ${outcome}`, () => {
    const sim = createSimulation({ ...config, baseDurability: 1,
      enemies: [{ ...prototypeConfig.enemies[0], speed: 10000 }],
      waves: [{ spawns: outcome === 'won' ? [] : [{ atTick: 0, enemyType: 'swarm' }] }] }, 1);
    const id = build(sim);
    send(sim, { type: 'StartWave', requestId: 'start' });
    expect(sim.snapshot().phase).toBe(outcome);
    const old = sim.snapshot();
    expect(queryUpgrade(config, old, id).verdict).toEqual({ accepted: false, reason: 'INVALID_PHASE' });
    expect(querySell(config, old, id).verdict).toEqual({ accepted: false, reason: 'INVALID_PHASE' });
    for (const type of ['UpgradeTower', 'SellTower'] as const) expect(send(sim, { type, requestId: type, towerId: id })).toMatchObject({ reason: 'INVALID_PHASE' });
    expect(sim.snapshot()).toEqual(old);
  });
  it('never reverses ready or partially completed deployment, preserving cooldown and footprint', () => {
    const tank = allTowers[1];
    const custom = { ...config, towers: [{ ...tank, levels: tank.levels.map(l => ({ ...l, stats: { ...l.stats, deployTicks: l.level === 1 ? 4 : 200 } })) }] };
    const sim = createSimulation(custom, 1), id = build(sim);
    sim.step(); sim.step();
    const progress = sim.snapshot().towers[0].deployProgress;
    send(sim, { type: 'UpgradeTower', requestId: 'partial', towerId: id });
    expect(sim.snapshot().towers[0].deployProgress).toBeGreaterThanOrEqual(progress);
    for (let i = 0; i < 210; i++) sim.step();
    send(sim, { type: 'UpgradeTower', requestId: 'ready', towerId: id });
    expect(sim.snapshot().towers[0]).toMatchObject({ state: 'ready', deployProgress: 1 });
  });
  it('resets laser ramp on upgrade and removes sold targeting before rebuilding', () => {
    const laser = allTowers[6];
    const custom: GameConfig = { ...config, towers: [{ ...laser, levels: laser.levels.map(l => ({ ...l,
      stats: { ...l.stats, damage: 1, range: 50, weapon: { kind: 'laser', rampTicks: 2, maxMultiplier: 3 } } })) }],
      enemies: [{ ...prototypeConfig.enemies[0], maxHp: 10000, speed: .01 }] };
    const sim = createSimulation(custom, 1), id = build(sim, 'laser');
    send(sim, { type: 'StartWave', requestId: 'start' }); sim.step(); sim.step();
    const hp = sim.snapshot().enemies[0].hp;
    send(sim, { type: 'UpgradeTower', requestId: 'upgrade', towerId: id });
    expect(hp - sim.snapshot().enemies[0].hp).toBe(1);
    send(sim, { type: 'SellTower', requestId: 'sell', towerId: id });
    const soldHp = sim.snapshot().enemies[0].hp; sim.step();
    expect(sim.snapshot().enemies[0].hp).toBe(soldHp);
    send(sim, { type: 'BuildTower', requestId: 'new', towerType: 'laser', cell: { x: 1, z: 1 } });
    expect(soldHp - sim.snapshot().enemies[0].hp).toBe(1);
    expect(sim.snapshot().towers[0].id).not.toBe(id);
  });
  for (const type of ['tank', 'missile'] as const) for (const action of ['UpgradeTower', 'SellTower'] as const)
    it(`${type} fire-time damage/radius survive ${action}`, () => {
      const base = allTowers.find(t => t.type === type)!;
      const custom: GameConfig = { ...config, towers: [{ ...base, levels: base.levels.map(l => ({ ...l,
        stats: { ...l.stats, damage: l.level === 1 ? 7 : 999, blastRadius: l.level === 1 ? 2 : 9,
          range: 50, shellSpeed: 3, deployTicks: 0, cooldownTicks: 10000 } })) }],
        enemies: [{ ...prototypeConfig.enemies[0], maxHp: 1000, speed: .001 }],
        waves: [{ spawns: [{ atTick: 0, enemyType: 'swarm' }] }] };
      const sim = createSimulation(custom, 1), id = build(sim, type);
      send(sim, { type: 'StartWave', requestId: 'start' });
      const projectileId = sim.snapshot().projectiles[0].id;
      send(sim, { type: action, requestId: 'action', towerId: id });
      const events: SimEvent[] = [...sim.drainEvents()];
      for (let i = 0; i < 100 && sim.snapshot().projectiles.length; i++) { sim.step(); events.push(...sim.drainEvents()); }
      expect(events.filter(e => e.type === 'Impact' && e.projectileId === projectileId)).toMatchObject([{ radius: 2 }]);
      expect(sim.snapshot().enemies[0].hp).toBe(993);
    });
  it('upgrade/sell traces are identical at 1x and 2x', () => {
    function run(speed: 1 | 2) {
      const sim = createSimulation(config, 13), clock = createClock(); clock.setSpeed(speed);
      const trace = [];
      while (sim.snapshot().tick < 80) {
        const frame = clock.advance(1 / 120);
        for (let i = 0; i < frame.steps && sim.snapshot().tick < 80; i++) {
          const tick = sim.snapshot().tick;
          if (tick === 0) sim.dispatch({ type: 'BuildTower', requestId: 'b', towerType: 'laser', cell: { x: 1, z: 1 } });
          if (tick === 5) sim.dispatch({ type: 'StartWave', requestId: 'w' });
          if (tick === 10 || tick === 20) sim.dispatch({ type: 'UpgradeTower', requestId: `u${tick}`, towerId: 1 });
          if (tick === 40) sim.dispatch({ type: 'SellTower', requestId: 's', towerId: 1 });
          trace.push({ results: sim.step(), events: sim.drainEvents(), snapshot: sim.snapshot() });
        }
      }
      return trace;
    }
    expect(run(1)).toEqual(run(2));
  });
});

it('times each campaign level, reserves three free slots and unlocks branches only at completion',()=>{
  const sim=createSimulation({...config,stage:1,towers:level1Config.towers},1);
  const wait=(n:number)=>{for(let i=0;i<n;i++)sim.step();};
  for(let i=0;i<6;i++) sim.dispatch({type:'BuildTower',towerType:'gatling',cell:{x:i+1,z:1},requestId:'b'+i});
  expect(sim.step().every(r=>r.accepted)).toBe(true);
  const ids=sim.snapshot().towers.map(t=>t.id);
  expect(ids).toHaveLength(6);
  for(const level of [1,2,3,4]){
    if(level>1){
      const money=sim.snapshot().money;
      for(const towerId of ids) sim.dispatch({type:'UpgradeTower',towerId,requestId:level+'-'+towerId});
      const results=sim.step();
      expect(results.filter(r=>r.accepted)).toHaveLength(level===4 ? 3 : ids.length);
      if(level===4){
        for (const r of results.slice(3)) expect(r).toMatchObject({accepted:false,reason:'LOCKED'});
        expect(sim.snapshot().money).toBe(money);
        expect(queryUpgrade({...config,stage:1,towers:level1Config.towers},sim.snapshot(),ids[5]).verdict.accepted).toBe(false);
      }
    }
    const halfTicks=[45,120,195,270][level-1];
    wait(halfTicks);
    expect(sim.snapshot().towers[0]).toMatchObject({state:'deploying',deployProgress:.5});
    expect(send(sim,{type:'Specialize',requestId:'early'+level,towerId:ids[0],branch:'power'}).accepted).toBe(false);
    wait(halfTicks-2);
    expect(sim.snapshot().towers[0].state).toBe('deploying');
    sim.step();
    expect(sim.snapshot().towers[0]).toMatchObject({state:'ready',level});
  }
  expect(send(sim,{type:'Specialize',requestId:'done',towerId:ids[0],branch:'reach'}).accepted).toBe(true);
  expect(send(sim,{type:'SellTower',requestId:'sell',towerId:ids[0]}).accepted).toBe(true);
  expect(send(sim,{type:'UpgradeTower',requestId:'replace',towerId:ids[5]}).accepted).toBe(true);
});

it('disables firing for every tick of an upgrade and resumes at the new level',()=>{
  const sim=createSimulation({...config,stage:1,towers:level1Config.towers,
    enemies:config.enemies.map(e=>({...e,speed:.01,maxHp:50000})),
    waves:[{spawns:[{enemyType:'swarm',atTick:0}]}]},1);
  const id=build(sim,'gatling');
  for(let i=0;i<90;i++) sim.step();
  send(sim,{type:'StartWave',requestId:'go'});
  expect(sim.drainEvents().some(e=>e.type==='ShotFired')).toBe(true);
  send(sim,{type:'UpgradeTower',requestId:'up',towerId:id});
  for(let i=0;i<239;i++) sim.step();
  expect(sim.drainEvents().some(e=>e.type==='ShotFired')).toBe(false);
  sim.step();
  expect(sim.drainEvents().map(e=>e.type)).toEqual(expect.arrayContaining(['TowerUpgraded','ShotFired']));
});
