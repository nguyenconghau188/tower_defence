import { expect, test } from 'vitest';
import { prototypeConfig } from '../data/prototype';
import { allTowers } from '../data/towers';
import { allEnemies } from '../data/enemies';
import { createSimulation } from './simulation';
import { createMatchRewards, grantEliteSlots, slotChancePerBoss } from './rewards';
import { levels } from '../data/campaign';
import { stages } from './stages';
import type { GameConfig } from './config';
import type { RewardEvent } from './types';

test('each kill rolls 0.02% for any tower, with at most two power drops in a match', () => {
  const rolls = [0.0002, 0.000199, 0.9999, 0, 0.9999, 0, 0];
  const rewards = createMatchRewards(battle, () => rolls.shift()!);
  const events: RewardEvent[] = [];
  const kill = () => rewards.onKill(false, event => events.push(event));
  kill();
  expect(events).toHaveLength(0);
  kill(); kill(); kill();
  expect(events).toEqual(Array(2).fill({ type: 'TowerPowerGained', towerType: 'laser', amount: 1 }));
  expect(rewards.state).toEqual({ eliteLimit: 3, power: { laser: 2 } });
  expect(createMatchRewards(battle, () => 0).state).toEqual({ eliteLimit: 3, power: {} });
});

const battle: GameConfig = {
  ...prototypeConfig, stage: 1, towers: allTowers,
  enemies: allEnemies.map(e => ({ ...e, maxHp: e.type === 'swarm' ? 5 : 100, armor: 0 })),
  waves: [{ spawns: [{ enemyType: 'swarm', atTick: 0 }, { enemyType: 'runner', atTick: 3 }] }]
};

test('a seeded kill immediately buffs the next shot and preserves the original snapshot', () => {
  const fight = (seed: number) => {
    const sim = createSimulation(battle, seed);
    const before = sim.snapshot();
    sim.dispatch({ type: 'BuildTower', requestId: 'build', towerType: 'gatling', cell: { x: 1, z: 2 } });
    sim.dispatch({ type: 'StartWave', requestId: 'start' });
    for (let i = 0; i < 4; i++) sim.step();
    expect(before.rewards?.power).toEqual({});
    return { snapshot: sim.snapshot(), events: sim.drainEvents() };
  };
  const result = fight(14056);
  expect(fight(14056)).toEqual(result);
  expect(result.events.filter(e => e.type === 'TowerPowerGained')).toMatchObject([{ towerType: 'gatling' }]);
  expect(result.snapshot.rewards?.power).toEqual({ gatling: 1 });
  expect(result.snapshot.enemies[0].hp).toBeCloseTo(100 - 6 * 1.01 * 1.35);
  expect(fight(1).snapshot.enemies[0].hp).toBeCloseTo(100 - 6 * 1.35);
});

test('a leak never rolls a reward, even when the next random draw would pay out', () => {
  const sim = createSimulation({ ...battle, enemies: battle.enemies.map(e => ({ ...e, speed: 1000 })) }, 14056);
  sim.dispatch({ type: 'StartWave', requestId: 'start' });
  sim.step();
  expect(sim.drainEvents().map(e => e.type)).toContain('EnemyEscaped');
  expect(sim.snapshot().rewards).toEqual({ eliteLimit: 3, power: {} });
});

test('a complete match can end without a power drop', () => {
  const sim = createSimulation({...battle, waves: [{spawns: [{enemyType: 'swarm', atTick: 0}]}]}, 1);
  sim.dispatch({type: 'BuildTower', requestId: 'gatling', towerType: 'gatling', cell: {x: 1, z: 2}});
  sim.dispatch({type: 'StartWave', requestId: 'go'});
  sim.step();
  expect(sim.snapshot().phase).toBe('won');
  expect(sim.snapshot().rewards?.power).toEqual({});
  const events = sim.drainEvents().map(e => e.type);
  expect(events).toContain('EnemyDied');
  expect(events).not.toContain('TowerPowerGained');
});

test('extra slots are capped at 8 and only the amount actually credited is announced', () => {
  const rewards = createMatchRewards(battle, () => 1);
  const events: RewardEvent[] = [];
  for (const amount of [1, 1, 2, 2, 1] as const) grantEliteSlots(rewards.state, amount, e => events.push(e));
  expect(rewards.state.eliteLimit).toBe(8);
  expect(events).toEqual([
    {type: 'EliteSlotsGained', amount: 1, limit: 4},
    {type: 'EliteSlotsGained', amount: 1, limit: 5},
    {type: 'EliteSlotsGained', amount: 2, limit: 7},
    {type: 'EliteSlotsGained', amount: 1, limit: 8}
  ]);
});

test.each(stages)('stage %i gives a 60% chance of at least one slot reward across all eligible bosses', stage => {
  const count = [2, 2, 3, 4, 2, 6, 6, 7][stage - 1];
  const chance = slotChancePerBoss(levels[stage].waves);
  expect(1 - (1 - chance) ** count).toBeCloseTo(0.6, 12);
  expect(1 - (1 - chance) ** (count - 1)).toBeLessThan(0.6);
});

const boss = {enemyType: 'armored', boss: 'scorpion', atTick: 0} as const;
const bossBattle: GameConfig = {
  ...battle,
  towers: allTowers.map(t => t.type !== 'gatling' ? t : {...t, levels: t.levels.map(l => ({
    ...l, stats: {...l.stats, damage: 10000, cooldownTicks: 1}
  }))}),
  waves: [{spawns: [boss]}, {spawns: [boss, boss]}]
};

test('each eligible boss rolls independently, and a two-slot reward has one third of the winning range', () => {
  const config = {...bossBattle, waves: [{spawns: [boss, boss, boss]}, {spawns: [boss]}]};
  const chance = slotChancePerBoss(config.waves);
  const rolls = [0.5, chance, 0.5, chance - 1e-6, 2 / 3 - 1e-6, 0.5, 0, 2 / 3];
  const rewards = createMatchRewards(config, () => rolls.shift()!);
  const events: RewardEvent[] = [];
  for (let i = 0; i < 3; i++) rewards.onKill(true, e => events.push(e));
  expect(events).toEqual([
    {type: 'EliteSlotsGained', amount: 1, limit: 4},
    {type: 'EliteSlotsGained', amount: 2, limit: 6}
  ]);
  expect(rolls).toHaveLength(0);
  expect(slotChancePerBoss([{spawns: [boss, boss]}])).toBe(0);
});

test('a single kill can award permanent damage and extra capacity together', () => {
  const sim = createSimulation(bossBattle, 50843);
  sim.dispatch({type: 'BuildTower', requestId: 'gun', towerType: 'gatling', cell: {x: 1, z: 2}});
  sim.dispatch({type: 'StartWave', requestId: 'go'});
  sim.step();
  expect(sim.snapshot().rewards).toEqual({eliteLimit: 4, power: {gatling: 1}});
  expect(sim.drainEvents().map(e => e.type)).toEqual(expect.arrayContaining(['TowerPowerGained', 'EliteSlotsGained']));
});

test('neither boss in the final wave grants slots, even if the species appeared earlier', () => {
  const sim = createSimulation(bossBattle, 4);
  sim.dispatch({type: 'BuildTower', requestId: 'gun', towerType: 'gatling', cell: {x: 1, z: 2}});
  sim.dispatch({type: 'StartWave', requestId: 'mid'});
  sim.step();
  expect(sim.snapshot().rewards?.eliteLimit).toBe(4);
  sim.drainEvents();
  sim.dispatch({type: 'StartWave', requestId: 'final'});
  sim.step(); sim.step();
  const events = sim.drainEvents();
  expect(events.filter(e => e.type === 'EnemyDied')).toHaveLength(2);
  expect(events.some(e => e.type === 'EliteSlotsGained')).toBe(false);
  expect(sim.snapshot().rewards?.eliteLimit).toBe(4);
  expect(sim.snapshot().phase).toBe('won');
});

test('a mid-stage boss that escapes grants neither slots nor power', () => {
  const sim = createSimulation(bossBattle, 50843);
  sim.dispatch({type: 'StartWave', requestId: 'mid'});
  for (let i = 0; i < 500 && sim.snapshot().phase !== 'intermission'; i++) sim.step();
  expect(sim.drainEvents().map(e => e.type)).toContain('EnemyEscaped');
  expect(sim.snapshot().rewards).toEqual({eliteLimit: 3, power: {}});
});
