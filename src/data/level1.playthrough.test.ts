import { play } from './playthrough';
import { expect, test } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createSimulation } from '../sim/simulation';
import { queryBuild } from '../sim/grid';
import {waveUnlockFixture as level1Config} from './waveUnlockFixture';

test('CP16 deterministic full Level-1 playthrough evidence', () => {
  const reports = [play(level1Config, 'A', ['gatling', 'missile', 'pulse', 'flame', 'railgun', 'laser'], 1601),
    play(level1Config, 'B', ['gatling', 'missile', 'pulse', 'railgun', 'laser'], 1602),
    ...(['gatling', 'tank', 'pulse'] as const).map(type => play(level1Config, type, [type], 1603))];
  mkdirSync('plan/evidence/cp16', { recursive: true });
  writeFileSync('plan/evidence/cp16/playthroughs.json', JSON.stringify(reports, null, 2));
  console.log(reports.map(({ commands: _c, towers: _t, waves: _w, ...summary }) => summary));
  for (const r of reports.slice(0, 2)) {
    expect(r.phase).toBe('won'); expect(r.completed).toBe(24);
    expect(r.activeTicks).toBeGreaterThanOrEqual(28800);
    expect(r.activeTicks).toBeLessThanOrEqual(43200);
    expect(r.actions.TowerSold).toBe(1);
    expect(r.levels).toEqual([2, 3, 4]);
  }
  expect(reports[0].builtTypes).not.toEqual(reports[1].builtTypes);
  for (const r of reports.slice(2)) expect(r.phase).toBe('lost');
}, 120000);

test('CP16 unlocked pulse spam struggles against an armored counter wave', () => {
  // Isolated role probe, explicitly NOT a Level-1 win: unlock pulse for this fixture,
  // fixed budget, actual Level-1 armored definition, no snapshot/state mutation.
  const config = { ...level1Config, towers: level1Config.towers.map(t => ({ ...t, unlockWave: 1 })),
    startingMoney: 1650, waves: [{ spawns: Array.from({ length: 30 }, (_, i) => ({ atTick: i * 20, enemyType: 'armored' as const })) }] };
  const sim = createSimulation(config, 1612);
  let n = 0;
  for (const cell of [{ x: 3, z: 4 }, { x: 5, z: 6 }, { x: 8, z: 4 }, { x: 10, z: 3 }, { x: 11, z: 6 }]) {
    sim.dispatch({ type: 'BuildTower', requestId: `p${n++}`, towerType: 'pulse', cell });
  }
  sim.step();
  for (const tower of sim.snapshot().towers) for (let i = 0; i < 2; i++) {
    sim.dispatch({ type: 'UpgradeTower', requestId: `u${n++}`, towerId: tower.id }); sim.step();
  }
  sim.dispatch({ type: 'StartWave', requestId: 'start' });
  while (!['won', 'lost'].includes(sim.snapshot().phase) && sim.snapshot().tick < 10000) { sim.step(); sim.drainEvents(); }
  const s = sim.snapshot();
  writeFileSync('plan/evidence/cp16/pulse-counter.json', JSON.stringify({ fixture: '30 Level-1 armored / 20 tick spacing; 1650 budget', seed: 1612, snapshot: s }, null, 2));
  expect(s.phase).toBe('lost');
});
