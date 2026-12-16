import { Engine } from '@babylonjs/core/Engines/engine';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { createGameScene } from '../view/scene';
import { createSimulation } from '../sim/simulation';
import { createClock } from '../sim/clock';
import { prototypeConfig } from '../data/prototype';
import type { GameConfig } from '../sim/config';
import type { SimEvent } from '../sim/types';
import { createGame } from '../app/game';
import { mountHud } from '../ui/hud';
import '../ui/hud.css';
import { allTowers } from '../data/towers';
import { allEnemies } from '../data/enemies';

const m2 = new URLSearchParams(location.search).has('m2');

const canvas = document.querySelector<HTMLCanvasElement>('canvas')!;
const root = document.querySelector<HTMLElement>('#hud-root')!;
const api: Record<string, unknown> = {};
Object.assign(window, { cp09: api });
if (new URLSearchParams(location.search).has('game')) {
  const game = createGame({ canvas, hudRoot: root, mountHud });
  const events: SimEvent[] = [];
  const bind = () => game.subscribe(update => events.push(...update.events));
  bind();
  Object.assign(api, { game, events, restart() { game.restart(); bind(); },
    counts() { const scene = Engine.LastCreatedScene!; return counts(scene); },
    point(x: number, z: number) {
      const scene = Engine.LastCreatedScene!, engine = scene.getEngine();
      const p = Vector3.Project(new Vector3(x, 0, z), Matrix.Identity(), scene.getTransformMatrix(), scene.activeCamera!.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()));
      return { x: p.x, y: p.y };
    },
  });
} else {
  let config: GameConfig = {
    ...prototypeConfig, id: 'cp09-stress',
    grid: { origin: { x: 0, z: 0 }, width: 24, depth: 14,
      pathCells: Array.from({ length: 24 }, (_, x) => ({ x, z: 7 })), blockedCells: [] },
    path: [{ x: .5, z: 7.5 }, { x: 23.5, z: 7.5 }],
    startingMoney: 100000, baseDurability: 100000,
    enemies: [{ ...prototypeConfig.enemies[0], maxHp: 100000000, speed: .01 }],
    towers: [{ ...prototypeConfig.towers[0], levels: [{ ...prototypeConfig.towers[0].levels[0], stats: { ...prototypeConfig.towers[0].levels[0].stats, range: 40 } }] }],
    waves: [{ spawns: Array.from({ length: 100 }, (_, i) => ({ atTick: i, enemyType: 'swarm' })) }],
  };
  if (m2) config = { ...config, id: 'cp16-m2-stress',
    towers: allTowers.map(t => ({ ...t, unlockWave: 1, levels: t.levels.map(l => ({ ...l, stats: { ...l.stats, range: 40 } })) })),
    enemies: allEnemies.map(e => ({ ...e, maxHp: 100000000, speed: .01 })),
    waves: [{ spawns: [ ...Array.from({ length: 100 }, (_, i) => ({ atTick: i, enemyType: 'swarm' as const })),
      ...allEnemies.filter(e => e.type !== 'swarm').flatMap(e => Array.from({ length: 5 }, (_, i) => ({ atTick: i, enemyType: e.type })))
    ].sort((a, b) => a.atTick - b.atTick) }] };
  const engine = new Engine(canvas, true, { disableWebGL2Support: false });
  engine.setHardwareScalingLevel(1);
  const view = createGameScene(engine, config);
  await view.world.creatures.ready;
  if (view.world.creatures.status !== 'ready') throw new Error('Real animated creature load failed');
  const sim = createSimulation(config, 1), clock = createClock();
  for (let i = 0; i < 20; i++) sim.dispatch({ type: 'BuildTower', requestId: `tank-${i}`, towerType: 'tank', cell: { x: 2 * (i % 10) + 2, z: i < 10 ? 4 : 9 } });
  if (m2) {
    // Retain all 20 M1 tanks, then add every M2 role at every upgrade level.
    for (let i = 0; i < 21; i++) sim.dispatch({ type: 'BuildTower', requestId: `m2-${i}`, towerType: allTowers[i % 7].type,
      cell: { x: (i % 7) * 3, z: [0, 2, 12][Math.floor(i / 7)] } });
    sim.step();
    for (const [i, tower] of sim.snapshot().towers.slice(20).entries()) {
      for (let level = 0; level < Math.floor(i / 7); level++) sim.dispatch({ type: 'UpgradeTower', requestId: `upgrade-${i}-${level}`, towerId: tower.id });
    }
    sim.step(); sim.drainEvents();
    if (sim.snapshot().towers.length !== 41) throw new Error('M2 stress tower setup incomplete');
  }
  sim.dispatch({ type: 'StartWave', requestId: 'start' });
  let previous = sim.snapshot(), current = previous, last = performance.now();
  const instrument = new SceneInstrumentation(view.scene);
  instrument.captureFrameTime = true;
  let samples: number[][] | null = null, started = 0, end = 0;
  let resolve: ((value: unknown) => void) | null = null;
  const census: unknown[] = [];
  let nextCensus = 0;
  engine.runRenderLoop(() => {
    const now = performance.now(), dt = now - last; last = now;
    const advance = clock.advance(dt / 1000), events: SimEvent[] = [];
    const t = performance.now();
    for (let i = 0; i < advance.steps; i++) { previous = current; sim.step(); events.push(...sim.drainEvents()); current = sim.snapshot(); }
    const simMs = performance.now() - t;
    const renderStart = performance.now();
    view.world.render(previous, current, advance.alpha, Math.max(0, current.tick - 1 + advance.alpha), events);
    view.scene.render();
    if (samples) {
      samples.push([now - started, dt, advance.steps, simMs, performance.now() - renderStart]);
      if (now >= nextCensus) {
        census.push({ atMs: now - started, ...counts(view.scene), enemies: current.enemies.length, tanks: current.towers.length,
          rigs: view.world.creatures.rigs.size, shells: view.world.shells.size, explosions: view.world.effects.size,
          drawCalls: engine._drawCalls.current,
          ...(m2 ? { towerVariants: current.towers.map(t => `${t.towerType}-${t.level}`), enemyTypes: [...new Set(current.enemies.map(e => e.enemyType))],
            slow: current.enemies.filter(e => e.status?.slow && e.status.slow.expiresTick > current.tick).length,
            burn: current.enemies.filter(e => e.status?.burn && e.status.burn.expiresTick >= current.tick).length,
            weaponEffects: view.scene.meshes.filter(m => m.name.startsWith('fx-')).map(m => m.name),
          } : {}) }); nextCensus = now + 1000;
      }
      if (now >= end) { const data = { samples, census: [...census], elapsedMs: now - started, tick: current.tick }; samples = null; resolve?.(data); }
    }
  });
  Object.assign(api, { ready: true, async run(speed: 1 | 2, warmupMs: number, measureMs: number) {
    clock.setSpeed(speed);
    await new Promise<void>(done => { const start = performance.now(); const warm = () => performance.now() - start >= warmupMs ? done() : requestAnimationFrame(warm); requestAnimationFrame(warm); });
    return new Promise(done => { resolve = done; samples = []; census.length = 0; started = performance.now(); end = started + measureMs; nextCensus = started; });
  }, environment() { return { renderer: engine.getGlInfo(), webGLVersion: engine.webGLVersion, renderWidth: engine.getRenderWidth(), renderHeight: engine.getRenderHeight(), dpr: devicePixelRatio, hardwareScalingLevel: engine.getHardwareScalingLevel(), antialias: true, hardwareConcurrency: navigator.hardwareConcurrency, userAgent: navigator.userAgent }; } });
}

function counts(scene: import('@babylonjs/core/scene').Scene) {
  return { meshes: scene.meshes.length, activeMeshes: scene.getActiveMeshes().length, materials: scene.materials.length,
    skeletons: scene.skeletons.length, bones: scene.skeletons.reduce((n, s) => n + s.bones.length, 0),
    textures: scene.textures.length, animationGroups: scene.animationGroups.length, geometries: scene.geometries.length,
    vertices: scene.getTotalVertices(), activeIndices: scene.getActiveIndices(), particles: scene.particleSystems.reduce((n, p) => n + p.getActiveCount(), 0) };
}
