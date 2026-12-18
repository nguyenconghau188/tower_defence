import { describe, expect, it } from 'vitest';
import { prototypeConfig } from '../data/prototype';
import { createClock } from './clock';
import type { GameConfig } from './config';
import { createSimulation } from './simulation';
import { detachedReadonly } from './types';
import type { Command, SimEvent } from './types';
import { coreTowers, allTowers } from '../data/towers';
import { coreEnemies, allEnemies } from '../data/enemies';

describe('CP-12 full roster integration', () => {
  for (const tower of allTowers) for (const enemy of allEnemies) {
    it(`deterministically operates ${tower.type} against ${enemy.type}`, () => {
      function run() {
        const sim = createSimulation({ ...prototypeConfig, startingMoney: 1000, towers: allTowers, enemies: allEnemies,
          waves: [{ spawns: [{ atTick: 0, enemyType: enemy.type }] }] }, 12);
        sim.dispatch({ type: 'BuildTower', requestId: 'b', towerType: tower.type, cell: { x: 1, z: tower.type==='railgun'?2:1 } });
        sim.dispatch({ type: 'StartWave', requestId: 's' });
        const events: SimEvent[] = [];
        for (let i = 0; i < 1500 && !['won', 'lost'].includes(sim.snapshot().phase); i++) {
          expect(sim.step().every(r => r.accepted)).toBe(true);
          events.push(...sim.drainEvents());
        }
        expect(sim.snapshot().phase).toBe('won');
        const groundOnly = !['gatling','missile','laser'].includes(tower.type);
        const canFire = enemy.type==='flash' ? tower.type==='gatling' : enemy.type !== 'wasp' || !groundOnly;
        expect(events.some(e => e.type === 'ShotFired')).toBe(canFire);
        if (!canFire) expect(events.some(e => e.type === 'EnemyEscaped')).toBe(true);
        return { snapshot: sim.snapshot(), events };
      }
      expect(run()).toEqual(run());
    });
  }

  function laserSim(cooldownTicks: number) {
    const tower = allTowers[6];
    const sim = createSimulation({ ...prototypeConfig, towers: [{ ...tower, levels: [{ ...tower.levels[0],
      stats: { ...tower.levels[0].stats, damage: 1, range: 50, cooldownTicks,
        weapon: { kind: 'laser', rampTicks: 2, maxMultiplier: 3 } } }] }],
      enemies: [{ ...allEnemies[0], maxHp: 100, speed: .01 }],
      waves: [{ spawns: [{ atTick: 0, enemyType: 'swarm' }] }] }, 0);
    sim.dispatch({ type: 'BuildTower', requestId: 'b', towerType: 'laser', cell: { x: 1, z: 1 } });
    sim.dispatch({ type: 'StartWave', requestId: 's' });
    return sim;
  }
  it('laser ramps at cooldown 1 and across cooldown gaps without accidental per-shot resets', () => {
    for (const cooldown of [1, 3]) {
      const sim = laserSim(cooldown);
      sim.step();
      const old = sim.snapshot();
      expect(old.enemies[0].hp).toBe(99);
      for (let i = 0; i < cooldown; i++) sim.step();
      expect(sim.snapshot().enemies[0].hp).toBe(cooldown === 1 ? 97 : 96);
      expect(sim.snapshot().towers[0].aimPoint).toEqual(sim.snapshot().enemies[0].position);
      expect(old.enemies[0].hp).toBe(99);
    }
  });

  function resetLaserConfig(enemies: GameConfig['enemies'], spawns: GameConfig['waves'][number]['spawns'], range = 50): GameConfig {
    const tower = allTowers[6];
    return { ...prototypeConfig, towers: [{ ...tower, levels: [{ ...tower.levels[0], stats: {
      ...tower.levels[0].stats, range, damage: 1, weapon: { kind: 'laser', rampTicks: 2, maxMultiplier: 3 },
    } }] }], enemies, waves: [{ spawns }] };
  }
  function startLaser(config: GameConfig) {
    const sim = createSimulation(config, 0);
    sim.dispatch({ type: 'BuildTower', requestId: 'b', towerType: 'laser', cell: { x: 1, z: 1 } });
    sim.dispatch({ type: 'StartWave', requestId: 's' });
    return sim;
  }
  it('keeps the beam on the flying queen as she summons faster escorts', () => {
    const sim = startLaser(resetLaserConfig(allEnemies, [{ atTick: 0, enemyType: 'wasp', boss: 'queen' }]));
    for (let i=0; i<165; i++) sim.step();
    const { enemies, towers } = sim.snapshot();
    const queen = enemies.find(e=>e.boss==='queen')!;
    expect(enemies).toHaveLength(3);
    expect(towers[0].targetId).toBe(queen.id);
    expect(queen.status?.slow?.factor).toBeCloseTo(.8);
    expect(queen.hp).toBeLessThan(queen.maxHp);
    expect(enemies.filter(e=>!e.boss).every(e=>e.hp===e.maxHp)).toBe(true);
    expect(sim.drainEvents()).toContainEqual(expect.objectContaining({type:'ShotFired',airborne:true}));
  });
  it('runtime laser clears aim on death and restarts the next target at base damage', () => {
    const sim = startLaser(resetLaserConfig([{ ...allEnemies[0], maxHp: 3, speed: .01 }],
      [{ atTick: 0, enemyType: 'swarm' }, { atTick: 2, enemyType: 'swarm' }]));
    sim.step(); sim.step();
    expect(sim.snapshot().towers[0]).toMatchObject({ targetId: null, aimPoint: null });
    expect(sim.snapshot().enemies).toEqual([]);
    sim.step();
    expect(sim.snapshot().enemies[0].hp).toBe(2);
  });
  it('runtime laser switches to a more advanced enemy at base damage', () => {
    const sim = startLaser(resetLaserConfig([{ ...allEnemies[0], maxHp: 100, speed: .03 },
      { ...allEnemies[1], maxHp: 100, speed: 30 }],
      [{ atTick: 0, enemyType: 'swarm' }, { atTick: 1, enemyType: 'runner' }]));
    sim.step(); sim.step();
    const snapshot = sim.snapshot();
    expect(snapshot.enemies.map(e => e.hp)).toEqual([99, 99]);
    expect(snapshot.towers[0].targetId).toBe(snapshot.enemies[1].id);
  });
  it('runtime laser clears an out-of-range lock on a non-firing tick', () => {
    const config = resetLaserConfig([{ ...allEnemies[0], maxHp: 100, speed: 30 }],
      [{ atTick: 0, enemyType: 'swarm' }, { atTick: 5, enemyType: 'swarm' }], 2.25);
    const sim = startLaser({ ...config, towers: config.towers.map(t => ({ ...t,
      levels: t.levels.map(l => ({ ...l, stats: { ...l.stats, cooldownTicks: 3 } })) })) });
    sim.step();
    expect(sim.snapshot().towers[0].targetId).not.toBeNull();
    sim.step(); sim.step();
    expect(sim.snapshot().towers[0]).toMatchObject({ targetId: null, aimPoint: null, cooldownTicks: 1 });
    expect(sim.snapshot().enemies[0].hp).toBe(99);
  });

  it('a later same-tick pulse kills all split children without extra bounty or duplicate settlement', () => {
    const direct = allTowers[0], pulse = allTowers[3];
    const towers = [direct, pulse].map(t => ({ ...t, levels: [{ ...t.levels[0], stats: {
      ...t.levels[0].stats, damage: 500, range: 50,
    } }] }));
    const sim = createSimulation({ ...prototypeConfig, startingMoney: 1000, towers, enemies: allEnemies,
      waves: [{ spawns: [{ atTick: 0, enemyType: 'splitter' }] }] }, 0);
    sim.dispatch({ type: 'BuildTower', requestId: 'b1', towerType: 'gatling', cell: { x: 1, z: 1 } });
    sim.dispatch({ type: 'BuildTower', requestId: 'b2', towerType: 'pulse', cell: { x: 2, z: 1 } });
    sim.dispatch({ type: 'StartWave', requestId: 's' });
    sim.step();
    expect(sim.snapshot()).toMatchObject({ phase: 'won', enemies: [], money: 840, baseDurability: 10 });
    const deaths = sim.drainEvents().filter(e => e.type === 'EnemyDied');
    expect(deaths.map(e => e.bounty)).toEqual([20, 0, 0, 0]);
    expect(new Set(deaths.map(e => e.enemyId)).size).toBe(4);
    sim.step();
    expect(sim.snapshot().money).toBe(840);
    expect(sim.drainEvents()).toEqual([]);
  });

  it('electric-resistant runtime enemy receives full electric damage but reduced slow strength and duration', () => {
    const sim = createSimulation({ ...prototypeConfig, towers: allTowers, enemies: allEnemies,
      waves: [{ spawns: [{ atTick: 0, enemyType: 'electricResistant' }] }] }, 0);
    sim.dispatch({ type: 'BuildTower', requestId: 'b', towerType: 'pulse', cell: { x: 1, z: 1 } });
    sim.dispatch({ type: 'StartWave', requestId: 's' });
    sim.step();
    const enemy = sim.snapshot().enemies[0];
    expect(enemy.hp).toBe(110);
    expect(enemy.status?.slow?.factor).toBeCloseTo(.87625, 5);
    expect(enemy.status?.slow?.expiresTick).toBe(9);
  });

  for (const kind of ['direct', 'shell', 'homing', 'pulse', 'electric', 'cone', 'laser', 'burn'] as const) {
    it(`settles ${kind} splitter death once, preserves child progress and blocks completion until child leaks`, () => {
      // Select by weapon kind rather than roster order (pulse/electric etc. retain their public IDs).
      const chosen = kind === 'burn' ? allTowers[5] : allTowers.find(t => t.levels[0].stats.weapon.kind === kind)!;
      const stats = { ...chosen.levels[0].stats,
        damage: kind === 'burn' ? 1 : 200, range: 50, shellSpeed: 10000, cooldownTicks: 10000,
        ...(kind === 'burn' ? { weapon: { kind: 'cone' as const, halfAngle: Math.PI,
          burn: { damage: 200, intervalTicks: 1, durationTicks: 2 } } } : {}) };
      const sim = createSimulation({ ...prototypeConfig, startingMoney: 1000,
        towers: [{ ...chosen, levels: [{ ...chosen.levels[0], stats }] }], enemies: allEnemies,
        waves: [{ spawns: [{ atTick: 0, enemyType: 'splitter' }] }] }, 0);
      sim.dispatch({ type: 'BuildTower', requestId: 'b', towerType: chosen.type, cell: { x: 1, z: 1 } });
      sim.dispatch({ type: 'StartWave', requestId: 's' });
      const events: SimEvent[] = [];
      for (let i = 0; i < 40 && !sim.snapshot().enemies.some(e => e.generation === 1); i++) {
        sim.step(); events.push(...sim.drainEvents());
      }
      const children = sim.snapshot().enemies;
      expect(children).toHaveLength(3);
      expect(sim.snapshot().phase).toBe('combat');
      expect(children.every(e => e.enemyType === 'swarm' && e.generation === 1 && e.bounty === 0)).toBe(true);
      expect(new Set(children.map(e => e.pathDistance)).size).toBe(1);
      expect(children[0].pathDistance).toBeGreaterThan(0);
      const money = 1000 - chosen.levels[0].cost + allEnemies[6].bounty;
      expect(sim.snapshot().money).toBe(money);
      for (let i = 0; i < 500 && sim.snapshot().phase === 'combat'; i++) {
        sim.step(); events.push(...sim.drainEvents());
      }
      expect(sim.snapshot()).toMatchObject({ phase: 'won', money, baseDurability: 7 });
      expect(events.filter(e => e.type === 'EnemyDied')).toHaveLength(1);
      expect(events.filter(e => e.type === 'EnemyEscaped')).toHaveLength(3);
    });
  }

  it('flame and burn traces match at 1x and 2x sim time', () => {
    function run(speed: 1 | 2) {
      const sim = createSimulation({ ...prototypeConfig, towers: allTowers, enemies: allEnemies,
        waves: [{ spawns: [{ atTick: 0, enemyType: 'regenerator' }] }] }, 5);
      sim.dispatch({ type: 'BuildTower', requestId: 'b', towerType: 'flame', cell: { x: 1, z: 2 } });
      sim.dispatch({ type: 'StartWave', requestId: 's' });
      const clock = createClock(); clock.setSpeed(speed);
      const trace = [];
      while (sim.snapshot().tick < 150) {
        const frame = clock.advance(1 / 120);
        for (let i = 0; i < frame.steps && sim.snapshot().tick < 150; i++) {
          sim.step(); trace.push({ snapshot: sim.snapshot(), events: sim.drainEvents() });
        }
      }
      expect(trace.some(t => t.snapshot.enemies.some(e => e.status?.burn))).toBe(true);
      return trace;
    }
    expect(run(1)).toEqual(run(2));
  });
});

describe('CP-11 core combat integration', () => {
  function configFor(towerIndex: number, stats: Partial<GameConfig['towers'][number]['levels'][number]['stats']> = {}): GameConfig {
    const tower = coreTowers[towerIndex];
    return { ...prototypeConfig, startingMoney: 2000,
      towers: [{ ...tower, levels: [{ ...tower.levels[0], stats: { ...tower.levels[0].stats, ...stats } }] }],
      enemies: coreEnemies, waves: [{ spawns: [{ atTick: 0, enemyType: 'runner' }] }] };
  }
  function start(config: GameConfig) {
    const sim = createSimulation(config, 42);
    sim.dispatch({ type: 'BuildTower', requestId: 'build', towerType: config.towers[0].type, cell: { x: 1, z: 1 } });
    sim.dispatch({ type: 'StartWave', requestId: 'wave' });
    return sim;
  }
  for (const tower of coreTowers) for (const enemy of coreEnemies) {
    it(`${tower.type} vs ${enemy.type} runs deterministically to terminal with validated core content`, () => {
      const config: GameConfig = { ...prototypeConfig, towers: coreTowers, enemies: coreEnemies,
        waves: [{ spawns: [{ atTick: 0, enemyType: enemy.type }] }] };
      function run() {
        const sim = createSimulation(config, 17);
        sim.dispatch({ type: 'BuildTower', requestId: 'b', towerType: tower.type, cell: { x: 1, z: 1 } });
        sim.dispatch({ type: 'StartWave', requestId: 'w' });
        const events: SimEvent[] = [];
        for (let i = 0; i < 3000 && sim.snapshot().phase !== 'won' && sim.snapshot().phase !== 'lost'; i++) {
          expect(sim.step().every(result => result.accepted)).toBe(true);
          events.push(...sim.drainEvents());
        }
        expect(['won', 'lost']).toContain(sim.snapshot().phase);
        expect(events.some(event => event.type === 'ShotFired')).toBe(true);
        expect(sim.snapshot().enemies).toHaveLength(0);
        expect(sim.snapshot().projectiles).toHaveLength(0);
        return { snapshot: sim.snapshot(), events };
      }
      expect(run()).toEqual(run());
    });
  }
  it('instant death/bounty is settled before the next tower targets in the same tick', () => {
    const base = configFor(0, { damage: 30, range: 10 });
    const config: GameConfig = { ...base, waves: [{ spawns: [
      { atTick: 0, enemyType: 'runner' }, { atTick: 0, enemyType: 'runner' },
    ] }] };
    const sim = start(config);
    sim.dispatch({ type: 'BuildTower', requestId: 'second', towerType: 'gatling', cell: { x: 2, z: 1 } });
    sim.step();
    const events = sim.drainEvents();
    const shots = events.filter(event => event.type === 'ShotFired');
    const deaths = events.filter(event => event.type === 'EnemyDied');
    expect(shots).toHaveLength(2);
    expect(deaths).toHaveLength(2);
    expect(deaths[0].id).toBeLessThan(shots[1].id);
    expect(new Set(deaths.map(event => event.enemyId)).size).toBe(2);
    expect(sim.snapshot().money).toBe(2000 - 140 + 16);
    expect(sim.snapshot().phase).toBe('won');
  });
  it('homing follows runner movement with immutable snapshots and one impact at current target point', () => {
    const sim = start(configFor(2, { shellSpeed: 6, blastRadius: 0, cooldownTicks: 300 }));
    sim.step();
    const initial = sim.snapshot();
    expect(initial.projectiles[0].kind).toBe('missile');
    const aim = initial.projectiles[0].impactPoint.x;
    sim.step();
    expect(sim.snapshot().projectiles[0].impactPoint.x).toBeGreaterThan(aim);
    expect(initial.projectiles[0].impactPoint.x).toBe(aim);
    for (let i = 0; i < 100 && sim.snapshot().phase === 'combat'; i++) sim.step();
    const events = sim.drainEvents();
    const impacts = events.filter(event => event.type === 'Impact');
    expect(impacts).toHaveLength(1);
    expect(impacts[0].hitEnemyIds).toHaveLength(1);
    expect(events.filter(event => event.type === 'EnemyDied')).toHaveLength(1);
    expect(sim.snapshot().phase).toBe('won');
  });
  for (const radius of [0, 1]) it(`lost-target missile retains last point, detonates once and blocks wave (radius ${radius})`, () => {
    const base = configFor(2, { shellSpeed: 1, cooldownTicks: 1000, blastRadius: radius });
    const config: GameConfig = { ...base,
      towers: [...base.towers, { ...coreTowers[0], levels: [{ ...coreTowers[0].levels[0],
        stats: { ...coreTowers[0].levels[0].stats, damage: 100, range: 10 } }] }] };
    const sim = start(config);
    sim.step();
    sim.step();
    const lastPoint = sim.snapshot().projectiles[0].impactPoint;
    sim.dispatch({ type: 'BuildTower', requestId: 'kill', towerType: 'gatling', cell: { x: 2, z: 1 } });
    sim.step();
    const snapshot = sim.snapshot();
    expect(snapshot.enemies).toHaveLength(0);
    expect(snapshot.phase).toBe('combat');
    expect(snapshot.projectiles[0]).toMatchObject({ kind: 'missile', lostTarget: true, impactPoint: lastPoint });
    const missileId = snapshot.projectiles[0].id;
    for (let i = 0; i < 200 && sim.snapshot().phase === 'combat'; i++) sim.step();
    expect(sim.snapshot().phase).toBe('won');
    expect(sim.snapshot().projectiles).toHaveLength(0);
    const events = sim.drainEvents();
    const impacts = events.filter(event => event.type === 'Impact' && event.projectileId === missileId);
    expect(impacts).toHaveLength(1);
    expect(impacts[0]).toMatchObject({ position: lastPoint, radius, hitEnemyIds: [] });
    expect(events.filter(event => event.type === 'EnemyDied')).toHaveLength(1);
    expect(events.filter(event => event.type === 'WaveEnded')).toHaveLength(1);
    expect(sim.snapshot().money).toBe(2000 - 130 - 70 + 8);
    sim.step();
    expect(sim.drainEvents()).toEqual([]);
  });
  it('escaped target is not reacquired; missile still delays wave completion until fallback impact', () => {
    const base = configFor(2, { shellSpeed: 3, range: 30, cooldownTicks: 1000 });
    const config: GameConfig = { ...base, enemies: [
      { type: 'runner', maxHp: 30, speed: 60, bounty: 8, leakDamage: 1 },
    ] };
    const sim = start(config);
    while (sim.snapshot().tick < 6) sim.step();
    expect(sim.snapshot().enemies).toHaveLength(0);
    expect(sim.snapshot().projectiles[0]).toMatchObject({ kind: 'missile', lostTarget: true });
    const fallback = sim.snapshot().projectiles[0].impactPoint;
    expect(sim.snapshot().phase).toBe('combat');
    for (let i = 0; i < 200 && sim.snapshot().phase === 'combat'; i++) {
      sim.step();
      if (sim.snapshot().projectiles.length) expect(sim.snapshot().projectiles[0].impactPoint).toEqual(fallback);
    }
    const events = sim.drainEvents();
    expect(events.filter(event => event.type === 'EnemyEscaped')).toHaveLength(1);
    expect(events.filter(event => event.type === 'EnemyDied')).toHaveLength(0);
    expect(events.filter(event => event.type === 'Impact')).toHaveLength(1);
    expect(sim.snapshot().baseDurability).toBe(9);
    expect(sim.snapshot().money).toBe(1870);
    expect(sim.snapshot().phase).toBe('won');
  });
  it('mixed missile/shell impacts settle in shared entity-ID order, not weapon buckets', () => {
    const base = configFor(2, { shellSpeed: 300, damage: 100, cooldownTicks: 100 });
    const config: GameConfig = { ...base, towers: [...base.towers,
      { ...coreTowers[1], levels: [{ ...coreTowers[1].levels[0], stats: {
        ...coreTowers[1].levels[0].stats, shellSpeed: 300, deployTicks: 0, damage: 100,
      } }] }] };
    const sim = start(config);
    sim.dispatch({ type: 'BuildTower', requestId: 'tank', towerType: 'tank', cell: { x: 3, z: 0 } });
    sim.step();
    const events = sim.drainEvents();
    const impacts = events.filter(event => event.type === 'Impact');
    expect(impacts).toHaveLength(2);
    expect(impacts[0].projectileId).toBeLessThan(impacts[1].projectileId);
    expect(impacts[0].hitEnemyIds).toHaveLength(1);
    expect(impacts[1].hitEnemyIds).toEqual([]);
    const death = events.find(event => event.type === 'EnemyDied')!;
    expect(death.id).toBeLessThan(impacts[1].id);
  });
  it('pulse directional slow refresh remains a single factor and expires; 1x/2x have identical tick traces', () => {
    const base = configFor(3, { damage: 1, range: 10, cooldownTicks: 3 });
    const config: GameConfig = { ...base, enemies: [{ type: 'runner', maxHp: 500, speed: 3, bounty: 8, leakDamage: 1 }] };
    function run(speed: 1 | 2, fps: number) {
      const sim = start(config), clock = createClock(); clock.setSpeed(speed);
      const trace = [];
      while (sim.snapshot().tick < 20) {
        const frame = clock.advance(1 / fps);
        for (let i = 0; i < frame.steps && sim.snapshot().tick < 20; i++) {
          sim.step(); trace.push({ snapshot: sim.snapshot(), events: sim.drainEvents() });
        }
      }
      return trace;
    }
    const trace = run(1, 60);
    expect(run(2, 144)).toEqual(trace);
    for (const entry of trace) expect(entry.snapshot.enemies[0].status?.slow?.factor).toBeCloseTo(.505);
    expect(trace[3].snapshot.enemies[0].status?.slow?.expiresTick).toBe(34);
    expect(trace[1].snapshot.enemies[0].pathDistance - trace[0].snapshot.enemies[0].pathDistance).toBeCloseTo(.0505);
    expect(trace[3].snapshot.enemies[0].status?.lastDamageTick).toBe(4);
  });
});

it('M2 armor/pierce and regeneration use fixed sim ticks at 1x/2x without changing M1 data', () => {
  const config: GameConfig = { ...prototypeConfig,
    towers: [{ ...prototypeConfig.towers[0], levels: [{ ...prototypeConfig.towers[0].levels[0],
      stats: { ...prototypeConfig.towers[0].levels[0].stats, deployTicks: 0, shellSpeed: 300,
        cooldownTicks: 10, armorPierce: .5, minDamage: 1 } }] }],
    enemies: [{ ...prototypeConfig.enemies[0], maxHp: 500, armor: 20, regenRate: 30, regenDelayTicks: 3 }],
    waves: [{ spawns: [{ atTick: 0, enemyType: 'swarm' }] }],
  };
  function run(speed: 1 | 2, fps: number) {
    const sim = createSimulation(config, 1), clock = createClock(); clock.setSpeed(speed);
    sim.dispatch({ type: 'BuildTower', requestId: 'b', towerType: 'tank', cell: { x: 1, z: 1 } });
    sim.dispatch({ type: 'StartWave', requestId: 'w' });
    const timeline = [];
    while (sim.snapshot().tick < 30) {
      const frame = clock.advance(1 / fps);
      for (let i = 0; i < frame.steps && sim.snapshot().tick < 30; i++) {
        sim.step(); timeline.push({ snapshot: sim.snapshot(), events: sim.drainEvents() });
      }
    }
    return timeline;
  }
  const timeline = run(1, 60);
  expect(timeline[0].snapshot.enemies[0].hp).toBe(470);
  expect(timeline[2].snapshot.enemies[0].hp).toBe(470);
  expect(timeline[3].snapshot.enemies[0].hp).toBe(471);
  expect(run(2, 144)).toEqual(timeline);
});

describe('simulation foundation', () => {
  it('starts at tick zero in preparing with no active wave or entities', () => {
    const sim = createSimulation(prototypeConfig, 0);
    expect(sim.snapshot()).toEqual({
      tick: 0, phase: 'preparing', money: 300, baseDurability: 10,
      abilities:{freeze:0,surge:0,nuclear:0},intermissionTick:0,
      wave: { current: 0, completed: 0, total: 2, elapsedTicks: 0, pendingSpawns: 0, next: 1 },
      towers: [], enemies: [], projectiles: [],
    });
    expect(sim.snapshot()).toBe(sim.snapshot());
    expect(sim.step()).toEqual([]);
    expect(sim.snapshot().tick).toBe(1);
    expect(sim.snapshot().phase).toBe('preparing');
  });
  it('queues copied commands, processes FIFO once, and reserves rejected request IDs', () => {
    const sim = createSimulation(prototypeConfig, 1);
    const command: Command = { type: 'BuildTower', requestId: 'build', towerType: 'tank', cell: { x: 1, z: 1 } };
    const initial = sim.snapshot();
    sim.dispatch(command);
    (command as { requestId: string }).requestId = 'mutated';
    (command.cell as { x: number }).x = 9;
    sim.dispatch({ type: 'StartWave', requestId: 'wave' });
    sim.dispatch({ type: 'SellTower', requestId: 'build', towerId: 1 });
    expect(sim.snapshot()).toBe(initial);
    expect(sim.step()).toEqual([
      { requestId: 'build', tick: 1, accepted: true, entityId: 1 },
      { requestId: 'wave', tick: 1, accepted: true },
      { requestId: 'build', tick: 1, accepted: false, reason: 'DUPLICATE_REQUEST' },
    ]);
    sim.dispatch({ type: 'UpgradeTower', requestId: 'wave', towerId: 1 });
    expect(sim.step()).toEqual([{ requestId: 'wave', tick: 2, accepted: false, reason: 'DUPLICATE_REQUEST' }]);
    expect(sim.step()).toEqual([]);
    expect(sim.snapshot().money).toBe(200);
    expect(sim.snapshot().towers[0].cell).toEqual({ x: 1, z: 1 });
    expect(sim.snapshot().wave.current).toBe(1);
    expect(sim.drainEvents()).toEqual([{ id: 1, tick: 1, type: 'TowerBuilt', towerId: 1,
      towerType: 'tank', position: { x: 2, z: 2 } }]);
    expect(sim.drainEvents()).toEqual([]);
  });
  it('detaches/freezes snapshot trees, config, results and event payload DTOs', () => {
    const config = structuredClone(prototypeConfig);
    const sim = createSimulation(config, 3);
    const old = sim.snapshot();
    (config as { startingMoney: number }).startingMoney = 999;
    (config.waves as unknown as unknown[]).push({ spawns: [] });
    expect(() => { (old.wave as { next: number }).next = 99; }).toThrow();
    expect(() => { (old.towers as unknown[]).push({}); }).toThrow();
    sim.dispatch({ type: 'StartWave', requestId: 'start' });
    const results = sim.step();
    expect(Object.isFrozen(results)).toBe(true);
    expect(Object.isFrozen(results[0])).toBe(true);
    sim.drainEvents();
    expect(old.tick).toBe(0);
    expect(old.money).toBe(300);
    expect(sim.snapshot().wave.total).toBe(2);
    const payload: SimEvent = { id: 1, tick: 1, type: 'Impact', projectileId: 2,
      position: { x: 1, z: 2 }, radius: 3, hitEnemyIds: [4] };
    const detached = detachedReadonly(payload);
    expect(detached).not.toBe(payload);
    expect(detached.position).not.toBe(payload.position);
    expect(() => { (detached.hitEnemyIds as number[]).push(5); }).toThrow();
  });
  it('rejects invalid config/seed before returning an instance', () => {
    expect(() => createSimulation({ ...prototypeConfig, startingMoney: NaN }, 0)).toThrow('config.startingMoney');
    for (const seed of [-1, 1.5, NaN, Infinity, 0x100000000]) {
      expect(() => createSimulation(prototypeConfig, seed)).toThrow('seed');
    }
    expect(() => createSimulation(prototypeConfig, 0xffffffff)).not.toThrow();
  });
  it('restarts by constructing a clean independent simulation, including queues/deduplication', () => {
    const old = createSimulation(prototypeConfig, 7);
    old.dispatch({ type: 'StartWave', requestId: 'same' });
    old.step();
    old.dispatch({ type: 'StartWave', requestId: 'stale' });
    const fresh = createSimulation(prototypeConfig, 7);
    expect(fresh.snapshot().tick).toBe(0);
    expect(fresh.drainEvents()).toEqual([]);
    expect(fresh.step()).toEqual([]);
    fresh.dispatch({ type: 'StartWave', requestId: 'same' });
    expect(fresh.step()[0]).toMatchObject({ accepted: true });
    expect(old.step()[0]).toMatchObject({ requestId: 'stale' });
    expect(fresh.snapshot().tick).toBe(2);
  });
  it('replays the same beforeTick log identically across render rates and 1x/2x', () => {
    const log: { beforeTick: number; command: Command }[] = [
      { beforeTick: 1, command: { type: 'StartWave', requestId: 'a' } },
      { beforeTick: 3, command: { type: 'BuildTower', requestId: 'b', towerType: 'tank', cell: { x: 2, z: 1 } } },
      { beforeTick: 3, command: { type: 'StartWave', requestId: 'a' } },
      { beforeTick: 9, command: { type: 'UpgradeTower', requestId: 'c', towerId: 1 } },
    ];
    function replay(fps: number, speed: 1 | 2) {
      const sim = createSimulation(prototypeConfig, 42), clock = createClock();
      clock.setSpeed(speed);
      const trace = [];
      let frames = 0;
      while (sim.snapshot().tick < 30 && frames++ < 1000) {
        const { steps } = clock.advance(1 / fps);
        for (let i = 0; i < steps && sim.snapshot().tick < 30; i++) {
          const next = sim.snapshot().tick + 1;
          for (const entry of log) if (entry.beforeTick === next) sim.dispatch(entry.command);
          trace.push({ results: sim.step(), events: sim.drainEvents(), snapshot: sim.snapshot() });
        }
      }
      expect(trace).toHaveLength(30);
      return trace;
    }
    const baseline = replay(60, 1);
    expect(replay(144, 1)).toEqual(baseline);
    expect(replay(60, 2)).toEqual(baseline);
    expect(replay(20, 2)).toEqual(baseline);
  });
  it('invalidates cached snapshot when blocked build query precedes match loss in combat', () => {
    const config: GameConfig = {
      ...prototypeConfig,
      baseDurability: 1,
      enemies: [{ ...prototypeConfig.enemies[0], speed: 165 }],
      waves: [{ spawns: [{ atTick: 0, enemyType: 'swarm' }] }],
    };
    const sim = createSimulation(config, 0);

    sim.dispatch({ type: 'StartWave', requestId: 'start' });
    const step1Results = sim.step();
    expect(step1Results[0]).toMatchObject({ accepted: true });
    expect(sim.snapshot().phase).toBe('combat');
    expect(sim.snapshot().baseDurability).toBe(1);
    expect(sim.snapshot().enemies).toHaveLength(1);

    // Cell {x: 0, z: 0} is in prototypeConfig.grid.blockedCells
    sim.dispatch({ type: 'BuildTower', requestId: 'blocked-build', towerType: 'tank', cell: { x: 0, z: 0 } });
    const step2Results = sim.step();
    expect(step2Results[0]).toMatchObject({ accepted: false, reason: 'BLOCKED_CELL' });

    const events = sim.drainEvents();
    expect(events.map(e => e.type)).toEqual(['EnemyEscaped', 'MatchEnded']);
    const matchEnded = events.find(e => e.type === 'MatchEnded') as Extract<SimEvent, { type: 'MatchEnded' }>;
    expect(matchEnded.outcome).toBe('lost');

    const snap = sim.snapshot();
    expect(snap.phase).toBe('lost');
    expect(snap.baseDurability).toBe(0);
    expect(snap.enemies).toHaveLength(0);
  });
  it('invalidates cached snapshot when occupied build query occurs during tower deployment in preparation', () => {
    const config: GameConfig = {
      ...prototypeConfig,
      towers: [{
        ...prototypeConfig.towers[0],
        levels: [{
          ...prototypeConfig.towers[0].levels[0],
          stats: {
            ...prototypeConfig.towers[0].levels[0].stats,
            deployTicks: 2,
          },
        }],
      }],
    };

    const sim = createSimulation(config, 0);

    // Tick 1: Build tank at cell (1, 1) during preparing phase
    sim.dispatch({ type: 'BuildTower', requestId: 'build-1', towerType: 'tank', cell: { x: 1, z: 1 } });
    const step1Results = sim.step();
    expect(step1Results[0]).toMatchObject({ accepted: true });
    expect(sim.snapshot().towers[0]).toMatchObject({
      state: 'deploying',
      deployProgress: 0,
    });

    // Tick 2: Blocked/occupied build attempt at the same cell (1, 1)
    sim.dispatch({ type: 'BuildTower', requestId: 'build-2', towerType: 'tank', cell: { x: 1, z: 1 } });
    const step2Results = sim.step();
    expect(step2Results[0]).toMatchObject({ accepted: false, reason: 'OCCUPIED' });
    expect(sim.snapshot().towers[0]).toMatchObject({
      state: 'deploying',
      deployProgress: 0.5,
    });

    // Tick 3: Another occupied build attempt at cell (1, 1)
    sim.dispatch({ type: 'BuildTower', requestId: 'build-3', towerType: 'tank', cell: { x: 1, z: 1 } });
    const step3Results = sim.step();
    expect(step3Results[0]).toMatchObject({ accepted: false, reason: 'OCCUPIED' });

    const snap = sim.snapshot();
    expect(snap.towers[0]).toMatchObject({
      state: 'ready',
      deployProgress: 1,
    });
  });

  it('naturally loses prototypeConfig when no defense is built', () => {
    const sim = createSimulation(prototypeConfig, 0);
    const runUntil = (phases: readonly string[], maxTicks = 2000) => {
      const events: SimEvent[] = [];
      for (let i = 0; i < maxTicks && !phases.includes(sim.snapshot().phase); i++) {
        sim.step();
        events.push(...sim.drainEvents());
      }
      return events;
    };

    sim.dispatch({ type: 'StartWave', requestId: 'wave-1' });
    sim.step();
    const wave1Events = [
      ...sim.drainEvents(),
      ...runUntil(['intermission', 'won', 'lost']),
    ];
    expect(sim.snapshot().phase).toBe('intermission');
    expect(sim.snapshot().baseDurability).toBe(6);
    expect(wave1Events.filter(e => e.type === 'EnemyEscaped')).toHaveLength(4);

    sim.dispatch({ type: 'StartWave', requestId: 'wave-2' });
    sim.step();
    const wave2Events = [
      ...sim.drainEvents(),
      ...runUntil(['won', 'lost']),
    ];
    expect(sim.snapshot().phase).toBe('lost');
    expect(sim.snapshot().baseDurability).toBe(0);
    expect(wave2Events.find(e => e.type === 'MatchEnded')).toMatchObject({
      type: 'MatchEnded',
      outcome: 'lost',
    });
  });

  it('wins prototypeConfig with a single tank placed at { x: 4, z: 1 }', () => {
    const sim = createSimulation(prototypeConfig, 0);
    const runUntil = (phases: readonly string[], maxTicks = 2000) => {
      const events: SimEvent[] = [];
      for (let i = 0; i < maxTicks && !phases.includes(sim.snapshot().phase); i++) {
        sim.step();
        events.push(...sim.drainEvents());
      }
      return events;
    };

    sim.dispatch({ type: 'BuildTower', requestId: 'build-tank', towerType: 'tank', cell: { x: 4, z: 1 } });
    sim.dispatch({ type: 'StartWave', requestId: 'wave-1' });
    const startResults = sim.step();
    expect(startResults.every(r => r.accepted)).toBe(true);

    const wave1Events = [
      ...sim.drainEvents(),
      ...runUntil(['intermission', 'won', 'lost']),
    ];
    expect(sim.snapshot().phase).toBe('intermission');
    expect(sim.snapshot().baseDurability).toBe(10);
    expect(wave1Events.some(e => e.type === 'Impact' && e.hitEnemyIds.length > 1)).toBe(true);

    sim.dispatch({ type: 'StartWave', requestId: 'wave-2' });
    sim.step();
    const wave2Events = [
      ...sim.drainEvents(),
      ...runUntil(['won', 'lost']),
    ];
    expect(sim.snapshot().phase).toBe('won');
    expect(sim.snapshot().baseDurability).toBe(10);
    expect(wave2Events.find(e => e.type === 'MatchEnded')).toMatchObject({
      type: 'MatchEnded',
      outcome: 'won',
    });
  });
});
