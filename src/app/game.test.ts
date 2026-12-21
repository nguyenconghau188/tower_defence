import { describe, it, expect, vi, afterEach } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { createGame, type GameControls, type GameUpdate } from './game';
import { prototypeConfig } from '../data/prototype';
import { allTowers } from '../data/towers';
import type { GameConfig } from '../sim/config';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { Scene } from '@babylonjs/core/scene';
// App continuity tests isolate the asynchronous asset boundary; real GLB/rig
// sampling and late completion are tested in creatureView.test.ts and Chrome.
vi.mock('../view/creatureView', () => ({ createCreatureView: (scene: Scene) => {
  const meshes = new Map<number, ReturnType<typeof CreateSphere>>();
  return { render(previous: import('../sim/types').SimSnapshot, current: import('../sim/types').SimSnapshot, alpha: number) {
    for (const e of current.enemies) { let m = meshes.get(e.id); if (!m) { m = CreateSphere(`enemy-${e.id}`, {}, scene); meshes.set(e.id,m); }
      const old=previous.enemies.find(o=>o.id===e.id); m.position.x=old ? old.position.x+(e.position.x-old.position.x)*alpha:e.position.x; }
  }, dispose() { for (const m of meshes.values()) m.dispose(); } };
} }));

afterEach(() => vi.restoreAllMocks());
function setup(config: GameConfig = prototypeConfig) {
  const engine = new NullEngine();
  let render = () => {};
  vi.spyOn(engine, 'runRenderLoop').mockImplementation(callback => { render = callback; });
  vi.spyOn(engine, 'stopRenderLoop');
  let now = 0; vi.spyOn(performance, 'now').mockImplementation(() => now);
  const canvas = new EventTarget() as HTMLCanvasElement;
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 600 } as DOMRect);
  const win = new EventTarget(); const doc = Object.assign(new EventTarget(), { hidden: false });
  const batches: GameUpdate[] = [], controls: GameControls[] = [], disposers: ReturnType<typeof vi.fn>[] = [];
  const game = createGame({ canvas, hudRoot: {} as HTMLElement, engine, host: { window: win, document: doc }, config,
    mountHud(_root, api, _initial, subscribe) { controls.push(api); subscribe(update => batches.push(update)); const dispose = vi.fn(); disposers.push(dispose); return { dispose }; },
  });
  return { game, engine, canvas, win, doc, batches, controls, disposers, frame(ms: number) { now += ms; render(); } };
}
describe('app clock/event/lifecycle integration', () => {
  it('guards upgrade/sell by pause and epoch, clears sold inspection and disposes upgraded rigs on restart', () => {
    const s = setup({ ...prototypeConfig, towers: allTowers, startingMoney: 10000 });
    s.frame(0); s.game.buildAt({ x: 4, z: 1 }); s.frame(40);
    const id = s.game.getState().snapshot.towers[0].id;
    expect(s.game.getState().inspectedTowerId).toBe(id);
    s.game.setPaused(true);
    expect(s.game.upgradeTower(id)).toBeNull(); expect(s.game.sellTower(id)).toBeNull();
    s.game.setPaused(false); s.frame(0);
    expect(s.game.upgradeTower(id)).toMatch(/^0:/); s.frame(40);
    expect(s.game.getState().snapshot.towers[0].level).toBe(2);
    expect(s.engine.scenes[0].meshes.some(m => m.name.startsWith('reactive-armor'))).toBe(true);
    s.game.sellTower(id); s.frame(40);
    expect(s.game.getState().inspectedTowerId).toBeNull();
    expect(s.engine.scenes[0].meshes.some(m => m.name === `body-${id}`)).toBe(false);
    const old = s.controls[0];
    s.game.buildAt({ x: 4, z: 1 }); s.frame(40);
    const nextId = s.game.getState().snapshot.towers[0].id;
    s.game.upgradeTower(nextId); s.frame(40);
    const oldScene = s.engine.scenes[0], parts = [...oldScene.meshes];
    s.game.restart();
    expect(parts.every(m => m.isDisposed())).toBe(true);
    expect(old.upgradeTower(nextId)).toBeNull(); expect(old.sellTower(nextId)).toBeNull();
    expect(s.game.getState().snapshot.towers).toEqual([]);
    s.game.dispose();
  });
  it('aggregates every tick result/event exactly once, and blocks commands and visual/sim time while paused', () => {
    const s = setup(); s.frame(0);
    s.game.buildAt({ x: 4, z: 1 }); s.game.startWave(); s.frame(110);
    expect(s.game.getState().snapshot.tick).toBe(3);
    expect(s.batches.at(-1)!.results).toHaveLength(2);
    expect(s.batches.at(-1)!.events.map(e => e.type)).toContain('TowerBuilt');
    const all = s.batches.flatMap(b => b.events); expect(new Set(all.map(e => e.id)).size).toBe(all.length);
    s.frame(1); expect(s.batches.at(-1)!.events).toHaveLength(0);
    s.game.setPaused(true); const snapshot = s.game.getState().snapshot;
    expect(s.game.startWave()).toBeNull(); expect(s.game.buildAt({ x: 8, z: 0 })).toBeNull();
    s.frame(1000); s.frame(1000); expect(s.game.getState().snapshot).toEqual(snapshot);
    s.game.setPaused(false); s.frame(5000); expect(s.game.getState().snapshot.tick).toBe(3);
    s.game.setSpeed(2); s.frame(100); expect(s.game.getState().snapshot.tick).toBe(9);
    s.doc.hidden = true; s.doc.dispatchEvent(new Event('visibilitychange')); s.frame(5000);
    s.doc.hidden = false; s.doc.dispatchEvent(new Event('visibilitychange')); s.frame(5000);
    expect(s.game.getState().snapshot.tick).toBe(9);
    s.game.dispose();
  });
  it('carries events from different ticks of one frame, not merely the final drain', () => {
    const s = setup({ ...prototypeConfig, enemies: [{ ...prototypeConfig.enemies[0], speed: 400 }], waves: [{ spawns: [0, 1, 2].map(atTick => ({ atTick, enemyType: 'swarm' as const })) }, prototypeConfig.waves[1]] });
    s.frame(0); s.game.startWave(); s.frame(110);
    const events = s.batches.flatMap(b => b.events);
    expect(s.batches.at(-1)!.events.filter(e => e.type === 'EnemyEscaped').map(e => e.tick)).toEqual([1, 2, 3]);
    expect(events.filter(e => e.type === 'EnemyEscaped')).toHaveLength(3);
    expect(events.filter(e => e.type === 'WaveEnded')).toHaveLength(1);
    expect(new Set(events.map(e => e.id)).size).toBe(events.length);
    expect(s.game.getState().snapshot.phase).toBe('intermission'); s.game.dispose();
  });
  it('reschedules the render loop after an interrupted frame on restart', () => {
    const s = setup();
    s.game.subscribe(() => { throw new Error('interrupted frame'); });
    expect(() => s.frame(16)).toThrow('interrupted frame');
    const frame = vi.mocked(s.engine.runRenderLoop).mock.calls[0][0];
    s.game.restart();
    expect(s.engine.stopRenderLoop).toHaveBeenCalledWith(frame);
    expect(s.engine.runRenderLoop).toHaveBeenCalledTimes(2);
    expect(s.engine.runRenderLoop).toHaveBeenLastCalledWith(frame);
    s.frame(0);
    s.frame(100);
    expect(s.game.getState().snapshot.tick).toBeGreaterThan(0);
    s.game.dispose();
  });
  it('restarts five times without scene/listener duplication, invalidates old HUD intents/subscriptions and disposes once', () => {
    const s = setup(); const add = vi.spyOn(s.canvas, 'addEventListener'); const remove = vi.spyOn(s.canvas, 'removeEventListener');
    const old = s.controls[0]; const staleListener = vi.fn(); s.game.subscribe(staleListener);
    for (let i = 0; i < 5; i++) { s.game.setPaused(true); s.game.setSpeed(2); s.game.restart(); expect(s.engine.scenes).toHaveLength(1); expect(s.game.getState()).toMatchObject({ paused: false, speed: 1, hoverCell: null, preview: null, snapshot: { tick: 0, towers: [] } }); }
    staleListener.mockClear(); expect(old.startWave()).toBeNull(); old.restart();
    s.frame(0); s.frame(100); expect(s.game.getState().snapshot.phase).toBe('preparing'); expect(staleListener).not.toHaveBeenCalled();
    const events = ['pointermove', 'pointerdown', 'pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave', 'wheel'];
    for (const type of events) {
      expect(add.mock.calls.filter(([name]) => name === type)).toHaveLength(5);
      expect(remove.mock.calls.filter(([name]) => name === type)).toHaveLength(5);
    }
    s.game.dispose(); s.game.dispose(); expect(remove).toHaveBeenCalledTimes(6 * events.length);
    expect(s.disposers.every(d => d.mock.calls.length === 1)).toBe(true);
    expect(s.engine.scenes).toHaveLength(0); expect(s.engine.stopRenderLoop).toHaveBeenCalled();
  });
  it('preserves presentation continuity (mesh positions, recoil, and deploy) across pause/resume and visibility transitions', () => {
    // Config with fast deploy and firing to test recoil alongside enemy and deploy progress
    const activeConfig: GameConfig = {
      ...prototypeConfig,
      towers: [{
        ...prototypeConfig.towers[0],
        levels: [{
          ...prototypeConfig.towers[0].levels[0],
          stats: { ...prototypeConfig.towers[0].levels[0].stats, deployTicks: 0, cooldownTicks: 10, shellSpeed: 20 },
        }],
      }],
    };
    const s = setup(activeConfig);
    s.frame(0);
    s.game.buildAt({ x: 4, z: 1 });
    s.game.startWave();

    // Advance 125ms = 3.75 ticks -> 3 steps (ticks 1, 2, 3), remainder alpha = 0.75
    s.frame(125);
    expect(s.game.getState().snapshot.tick).toBe(3);

    // Enemy spawned at tick 0: find by current enemy id
    const enemyId = s.game.getState().snapshot.enemies[0].id;
    const enemy = s.engine.scenes[0].meshes.find(m => m.name === `enemy-${enemyId}`);
    expect(enemy).toBeDefined();
    expect(enemy!.position.x).toBeCloseTo(0.6375, 4);

    // Tank barrel recoil: shot at tick 1, visualTime = 3 - 1 + 0.75 = 2.75. Age = 1.75.
    const barrel = s.engine.scenes[0].meshes.find(m => m.name === 'barrel-1');
    expect(barrel).toBeDefined();
    const recoilAge = 2.75 - 1; // 1.75
    const expectedBarrelZ = 0.48 - 0.22 * (1 - recoilAge / 6);
    expect(barrel!.position.z).toBeCloseTo(expectedBarrelZ, 4);

    // Pause freezes the picture
    s.game.setPaused(true);
    s.frame(100);
    expect(enemy!.position.x).toBeCloseTo(0.6375, 4);
    expect(barrel!.position.z).toBeCloseTo(expectedBarrelZ, 4);

    // Resume: presentation continuity must be preserved (must NOT backstep to 0.6000 or rewind recoil)
    s.game.setPaused(false);
    s.frame(0);
    expect(s.game.getState().snapshot.tick).toBe(3);
    expect(enemy!.position.x).toBeCloseTo(0.6375, 4);
    expect(barrel!.position.z).toBeCloseTo(expectedBarrelZ, 4);

    // Visibility transition (tab hidden, background wall time elapsed, tab restored)
    s.doc.hidden = true;
    s.doc.dispatchEvent(new Event('visibilitychange'));
    s.frame(5000); // 5000ms wall time discarded
    expect(s.game.getState().snapshot.tick).toBe(3);

    s.doc.hidden = false;
    s.doc.dispatchEvent(new Event('visibilitychange'));
    s.frame(0);
    // Wall time backlog was discarded (tick remains 3), presentation continuity preserved
    expect(s.game.getState().snapshot.tick).toBe(3);
    expect(enemy!.position.x).toBeCloseTo(0.6375, 4);
    expect(barrel!.position.z).toBeCloseTo(expectedBarrelZ, 4);

    // Standard prototype deploy regression (non-zero deployTicks)
    s.game.dispose();

    const standard = setup(prototypeConfig);
    standard.frame(0);
    standard.game.buildAt({ x: 4, z: 1 });
    standard.game.startWave();
    standard.frame(125); // tick 3, alpha 0.75
    expect(standard.game.getState().snapshot.tick).toBe(3);

    const stdEnemyId = standard.game.getState().snapshot.enemies[0].id;
    const stdEnemy = standard.engine.scenes[0].meshes.find(m => m.name === `enemy-${stdEnemyId}`);
    expect(stdEnemy!.position.x).toBeCloseTo(0.6375, 4);
    const body = standard.engine.scenes[0].meshes.find(m => m.name === 'body-1');
    // Built at tick 1: tick 2 is 1/30, tick 3 is 2/30. At alpha 0.75 -> 1.75 / 30.
    expect(body!.isEnabled()).toBe(false);
    const base = standard.engine.scenes[0].getMeshByName('build-base')!;
    const t = (1.75 / 30) / .13;
    const expectedWidth = .35 + .65 * t * t * (3 - 2 * t);
    expect(base.scaling.x).toBeCloseTo(expectedWidth, 4);

    standard.game.setPaused(true);
    standard.frame(50);
    expect(stdEnemy!.position.x).toBeCloseTo(0.6375, 4);
    expect(base.scaling.x).toBeCloseTo(expectedWidth, 4);

    standard.game.setPaused(false);
    standard.frame(0);
    expect(stdEnemy!.position.x).toBeCloseTo(0.6375, 4);
    expect(base.scaling.x).toBeCloseTo(expectedWidth, 4);

    // Forward progression after unpause continues smoothly
    standard.frame(10); // 10ms + 25ms remainder = 35ms > SIM_DT (33.3ms) -> tick 4
    expect(standard.game.getState().snapshot.tick).toBe(4);
    expect(stdEnemy!.position.x).toBeGreaterThan(0.6375);
    expect(base.scaling.x).toBeGreaterThan(expectedWidth);

    standard.game.dispose();
  });
  it('preserves live effect presentation continuity (scaling and visibility) across pause/resume and visibility transitions until expiry while match is running', () => {
    // Tank with instant deploy, 100 cooldown so only one shot is fired, shellSpeed 20
    // Enemy with high HP so it survives the hit; wave has subsequent spawn to keep combat active
    const effectConfig: GameConfig = {
      ...prototypeConfig,
      towers: [{
        ...prototypeConfig.towers[0],
        levels: [{
          ...prototypeConfig.towers[0].levels[0],
          stats: { ...prototypeConfig.towers[0].levels[0].stats, deployTicks: 0, cooldownTicks: 100, shellSpeed: 20 },
        }],
      }],
      enemies: [{ ...prototypeConfig.enemies[0], maxHp: 100 }],
    };
    const s = setup(effectConfig);
    s.frame(0);
    s.game.buildAt({ x: 4, z: 1 });
    s.game.startWave();

    // Advance 200ms (6 ticks: ticks 1..6, alpha 0)
    s.frame(200);
    expect(s.game.getState().snapshot.tick).toBe(6);

    // Advance 125ms = 3.75 ticks -> 3 steps (ticks 7, 8, 9), alpha = 0.75
    // Shell fired at tick 1 travels 7 ticks and impacts at tick 8.
    s.frame(125);
    expect(s.game.getState().snapshot.tick).toBe(9);
    expect(s.game.getState().snapshot.phase).toBe('combat');

    // Verify Impact event occurred at tick 8 and effect mesh exists with name effect-${event.id}
    const impactEvent = s.batches.flatMap(b => b.events).find(e => e.type === 'Impact');
    expect(impactEvent).toBeDefined();
    expect(impactEvent!.tick).toBe(8);
    const effectMesh = s.engine.scenes[0].meshes.find(m => m.name === `effect-${impactEvent!.id}`);
    expect(effectMesh).toBeDefined();

    // Effect was born at impact tick 8 with duration 12 and blast radius 1.5.
    // At tick 9, alpha 0.75: visualTime = 9 - 1 + 0.75 = 8.75.
    // Progress p = (8.75 - 8) / 12 = 0.0625.
    // Expected scale = 1.5 * 2 * (0.25 + 0.0625 * 0.75) = 3 * 0.296875 = 0.890625 (> 0.75 initial).
    // Expected visibility = 1 - 0.0625 = 0.9375 (< 1.0 initial).
    const initialScale = 1.5 * 2 * 0.25; // 0.75
    expect(effectMesh!.scaling.x).toBeCloseTo(0.890625, 4);
    expect(effectMesh!.scaling.y).toBeCloseTo(0.890625, 4);
    expect(effectMesh!.scaling.z).toBeCloseTo(0.890625, 4);
    expect(effectMesh!.scaling.x).toBeGreaterThan(initialScale);
    expect(effectMesh!.visibility).toBeCloseTo(0.9375, 4);
    expect(effectMesh!.visibility).toBeLessThan(1.0);

    // Pausing freezes effect presentation identically
    s.game.setPaused(true);
    s.frame(100);
    expect(s.game.getState().snapshot.tick).toBe(9);
    expect(effectMesh!.scaling.x).toBeCloseTo(0.890625, 4);
    expect(effectMesh!.visibility).toBeCloseTo(0.9375, 4);

    // Resuming preserves effect scale and visibility without jump or rewind
    s.game.setPaused(false);
    s.frame(0);
    expect(s.game.getState().snapshot.tick).toBe(9);
    expect(effectMesh!.scaling.x).toBeCloseTo(0.890625, 4);
    expect(effectMesh!.visibility).toBeCloseTo(0.9375, 4);

    // Tab hidden discards background wall time and freezes effect
    s.doc.hidden = true;
    s.doc.dispatchEvent(new Event('visibilitychange'));
    s.frame(5000);
    expect(s.game.getState().snapshot.tick).toBe(9);

    // Tab restored preserves presentation continuity identically
    s.doc.hidden = false;
    s.doc.dispatchEvent(new Event('visibilitychange'));
    s.frame(0);
    expect(s.game.getState().snapshot.tick).toBe(9);
    expect(effectMesh!.scaling.x).toBeCloseTo(0.890625, 4);
    expect(effectMesh!.visibility).toBeCloseTo(0.9375, 4);

    // Advancing while running ages the effect further
    // Advance 100ms: 3 ticks (ticks 10, 11, 12), alpha remains 0.75
    // visualTime = 12 - 1 + 0.75 = 11.75.
    // Progress p = (11.75 - 8) / 12 = 3.75 / 12 = 0.3125.
    // Expected scale = 3 * (0.25 + 0.3125 * 0.75) = 1.453125.
    // Expected visibility = 1 - 0.3125 = 0.6875.
    s.frame(100);
    expect(s.game.getState().snapshot.tick).toBe(12);
    expect(s.game.getState().snapshot.phase).toBe('combat');
    expect(effectMesh!.scaling.x).toBeCloseTo(1.453125, 4);
    expect(effectMesh!.visibility).toBeCloseTo(0.6875, 4);
    expect(effectMesh!.scaling.x).toBeGreaterThan(0.890625);
    expect(effectMesh!.visibility).toBeLessThan(0.9375);

    // Advance until effect expires (duration 12 from tick 8 -> visualTime >= 20)
    // Advance 300ms in two frames of 150ms -> 9 ticks -> tick 21 (visualTime 20.75 >= 20)
    s.frame(150);
    s.frame(150);
    expect(s.game.getState().snapshot.tick).toBe(21);
    expect(s.game.getState().snapshot.phase).toBe('combat');
    expect(s.engine.scenes[0].meshes.find(m => m.name === effectMesh!.name)).toBeUndefined();
    expect(effectMesh!.isDisposed()).toBe(true);

    s.game.dispose();
  });

  it('selects existing tower for inspection on canvas click when build is canceled or paused without dispatching BuildTower', () => {
    const s = setup();
    s.frame(0);
    s.game.buildAt({ x: 4, z: 1 });
    s.game.buildAt({ x: 7, z: 1 });
    s.frame(40);
    expect(s.game.getState().snapshot.towers).toHaveLength(2);
    expect(s.game.getState().snapshot.money).toBe(100);
    expect(s.game.getState().inspectedTowerId).toBe(2);

    const projectCell = (wx: number, wz: number) => {
      const scene = s.engine.scenes[0];
      scene.updateTransformMatrix(true);
      const rw = s.engine.getRenderWidth();
      const rh = s.engine.getRenderHeight();
      const rect = s.canvas.getBoundingClientRect();
      const p = Vector3.Project(
        new Vector3(wx, 0, wz),
        Matrix.Identity(),
        scene.getTransformMatrix(),
        scene.activeCamera!.viewport.toGlobal(rw, rh),
      );
      return {
        clientX: rect.left + (p.x * rect.width) / rw,
        clientY: rect.top + (p.y * rect.height) / rh,
      };
    };

    const dispatchCanvasClick = (clientX: number, clientY: number) => {
      for (const type of ['pointerdown', 'pointerup']) {
        s.canvas.dispatchEvent(Object.assign(new Event(type), { button: 0, clientX, clientY }));
      }
    };

    const firstHit = projectCell(4.5, 1.5);
    const secondHit = projectCell(7.5, 1.5);

    // Cancel build mode -> clicking first tower selects #1 without Build dispatch/spend
    s.game.selectTower(null);
    dispatchCanvasClick(firstHit.clientX, firstHit.clientY);
    expect(s.game.getState().inspectedTowerId).toBe(1);
    s.frame(40);
    expect(s.batches.at(-1)!.results).toHaveLength(0);
    expect(s.game.getState().snapshot.money).toBe(100);
    expect(s.game.getState().snapshot.towers).toHaveLength(2);

    // Select #2, re-enable build mode, pause -> clicking first tower selects #1 without Build dispatch/spend
    dispatchCanvasClick(secondHit.clientX, secondHit.clientY);
    expect(s.game.getState().inspectedTowerId).toBe(2);
    s.game.selectTower('tank');
    s.game.setPaused(true);
    dispatchCanvasClick(firstHit.clientX, firstHit.clientY);
    expect(s.game.getState().inspectedTowerId).toBe(1);

    s.game.setPaused(false);
    s.frame(40);
    expect(s.batches.at(-1)!.results).toHaveLength(0);
    expect(s.game.getState().snapshot.money).toBe(100);
    expect(s.game.getState().snapshot.towers).toHaveLength(2);

    s.game.dispose();
  });
});

it('counts down only in active play, respects manual override and resets each match', () => {
  const s = setup({...prototypeConfig, id:'level-1-mining-outpost'});
  s.frame(0);
  const seconds = (count:number) => { for(let n=0;n<count*5;n++) s.frame(200); };
  seconds(1);
  expect(s.game.getState().waveSeconds).toBe(29);
  s.game.setAutoWave!(false);
  seconds(1);
  s.game.setAutoWave!(true);
  s.game.setPaused(true);
  seconds(1);
  expect(s.game.getState().waveSeconds).toBe(29);
  s.game.setPaused(false);
  s.frame(0);
  seconds(29);
  expect(s.game.getState().snapshot.wave.current).toBe(1);
  for(let i=0;i<300 && s.game.getState().snapshot.phase==='combat';i++) s.frame(200);
  expect(s.game.getState().waveSeconds).toBe(10);
  seconds(10);
  expect(s.game.getState().snapshot.wave.current).toBe(2);
  s.game.restart();
  expect(s.game.getState().waveSeconds).toBe(30);
  s.frame(0); seconds(29); s.game.startWave(); seconds(1);
  expect(s.game.getState().snapshot.wave.current).toBe(1);
  expect(s.batches.flatMap(b=>b.results).filter(r=>!r.accepted)).toHaveLength(0);
  s.game.dispose();
});
