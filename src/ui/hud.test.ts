// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { mountHud } from './hud';
import { getPhaseLabel, getRejectReasonMessage, UI_TEXTS } from './strings';
import { level1Config } from '../data/level1';
import { prototypeConfig } from '../data/prototype';
import { createGame, type GameControls, type GameReadModel, type GameUpdate } from '../app/game';
import type { Phase, RejectReason, SimSnapshot } from '../sim/types';
// HUD contracts do not perform network/GLB work; asset tests use the real file.
vi.mock('../view/creatureView', () => ({ createCreatureView: () => ({ render() {}, dispose() {} }) }));

const activeInstances: Array<{ dispose(): void }> = [];

afterEach(() => {
  while (activeInstances.length > 0) {
    activeInstances.pop()!.dispose();
  }
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

function makeSnapshot(overrides: Partial<SimSnapshot> = {}): SimSnapshot {
  return {
    tick: 0,
    phase: 'preparing',
    money: 300,
    baseDurability: 10,
    wave: { current: 0, completed: 0, total: 2, elapsedTicks: 0, pendingSpawns: 0, next: 1 },
    towers: [],
    enemies: [],
    projectiles: [],
    ...overrides,
  };
}

function makeState(overrides: Partial<GameReadModel> = {}): GameReadModel {
  return {
    epoch: 0,
    snapshot: makeSnapshot(),
    paused: false,
    speed: 1,
    selectedTower: 'tank',
    inspectedTowerId: null,
    hoverCell: null,
    preview: null,
    ...overrides,
  };
}

function setupHud(initialState: GameReadModel = makeState(),campaign?:Parameters<typeof mountHud>[6]) {
  const root = document.createElement('div');
  root.id = 'hud-root';
  document.body.append(root);

  const controls: GameControls = {
    selectTower: vi.fn(),
    inspectTower: vi.fn(),
    buildAt: vi.fn(() => '0:1'),
    startWave: vi.fn(() => '0:2'),
    upgradeTower: vi.fn(() => null), sellTower: vi.fn(() => null),
    setPaused: vi.fn(),
    setSpeed: vi.fn(),
    restart: vi.fn(),
  };

  let listener: ((update: GameUpdate) => void) | null = null;
  const unsubscribeSpy = vi.fn(() => {
    listener = null;
  });

  const subscribe = vi.fn((cb: (update: GameUpdate) => void) => {
    listener = cb;
    return unsubscribeSpy;
  });

  const instance = mountHud(root, controls, initialState, subscribe, campaign ? level1Config : prototypeConfig,undefined,campaign);
  activeInstances.push(instance);

  const emit = (update: Partial<GameUpdate> & { state: GameReadModel }) => {
    listener?.({
      events: [],
      results: [],
      ...update,
    });
  };

  const getButton = (text: string) =>
    Array.from(root.querySelectorAll('button')).find(
      b => b.textContent === text || b.getAttribute('aria-label') === text,
    );

  return { root, controls, subscribe, unsubscribeSpy, instance, emit, getButton };
}

describe('CP07 Vietnamese HUD', () => {
  it('renders localized stats, phase, wave preview, build mode and instructions without raw enums', () => {
    const { root } = setupHud();
    const text = root.textContent ?? '';

    expect(text).toContain('Tiền: 300');
    expect(text).toContain('Độ bền: 10');
    expect(text).toContain('Đợt: 0 / 2');
    expect(text).toContain(getPhaseLabel('preparing'));
    expect(text).toContain('Đợt kế tiếp: 1 (4 quái vật)');
    expect(text).toContain(UI_TEXTS.instructionsTitle);
    expect(text).toContain(UI_TEXTS.m1LimitationNote);

    // Must not expose raw English phase/reject identifiers
    expect(text).not.toContain('preparing');
    expect(text).not.toContain('INSUFFICIENT_FUNDS');
  });

  it('manages start wave button validity across phases and pause state', () => {
    const { emit, getButton, controls } = setupHud();
    const startBtn = getButton(UI_TEXTS.startWave)!;
    expect(startBtn).toBeDefined();
    expect(startBtn.disabled).toBe(false);

    startBtn.click();
    expect(controls.startWave).toHaveBeenCalledTimes(1);

    // Combat disables start wave
    emit({
      state: makeState({
        snapshot: makeSnapshot({ phase: 'combat', wave: { current: 1, completed: 0, total: 2, elapsedTicks: 5, pendingSpawns: 1, next: 2 } }),
      }),
    });
    expect(startBtn.disabled).toBe(true);
    expect(startBtn.textContent).toBe(UI_TEXTS.waveInProgress);

    // Intermission re-enables start wave
    emit({
      state: makeState({
        snapshot: makeSnapshot({ phase: 'intermission', wave: { current: 1, completed: 1, total: 2, elapsedTicks: 0, pendingSpawns: 0, next: 2 } }),
      }),
    });
    expect(startBtn.disabled).toBe(false);
    expect(startBtn.textContent).toBe(UI_TEXTS.startWave);

    // Paused disables start wave and mutating build controls
    emit({
      state: makeState({
        paused: true,
        snapshot: makeSnapshot({ phase: 'intermission', wave: { current: 1, completed: 1, total: 2, elapsedTicks: 0, pendingSpawns: 0, next: 2 } }),
      }),
    });
    expect(startBtn.disabled).toBe(true);
    startBtn.click();
    expect(controls.startWave).toHaveBeenCalledTimes(1);

    const buildBtn = getButton(UI_TEXTS.buildModeActive)!;
    const cancelBtn = getButton(UI_TEXTS.cancelBuild)!;
    expect(buildBtn.disabled).toBe(true);
    expect(cancelBtn.disabled).toBe(true);
    buildBtn.click();
    cancelBtn.click();
    expect(controls.selectTower).not.toHaveBeenCalled();

    // Terminal phase disables start wave
    emit({
      state: makeState({
        paused: false,
        snapshot: makeSnapshot({ phase: 'won', wave: { current: 2, completed: 2, total: 2, elapsedTicks: 0, pendingSpawns: 0, next: null } }),
      }),
    });
    expect(startBtn.disabled).toBe(true);
    expect(startBtn.textContent).toBe(UI_TEXTS.allWavesCompleted);
  });

  it('controls pause, speed 1x/2x and tank build mode selection', () => {
    const { emit, getButton, controls } = setupHud(makeState({ selectedTower: null }));

    const pauseBtn = getButton(UI_TEXTS.pauseResume)!;
    const speed1Btn = getButton(UI_TEXTS.speed1x)!;
    const speed2Btn = getButton(UI_TEXTS.speed2x)!;
    const buildBtn = getButton(UI_TEXTS.buildModeInactive)!;

    expect(speed1Btn.classList.contains('hud-btn-active')).toBe(true);
    expect(speed2Btn.classList.contains('hud-btn-active')).toBe(false);

    pauseBtn.click();
    expect(controls.setPaused).toHaveBeenCalledWith(true);

    emit({ state: makeState({ paused: true }) });
    expect(pauseBtn.textContent).toBe(UI_TEXTS.resume);
    pauseBtn.click();
    expect(controls.setPaused).toHaveBeenCalledWith(false);

    speed2Btn.click();
    expect(controls.setSpeed).toHaveBeenCalledWith(2);
    emit({ state: makeState({ speed: 2 }) });
    expect(speed2Btn.classList.contains('hud-btn-active')).toBe(true);
    expect(speed1Btn.classList.contains('hud-btn-active')).toBe(false);

    speed1Btn.click();
    expect(controls.setSpeed).toHaveBeenCalledWith(1);

    emit({ state: makeState({ selectedTower: null }) });
    buildBtn.click();
    expect(controls.selectTower).toHaveBeenCalledWith('tank');

    emit({ state: makeState({ selectedTower: 'tank' }) });
    buildBtn.click();
    expect(controls.selectTower).toHaveBeenCalledWith(null);
  });

  it('displays existing tower readout including deploy progress, stats and target', () => {
    const { root, emit, getButton } = setupHud();

    const deployingSnap = makeSnapshot({
      towers: [
        {
          id: 1,
          towerType: 'tank',
          level: 1,
          cell: { x: 4, z: 1 },
          position: { x: 5, z: 2 },
          footprint: { width: 2, depth: 2 },
          state: 'deploying',
          deployProgress: 0.4,
          cooldownTicks: 0,
          targetId: null,
          aimPoint: null,
        },
        {
          id: 2,
          towerType: 'tank',
          level: 1,
          cell: { x: 7, z: 1 },
          position: { x: 8, z: 2 },
          footprint: { width: 2, depth: 2 },
          state: 'ready',
          deployProgress: 1,
          cooldownTicks: 15,
          targetId: 9,
          aimPoint: { x: 3.5, z: 3.5 },
        },
      ],
    });

    emit({ state: makeState({ snapshot: deployingSnap }) });

    // Defaults to newest tower #2
    expect(root.textContent).toContain('Xe tăng hạng nặng #2');
    expect(root.textContent).toContain('(7, 1)');
    expect(root.textContent).toContain('Sẵn sàng chiến đấu');
    expect(root.textContent).toContain('40');
    expect(root.textContent).toContain('5 ô');
    expect(root.textContent).toContain('100 (Hoàn: 70)');
    expect(root.textContent).toContain('Mục tiêu #9');

    // Click chip for tower #1
    const chip1 = getButton('#1 (4,1)')!;
    expect(chip1).toBeDefined();
    chip1.click();

    expect(root.textContent).toContain('Xe tăng hạng nặng #1');
    expect(root.textContent).toContain('Đang triển khai (40%)');
    expect(root.textContent).toContain('Chưa có mục tiêu');
  });

  it('maps every RejectReason and phase cleanly to Vietnamese and shows command feedback', () => {
    const reasons: RejectReason[] = [
      'INVALID_PHASE',
      'OUT_OF_BOUNDS',
      'BLOCKED_CELL',
      'OCCUPIED',
      'INSUFFICIENT_FUNDS',
      'UNKNOWN_TYPE',
      'LOCKED',
      'NOT_FOUND',
      'MAX_LEVEL',
      'UNSUPPORTED_COMMAND',
      'DUPLICATE_REQUEST',
    ];
    for (const reason of reasons) {
      const msg = getRejectReasonMessage(reason);
      expect(msg.length).toBeGreaterThan(5);
      expect(msg).not.toBe(reason);
    }

    const phases: Phase[] = ['preparing', 'combat', 'intermission', 'won', 'lost'];
    for (const phase of phases) {
      const lbl = getPhaseLabel(phase);
      expect(lbl).not.toBe(phase);
    }

    const { root, emit } = setupHud();
    emit({
      state: makeState(),
      results: [{ requestId: '0:1', tick: 1, accepted: false, reason: 'INSUFFICIENT_FUNDS' }],
    });
    expect(root.textContent).toContain(getRejectReasonMessage('INSUFFICIENT_FUNDS'));

    emit({
      state: makeState({ hoverCell: { x: 0, z: 3 }, preview: { cells: [], cost: 100, verdict: { accepted: false, reason: 'BLOCKED_CELL' } } }),
      results: [],
    });
    expect(root.textContent).toContain(getRejectReasonMessage('BLOCKED_CELL'));
  });

  it('shows terminal overlay on won/lost and calls restart', () => {
    const { root, emit, controls, getButton } = setupHud();
    const overlay = root.querySelector('.hud-terminal-overlay') as HTMLElement;
    expect(overlay.classList.contains('hud-hidden')).toBe(true);

    emit({ state: makeState({ snapshot: makeSnapshot({ phase: 'won' }) }) });
    expect(overlay.classList.contains('hud-hidden')).toBe(false);
    expect(overlay.textContent).toContain(UI_TEXTS.winTitle);

    emit({ state: makeState({ snapshot: makeSnapshot({ phase: 'lost' }) }) });
    expect(overlay.classList.contains('hud-hidden')).toBe(false);
    expect(overlay.textContent).toContain(UI_TEXTS.lossTitle);

    const terminalRestart = getButton('Chơi lại trận mới')!;
    terminalRestart.click();
    expect(controls.restart).toHaveBeenCalledTimes(1);

    const topRestart = getButton(UI_TEXTS.restart)!;
    topRestart.click();
    expect(controls.restart).toHaveBeenCalledTimes(2);
  });

  it('preserves DOM element identity and active focus across frame updates', () => {
    const { emit, getButton } = setupHud();
    const speed2Btn = getButton(UI_TEXTS.speed2x)!;
    speed2Btn.focus();
    expect(document.activeElement).toBe(speed2Btn);

    // Emit 20 ticks of frame updates
    for (let tick = 1; tick <= 20; tick++) {
      emit({
        state: makeState({
          snapshot: makeSnapshot({
            tick,
            money: 300 + tick * 15,
            towers: [
              {
                id: 1,
                towerType: 'tank',
                level: 1,
                cell: { x: 4, z: 1 },
                position: { x: 5, z: 2 },
                footprint: { width: 2, depth: 2 },
                state: tick < 20 ? 'deploying' : 'ready',
                deployProgress: Math.min(1, tick / 20),
                cooldownTicks: 0,
                targetId: null,
                aimPoint: null,
              },
            ],
          }),
        }),
      });
    }

    expect(document.activeElement).toBe(speed2Btn);
    expect(getButton(UI_TEXTS.speed2x)).toBe(speed2Btn);
  });

  it('stops pointer/wheel propagation from HUD panels and prevents canvas leakage', () => {
    const appContainer = document.createElement('div');
    const canvas = document.createElement('canvas');
    const hudRoot = document.createElement('div');
    appContainer.append(canvas, hudRoot);
    document.body.append(appContainer);

    const canvasDown = vi.fn();
    const appDown = vi.fn();
    canvas.addEventListener('pointerdown', canvasDown);
    appContainer.addEventListener('pointerdown', appDown);

    const controls: GameControls = {
      selectTower: vi.fn(),
      inspectTower: vi.fn(),
      buildAt: vi.fn(() => null),
      startWave: vi.fn(() => null),
      upgradeTower: vi.fn(() => null), sellTower: vi.fn(() => null),
      setPaused: vi.fn(),
      setSpeed: vi.fn(),
      restart: vi.fn(),
    };

    const hud = mountHud(hudRoot, controls, makeState(), () => () => {});
    const panel = hudRoot.querySelector('.hud-top-bar') as HTMLElement;
    const btn = hudRoot.querySelector('button')!;

    btn.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    panel.dispatchEvent(new Event('pointermove', { bubbles: true }));
    panel.dispatchEvent(new Event('wheel', { bubbles: true }));

    expect(canvasDown).not.toHaveBeenCalled();
    expect(appDown).not.toHaveBeenCalled();

    hud.dispose();
  });

  it('disposes idempotently and respects match-scoped restart epoch with real createGame', () => {
    const { root, instance, unsubscribeSpy, emit } = setupHud();
    expect(root.children.length).toBe(1);

    instance.dispose();
    expect(root.children.length).toBe(0);
    expect(unsubscribeSpy).toHaveBeenCalledTimes(1);

    // Second dispose is a safe no-op
    instance.dispose();
    expect(unsubscribeSpy).toHaveBeenCalledTimes(1);

    // Emitting after dispose does not re-attach or update
    emit({ state: makeState({ snapshot: makeSnapshot({ money: 999 }) }) });
    expect(root.textContent).toBe('');

    // Real createGame integration verifying restart lifecycle
    const engine = new NullEngine();
    let render = () => {};
    vi.spyOn(engine, 'runRenderLoop').mockImplementation(cb => {
      render = cb;
    });
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);

    const canvas = document.createElement('canvas');
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 600 } as DOMRect);
    const liveRoot = document.createElement('div');
    document.body.append(canvas, liveRoot);

    const game = createGame({
      canvas,
      hudRoot: liveRoot,
      engine,
      mountHud,
    });

    now += 16;
    render();
    expect(liveRoot.textContent).toContain('Tiền: 300');

    const firstRestartBtn = Array.from(liveRoot.querySelectorAll('button')).find(
      b => b.textContent === UI_TEXTS.restart,
    )!;
    expect(firstRestartBtn).toBeDefined();

    // Build a tank, advance, then restart via UI button
    game.buildAt({ x: 4, z: 1 });
    now += 50;
    render();
    expect(liveRoot.textContent).toContain('Tiền: 200');

    firstRestartBtn.click();
    expect(game.getState().epoch).toBe(1);
    expect(liveRoot.textContent).toContain('Tiền: 300');

    // Old button from epoch 0 is detached and clicking it must not restart again
    expect(firstRestartBtn.isConnected).toBe(false);
    firstRestartBtn.click();
    expect(game.getState().epoch).toBe(1);

    game.dispose();
    expect(liveRoot.children.length).toBe(0);
  });

  it('decouples tower inspection from OCCUPIED reject and supports map click inspection with build canceled and while paused', () => {
    // 1. Unit check: OCCUPIED rejection must not hijack selected existing tower readout
    const { root, emit } = setupHud();
    const twoTowers = makeSnapshot({
      money: 100,
      towers: [
        {
          id: 1, towerType: 'tank', level: 1, cell: { x: 4, z: 1 }, position: { x: 5, z: 2 },
          footprint: { width: 2, depth: 2 }, state: 'ready', deployProgress: 1, cooldownTicks: 0, targetId: null, aimPoint: null,
        },
        {
          id: 2, towerType: 'tank', level: 1, cell: { x: 7, z: 1 }, position: { x: 8, z: 2 },
          footprint: { width: 2, depth: 2 }, state: 'ready', deployProgress: 1, cooldownTicks: 0, targetId: null, aimPoint: null,
        },
      ],
    });
    emit({
      state: makeState({ snapshot: twoTowers, inspectedTowerId: 2 }),
      events: [{ id: 1, tick: 2, type: 'TowerBuilt', towerId: 2, towerType: 'tank', position: { x: 8, z: 2 } }],
      results: [{ requestId: '0:2', tick: 2, accepted: true, entityId: 2 }],
    });
    expect(root.textContent).toContain('Xe tăng hạng nặng #2');

    emit({
      state: makeState({ snapshot: twoTowers, inspectedTowerId: 2, hoverCell: { x: 4, z: 1 } }),
      results: [{ requestId: '0:3', tick: 3, accepted: false, reason: 'OCCUPIED' }],
    });
    expect(root.textContent).toContain(getRejectReasonMessage('OCCUPIED'));
    expect(root.textContent).toContain('Xe tăng hạng nặng #2');

    // 2. Real createGame integration: two towers, canceled build + paused map click selects first tower without dispatch/spend
    const engine = new NullEngine({ renderWidth: 800, renderHeight: 600, textureSize: 256, deterministicLockstep: false, lockstepMaxSteps: 4 });
    let render = () => {};
    vi.spyOn(engine, 'runRenderLoop').mockImplementation(cb => {
      render = cb;
    });
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);

    const canvas = document.createElement('canvas');
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 600 } as DOMRect);
    const liveRoot = document.createElement('div');
    document.body.append(canvas, liveRoot);

    const game = createGame({ canvas, hudRoot: liveRoot, engine, mountHud });
    const buildSpy = vi.spyOn(game, 'buildAt');

    render();
    game.buildAt({ x: 4, z: 1 });
    game.buildAt({ x: 7, z: 1 });
    now += 40;
    render();
    expect(liveRoot.textContent).toContain('Tiền: 100');
    expect(liveRoot.textContent).toContain('Xe tăng hạng nặng #2');
    buildSpy.mockClear();

    const projectCell = (wx: number, wz: number) => {
      const scene = engine.scenes[0];
      scene.updateTransformMatrix(true);
      const rw = engine.getRenderWidth();
      const rh = engine.getRenderHeight();
      const rect = canvas.getBoundingClientRect();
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

    // Cancel build mode, then click first tower on map
    const cancelBtn = Array.from(liveRoot.querySelectorAll('button')).find(b => b.textContent === UI_TEXTS.cancelBuild)!;
    cancelBtn.click();
    expect(game.getState().selectedTower).toBeNull();

    const firstHit = projectCell(4.5, 1.5);
    canvas.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: firstHit.clientX, clientY: firstHit.clientY, bubbles: true }));
    expect(game.getState().inspectedTowerId).toBe(1);
    expect(liveRoot.textContent).toContain('Xe tăng hạng nặng #1');
    expect(liveRoot.textContent).toContain('Tiền: 100');

    // Select second tower, re-enable build mode, pause, and click first tower again
    game.inspectTower(2);
    expect(liveRoot.textContent).toContain('Xe tăng hạng nặng #2');
    const buildBtn = Array.from(liveRoot.querySelectorAll('button')).find(b => b.textContent === UI_TEXTS.buildModeInactive)!;
    buildBtn.click();
    const pauseBtn = Array.from(liveRoot.querySelectorAll('button')).find(b => b.getAttribute('aria-label') === UI_TEXTS.pauseResume)!;
    pauseBtn.click();
    expect(game.getState().paused).toBe(true);

    canvas.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: firstHit.clientX, clientY: firstHit.clientY, bubbles: true }));
    expect(game.getState().inspectedTowerId).toBe(1);
    expect(liveRoot.textContent).toContain('Xe tăng hạng nặng #1');

    // Unpause and advance frame: no BuildTower was dispatched or money spent
    pauseBtn.click();
    now += 40;
    render();
    expect(game.getState().snapshot.money).toBe(100);
    expect(game.getState().snapshot.towers).toHaveLength(2);
    expect(buildSpy).not.toHaveBeenCalled();

    game.dispose();
  });

  it('isolates terminal dialog focus and inert background, traps Tab, blocks background Space, and restores on dispose', () => {
    const appContainer = document.createElement('div');
    const canvas = document.createElement('canvas');
    const outsideBtn = document.createElement('button');
    outsideBtn.type = 'button';
    outsideBtn.textContent = 'External';
    const hudRoot = document.createElement('div');
    appContainer.append(canvas, outsideBtn, hudRoot);
    document.body.append(appContainer);

    const controls: GameControls = {
      selectTower: vi.fn(),
      inspectTower: vi.fn(),
      buildAt: vi.fn(() => '0:1'),
      startWave: vi.fn(() => '0:2'),
      upgradeTower: vi.fn(() => null), sellTower: vi.fn(() => null),
      setPaused: vi.fn(),
      setSpeed: vi.fn(),
      restart: vi.fn(),
    };

    let listener: ((update: GameUpdate) => void) | null = null;
    const hud = mountHud(hudRoot, controls, makeState(), cb => {
      listener = cb;
      return () => { listener = null; };
    });

    const emit = (state: GameReadModel) => {
      listener?.({ state, events: [], results: [] });
    };

    const topBar = hudRoot.querySelector('.hud-top-bar') as HTMLElement;
    const bottomGrid = hudRoot.querySelector('.hud-bottom-grid') as HTMLElement;
    const buildBtn = Array.from(hudRoot.querySelectorAll('button')).find(
      b => b.textContent === UI_TEXTS.buildModeActive,
    )!;
    const terminalRestartBtn = Array.from(hudRoot.querySelectorAll('button')).find(
      b => b.textContent === 'Chơi lại trận mới',
    )!;
    const focusSpy = vi.spyOn(terminalRestartBtn, 'focus');

    buildBtn.focus();
    expect(document.activeElement).toBe(buildBtn);

    // Transition to won -> focus moves to restart, background becomes inert
    emit(makeState({ snapshot: makeSnapshot({ phase: 'won' }) }));
    expect(document.activeElement).toBe(terminalRestartBtn);
    expect(focusSpy).toHaveBeenCalledTimes(1);
    expect(topBar.inert).toBe(true);
    expect(bottomGrid.inert).toBe(true);
    expect(canvas.inert).toBe(true);
    expect(outsideBtn.inert).toBe(true);
    expect(topBar.getAttribute('aria-hidden')).toBe('true');
    expect(canvas.getAttribute('aria-hidden')).toBe('true');

    // Subsequent frames while terminal must not re-steal focus
    for (let i = 0; i < 5; i++) {
      emit(makeState({ snapshot: makeSnapshot({ phase: 'won', tick: 10 + i }) }));
    }
    expect(focusSpy).toHaveBeenCalledTimes(1);

    // Attempting to focus background control is blocked by inert
    buildBtn.focus();
    expect(document.activeElement).toBe(terminalRestartBtn);

    // Tab and Shift+Tab remain trapped inside terminal dialog
    const tabEvt = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.dispatchEvent(tabEvt);
    expect(tabEvt.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(terminalRestartBtn);

    const shiftTabEvt = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
    document.dispatchEvent(shiftTabEvt);
    expect(shiftTabEvt.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(terminalRestartBtn);

    // Background Space / Enter keydown on buildBtn is blocked and does not activate background build
    const bgKeyListener = vi.fn();
    buildBtn.addEventListener('keydown', bgKeyListener);
    const spaceBgEvt = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    buildBtn.dispatchEvent(spaceBgEvt);
    expect(spaceBgEvt.defaultPrevented).toBe(true);
    expect(bgKeyListener).not.toHaveBeenCalled();
    expect(controls.selectTower).not.toHaveBeenCalled();

    // Space on terminalRestartBtn itself is allowed
    const spaceModalEvt = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    terminalRestartBtn.dispatchEvent(spaceModalEvt);
    expect(spaceModalEvt.defaultPrevented).toBe(false);

    // Transitioning out of terminal restores background state
    emit(makeState({ snapshot: makeSnapshot({ phase: 'preparing' }) }));
    expect(topBar.inert).toBe(false);
    expect(bottomGrid.inert).toBe(false);
    expect(canvas.inert).toBe(false);
    expect(outsideBtn.inert).toBe(false);
    expect(canvas.getAttribute('aria-hidden')).toBeNull();

    // Transition to lost from external sibling focus, then dispose -> safely restores siblings & focus
    outsideBtn.focus();
    expect(document.activeElement).toBe(outsideBtn);
    emit(makeState({ snapshot: makeSnapshot({ phase: 'lost' }) }));
    expect(document.activeElement).toBe(terminalRestartBtn);
    expect(outsideBtn.inert).toBe(true);

    hud.dispose();
    expect(canvas.inert).toBe(false);
    expect(outsideBtn.inert).toBe(false);
    expect(canvas.getAttribute('aria-hidden')).toBeNull();
    expect(outsideBtn.getAttribute('aria-hidden')).toBeNull();
    expect(document.activeElement).toBe(outsideBtn);

    // After dispose, keyboard events on outsideBtn are no longer intercepted
    const afterDisposeTab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    outsideBtn.dispatchEvent(afterDisposeTab);
    expect(afterDisposeTab.defaultPrevented).toBe(false);
  });

  it('shows localized creature asset loading/error notice distinguishing fallback primitives from approved art, and hides when ready', () => {
    const { root, emit } = setupHud(makeState({ creatureAssetStatus: 'loading' }));
    const notice = root.querySelector('.hud-asset-notice') as HTMLElement;
    expect(notice).not.toBeNull();
    expect(notice.classList.contains('hud-hidden')).toBe(false);
    expect(notice.classList.contains('hud-asset-loading')).toBe(true);
    expect(notice.textContent).toBe(UI_TEXTS.creatureAssetLoading);
    expect(notice.textContent).toContain('tạm thời');
    expect(notice.textContent).toContain('không phải đồ họa chính thức');

    // Error state remains visible even when paused
    emit({ state: makeState({ paused: true, creatureAssetStatus: 'error' }) });
    expect(notice.classList.contains('hud-hidden')).toBe(false);
    expect(notice.classList.contains('hud-asset-error')).toBe(true);
    expect(notice.getAttribute('role')).toBe('alert');
    expect(notice.textContent).toBe(UI_TEXTS.creatureAssetError);

    // Ready state hides the notice
    emit({ state: makeState({ creatureAssetStatus: 'ready' }) });
    expect(notice.classList.contains('hud-hidden')).toBe(true);
    expect(notice.textContent).toBe('');
  });
});

describe('CP15 Vietnamese M2 HUD with level1Config', () => {
  function setupLevel1Hud(initialOverrides: Partial<GameReadModel> = {}, snapOverrides: Partial<SimSnapshot> = {}) {
    const root = document.createElement('div');
    root.id = 'hud-root';
    document.body.append(root);

    const controls: GameControls = {
      selectTower: vi.fn(),
      inspectTower: vi.fn(),
      buildAt: vi.fn(() => '0:1'),
      startWave: vi.fn(() => '0:2'),
      upgradeTower: vi.fn(() => '0:3'),
      sellTower: vi.fn(() => '0:4'),
      setPaused: vi.fn(),
      setSpeed: vi.fn(),
      restart: vi.fn(),
    };

    let listener: ((update: GameUpdate) => void) | null = null;
    const subscribe = vi.fn((cb: (update: GameUpdate) => void) => {
      listener = cb;
      return () => { listener = null; };
    });

    const initial = makeState({
      snapshot: makeSnapshot({
        money: 300,
        baseDurability: 20,
        wave: { current: 0, completed: 0, total: 30, elapsedTicks: 0, pendingSpawns: 0, next: 1 },
        ...snapOverrides,
      }),
      ...initialOverrides,
    });

    const instance = mountHud(root, controls, initial, subscribe, level1Config);
    activeInstances.push(instance);

    const emit = (update: Partial<GameUpdate> & { state: GameReadModel }) => {
      listener?.({ events: [], results: [], ...update });
    };

    return { root, controls, emit };
  }

  it('routes shortcuts through enabled controls and removes them on disposal', () => {
    const { controls } = setupLevel1Hud({ selectedTower: 'tank' });
    const press = (key: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key }));
    press('3');
    expect(controls.selectTower).not.toHaveBeenCalled();
    press('1');
    expect(controls.selectTower).toHaveBeenCalledWith('gatling');
    press('Escape');
    expect(controls.selectTower).toHaveBeenLastCalledWith(null);
    press('n');
    expect(controls.startWave).toHaveBeenCalledOnce();
    press('p');
    expect(controls.setPaused).toHaveBeenCalledWith(true);
    activeInstances.pop()!.dispose();
    press('p');
    expect(controls.setPaused).toHaveBeenCalledOnce();
  });

  it('renders 7-tower build palette with costs, footprints, unlock waves, and unlocks dynamically', () => {
    const { root, controls, emit } = setupLevel1Hud();
    const buildBtns = Array.from(root.querySelectorAll('.hud-tower-build-btn')) as HTMLButtonElement[];
    expect(buildBtns).toHaveLength(7);

    const pulseBtn = buildBtns.find(b => b.dataset.towerType === 'pulse')!;
    const gatlingBtn = buildBtns.find(b => b.dataset.towerType === 'gatling')!;
    expect(gatlingBtn.disabled).toBe(false);
    expect(gatlingBtn.textContent).toContain('Súng máy Gatling');
    expect(gatlingBtn.textContent).toContain('70 tiền');
    expect(gatlingBtn.textContent).toContain('1×1');

    expect(pulseBtn.disabled).toBe(true);
    expect(pulseBtn.textContent).toContain('Mở khóa ở đợt 4');
    pulseBtn.click();
    expect(controls.selectTower).not.toHaveBeenCalled();

    gatlingBtn.click();
    expect(controls.selectTower).toHaveBeenCalledWith('gatling');

    // Advance to wave 4 preparation -> pulse unlocks
    emit({
      state: makeState({
        snapshot: makeSnapshot({
          phase: 'intermission',
          wave: { current: 3, completed: 3, total: 30, elapsedTicks: 0, pendingSpawns: 0, next: 4 },
        }),
      }),
    });
    expect(pulseBtn.disabled).toBe(false);
    expect(pulseBtn.textContent).not.toContain('Mở khóa ở đợt 4');
    pulseBtn.click();
    expect(controls.selectTower).toHaveBeenCalledWith('pulse');
  });

  it('displays upcoming wave enemy breakdown and gradual introduction notice', () => {
    const { root, emit } = setupLevel1Hud();
    expect(root.textContent).toContain('Đợt kế tiếp: 1 (10 quái vật) — Bầy sâu bọ ×8, Bọ chạy nhanh ×2');
    const intro = root.querySelector('.hud-intro-notice') as HTMLElement;
    expect(intro.classList.contains('hud-hidden')).toBe(false);
    expect(intro.textContent).toContain('Súng máy Gatling');
    expect(intro.textContent).toContain('Bầy sâu bọ');

    // Wave 2 has no new introductions -> intro notice hides
    emit({
      state: makeState({
        snapshot: makeSnapshot({
          phase: 'intermission',
          wave: { current: 1, completed: 1, total: 30, elapsedTicks: 0, pendingSpawns: 0, next: 2 },
        }),
      }),
    });
    expect(intro.classList.contains('hud-hidden')).toBe(true);
    expect(root.textContent).toContain('Đợt kế tiếp: 2 (14 quái vật) — Bầy sâu bọ ×10, Bọ chạy nhanh ×4');
  });

  it('renders role-specific stats, upgrade/sell controls, max-level, insufficient-funds and command feedback', () => {
    const { root, controls, emit } = setupLevel1Hud({}, {
      money: 200,
      towers: [
        {
          id: 5,
          towerType: 'pulse',
          level: 1,
          cell: { x: 2, z: 1 },
          position: { x: 2.5, z: 1.5 },
          footprint: { width: 1, depth: 1 },
          state: 'ready',
          deployProgress: 1,
          cooldownTicks: 0,
          targetId: null,
          aimPoint: null,
        },
      ],
    });

    expect(root.textContent).toContain('Trụ băng #5');
    expect(root.textContent).toContain('Cấp 1 / 3');
    expect(root.textContent).toContain('Làm chậm 55%');

    const upgradeBtn = Array.from(root.querySelectorAll('button')).find(b => b.textContent?.startsWith('Lên cấp 2'))!;
    const sellBtn = Array.from(root.querySelectorAll('button')).find(b => b.textContent?.startsWith('Bán (+77 tiền)'))!;
    expect(upgradeBtn.disabled).toBe(false);
    expect(upgradeBtn.textContent).toContain('154 tiền');
    expect(sellBtn.disabled).toBe(false);

    upgradeBtn.click();
    expect(controls.upgradeTower).toHaveBeenCalledWith(5);
    sellBtn.click();
    expect(controls.sellTower).toHaveBeenCalledWith(5);

    // Insufficient funds disables upgrade
    emit({
      state: makeState({
        snapshot: makeSnapshot({
          money: 50,
          towers: [
            {
              id: 5, towerType: 'pulse', level: 1, cell: { x: 2, z: 1 }, position: { x: 2.5, z: 1.5 },
              footprint: { width: 1, depth: 1 }, state: 'ready', deployProgress: 1, cooldownTicks: 0, targetId: null, aimPoint: null,
            },
          ],
        }),
      }),
    });
    expect(upgradeBtn.disabled).toBe(true);
    expect(sellBtn.disabled).toBe(false);

    // Level 3 shows max level
    emit({
      state: makeState({
        snapshot: makeSnapshot({
          money: 999,
          towers: [
            {
              id: 5, towerType: 'pulse', level: 3, cell: { x: 2, z: 1 }, position: { x: 2.5, z: 1.5 },
              footprint: { width: 1, depth: 1 }, state: 'ready', deployProgress: 1, cooldownTicks: 0, targetId: null, aimPoint: null,
            },
          ],
        }),
      }),
      events: [{ id: 10, tick: 4, type: 'TowerUpgraded', towerId: 5, towerType: 'pulse', level: 3, cost: 242 }],
      results: [{ requestId: '0:3', tick: 4, accepted: true }],
    });
    expect(upgradeBtn.textContent).toBe(UI_TEXTS.maxLevelReached);
    expect(upgradeBtn.disabled).toBe(true);
    expect(root.textContent).toContain('Đã nâng cấp Trụ băng lên cấp 3 (-242 tiền).');
  });
});

it('keeps stage two locked on defeat and offers it after winning the outpost',()=>{
  const campaign={unlocked:false,clear:vi.fn(),change:vi.fn()};
  const {getButton,emit}=setupHud(makeState(),campaign);
  expect(getButton('Màn 02 · Khóa')?.disabled).toBe(true);
  const finish=(phase:Phase)=>emit({state:makeState({snapshot:makeSnapshot({phase})})});
  finish('lost');
  const next=getButton('Màn 02 · Hẻm núi Lam →')!;
  expect(next.classList.contains('hud-hidden')).toBe(true);
  expect(campaign.clear).not.toHaveBeenCalled();
  finish('preparing');
  finish('won');
  expect(campaign.clear).toHaveBeenCalledOnce();
  expect(next.classList.contains('hud-hidden')).toBe(false);
  next.click();
  expect(campaign.change).toHaveBeenCalledWith(2);
});
