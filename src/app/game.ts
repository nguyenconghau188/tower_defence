import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector';
import {convoyLeg} from '../sim/convoy';
import {effectiveRange} from '../sim/canyon';
import { isCampaign } from '../sim/config';
import { Engine } from '@babylonjs/core/Engines/engine';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { prototypeConfig } from '../data/prototype';
import type { GameConfig } from '../sim/config';
import { createClock } from '../sim/clock';
import { createSimulation } from '../sim/simulation';
import { cellToWorld, queryBuild } from '../sim/grid';
import { type BuildPreview, type Cell, type Command, type CommandResult, type EntityId, type SimEvent, type SimSnapshot, type TowerSnapshot, type TowerType } from '../sim/types';
import { createGameScene } from '../view/scene';
import { createInput } from '../view/input';
import type { CreatureAssetStatus } from '../view/creatureView';

export interface GameReadModel {
  readonly epoch: number;
  readonly snapshot: SimSnapshot;
  readonly paused: boolean;
  readonly speed: 1 | 2;
  readonly selectedTower: TowerType | null;
  readonly inspectedTowerId: EntityId | null;
  readonly aiming?:boolean;
  readonly towerAnchor?:Readonly<{x:number;y:number;left:number;right:number;top:number}>;
  readonly hoverCell: Cell | null;
  readonly preview: BuildPreview | null;
  readonly autoWave?: boolean;
  readonly waveSeconds?: number;
  readonly creatureAssetStatus?: CreatureAssetStatus;
}
export interface GameUpdate {
  readonly state: GameReadModel;
  readonly visualTime?:number;
  readonly dropOrigins?:Readonly<Record<number,{x:number;y:number}>>;
  readonly events: readonly SimEvent[];
  readonly results: readonly CommandResult[];
}
export interface GameControls {
  aimStrike?(value:boolean):void;
  tactics?(command: Omit<Extract<Command,{type:'SetPriority'}>,'requestId'> |
    Omit<Extract<Command,{type:'UseAbility'}>,'requestId'> |
    Omit<Extract<Command,{type:'Specialize'}>,'requestId'>):string|null;
  selectTower(type: TowerType | null): void;
  inspectTower(towerId: EntityId | null): void;
  buildAt(cell: Cell): string | null;
  startWave(): string | null;
  upgradeTower(towerId: EntityId): string | null;
  sellTower(towerId: EntityId): string | null;
  setAutoWave?(enabled: boolean): void;
  setPaused(paused: boolean): void;
  setSpeed(speed: 1 | 2): void;
  restart(): void;
}
export interface Game extends GameControls {
  getState(): GameReadModel;
  /** Each subscription is match-scoped; restart invalidates old callbacks. Rebind from mountHud. */
  subscribe(listener: (update: GameUpdate) => void): () => void;
  dispose(): void;
}
export interface GameOptions {
  canvas: HTMLCanvasElement;
  hudRoot: HTMLElement;
  config?: GameConfig;
  restartConfig?: () => GameConfig;
  seed?: number;
  /** CP07 owns its DOM/listeners and returns an idempotent disposer. Called each restart. */
  mountHud?: (root: HTMLElement, controls: GameControls, initial: GameReadModel, subscribe: Game['subscribe']) => { dispose(): void };
  /** Explicit boundary injection for NullEngine integration tests; app owns the supplied engine. */
  engine?: AbstractEngine;
  host?: { window: EventTarget; document: EventTarget & { readonly hidden: boolean } };
}

export function createGame(options: GameOptions): Game {
  const { canvas, hudRoot } = options;
  let config:GameConfig = options.config ?? prototypeConfig;
  const host = options.host ?? { window, document };
  let engine: AbstractEngine;
  if (options.engine) engine = options.engine;
  else {
    if (!canvas.getContext('webgl2')) throw new Error('Trình duyệt không hỗ trợ WebGL2. Hãy bật tăng tốc phần cứng hoặc đổi trình duyệt.');
    engine = new Engine(canvas, true, { disableWebGL2Support: false });
  }
  let disposed = false, epoch = 0, request = 0;
  const newSimulation = () => createSimulation(config, options.seed ?? crypto.getRandomValues(new Uint32Array(1))[0]);
  let sim = newSimulation();
  const clock = createClock();
  const pickInitialTower = (): TowerType | null => {
    const tank = config.towers.find(t => t.type === 'tank' && t.unlockWave <= 1);
    if (tank) return 'tank';
    const first = config.towers.find(t => t.unlockWave <= 1);
    return first ? first.type : null;
  };
  let previous = sim.snapshot(), current = previous;
  let aiming=false;
  let paused = false, speed: 1 | 2 = 1, selectedTower: TowerType | null = pickInitialTower(), inspectedTowerId: EntityId | null = null, hoverCell: Cell | null = null;
  let preview: BuildPreview | null = null, alpha = 0, visualTime = 0, lastTime: number | null = null;
  const hasTimer = isCampaign(config);
  const waitTicks = () => config.stage===5 && convoyLeg(current.wave.next??0)>convoyLeg(current.wave.current) ? 35*30 : current.phase === 'preparing' ? 30 * 30 : 10 * 30;
  let autoWave = hasTimer, remaining = waitTicks(), startQueued = false;
  const waiting = () => (current.phase === 'preparing' || current.phase === 'intermission') && current.wave.next !== null;
  let view: ReturnType<typeof createGameScene>;
  let input: ReturnType<typeof createInput>;
  let hud: { dispose(): void } | undefined;
  const listeners = new Set<(update: GameUpdate) => void>();
  // Snapshots already are immutable DTOs: retain their cache instead of deep-cloning each render.
  const identity=Matrix.Identity();
  function project(x:number,z:number,height:number){
    if(!view.scene.activeCamera || !canvas.clientWidth) return;
    const rect=canvas.getBoundingClientRect();
    const viewport=view.scene.activeCamera.viewport.toGlobal(rect.width,rect.height);
    const p=Vector3.Project(new Vector3(x,height,z),identity,view.scene.getTransformMatrix(),viewport);
    return {x:rect.left+p.x,y:rect.top+p.y,left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom};
  }
  const towerAnchor=()=>{
    if(inspectedTowerId===null || aiming || !view.scene.activeCamera || !canvas.clientWidth) return;
    const tower=current.towers.find(t=>t.id===inspectedTowerId);
    if(!tower) return;
    const p=project(tower.position.x,tower.position.z,0);
    if(!p || p.x<p.left || p.x>p.right || p.y<p.top || p.y>p.bottom) return;
    const {x,y,left,right,top}=p;
    return {x,y,left,right,top};
  };
  const state = (): GameReadModel => Object.freeze({ epoch, snapshot: current, paused, speed, selectedTower, inspectedTowerId,
    aiming, towerAnchor:towerAnchor(), hoverCell: hoverCell ? Object.freeze({ ...hoverCell }) : null, preview,
    autoWave: hasTimer ? autoWave : undefined,
    waveSeconds: waiting() && autoWave ? Math.ceil(remaining / 30) : undefined,
    creatureAssetStatus: view?.world.creatures.status ?? 'ready' });
  const publish = (events: readonly SimEvent[] = [], results: readonly CommandResult[] = []) => {
    let dropOrigins:Record<number,{x:number;y:number}>|undefined;
    for(const event of events){
      if(!('drop' in event) || !event.drop) continue;
      const point=project(event.drop.x,event.drop.z,event.airborne?1.2:.35);
      if(point) (dropOrigins??={})[event.id]=Object.freeze({x:point.x,y:point.y});
    }
    const update = Object.freeze({ state: state(), visualTime, dropOrigins:Object.freeze(dropOrigins), events: Object.freeze(events), results: Object.freeze(results) });
    for (const listener of [...listeners]) listener(update);
  };
  const towerAtCell = (cell: Cell): TowerSnapshot | undefined =>
    current.towers.find(t =>
      cell.x >= t.cell.x && cell.x < t.cell.x + t.footprint.width &&
      cell.z >= t.cell.z && cell.z < t.cell.z + t.footprint.depth,
    );
  const updatePreview = () => {
    if(current.phase!=='combat') aiming=false;
    if(canvas.style) canvas.style.cursor=aiming?'crosshair':'';
    preview = !aiming && selectedTower && hoverCell && !towerAtCell(hoverCell) ? queryBuild(config, current, selectedTower, hoverCell) : null;
    view.world.preview(preview,effectiveRange(config.towers.find(t => t.type === selectedTower)?.levels[0].stats.range??0,current));
  };
  type Intent = Command extends infer C ? C extends Command ? Omit<C, 'requestId'> : never : never;
  const dispatch = (command: Intent): string | null => {
    if (disposed || paused) return null;
    const requestId = `${epoch}:${++request}`;
    if (command.type === 'StartWave') startQueued = true;
    sim.dispatch({ ...command, requestId }); return requestId;
  };
  const controlsFor = (owner: number): GameControls => {
    const valid = () => !disposed && owner === epoch;
    return {
      aimStrike(value){
        if(!valid()) return;
        aiming=value && !paused && current.phase==='combat' && (current.abilities?.nuclear??0)<=current.tick;
        updatePreview();publish();
      },
      selectTower(type) { if (valid()) { aiming=false;selectedTower = type; updatePreview(); publish(); } },
      inspectTower(towerId) {
        if (valid()) {
          const next = towerId !== null && current.towers.some(t => t.id === towerId) ? towerId : null;
          if (inspectedTowerId !== next) { inspectedTowerId = next; publish(); }
        }
      },
      buildAt(cell) { return valid() && selectedTower ? dispatch({ type: 'BuildTower', towerType: selectedTower, cell }) : null; },
      tactics(command) {return valid()?dispatch(command):null;},
      startWave() { return valid() ? dispatch({ type: 'StartWave',manual:true }) : null; },
      upgradeTower(towerId) { return valid() ? dispatch({ type: 'UpgradeTower', towerId }) : null; },
      sellTower(towerId) { return valid() ? dispatch({ type: 'SellTower', towerId }) : null; },
      setAutoWave(enabled) {
        if (valid() && hasTimer) { autoWave = enabled; publish(); }
      },
      setPaused(value) { if (valid() && paused !== value) { paused = value; clock.setPaused(value); lastTime = null; publish(); } },
      setSpeed(value) { if (valid()) { speed = value; clock.setSpeed(value); publish(); } },
      restart() { if (valid()) restart(); },
    };
  };
  const subscribe: Game['subscribe'] = listener => {
    if (disposed) return () => {};
    listeners.add(listener); return () => { listeners.delete(listener); };
  };
  const mount = () => {
    view = createGameScene(engine, config);
    const controls = controlsFor(epoch);
    input = createInput(canvas, view.scene, config.grid, {
      hover(cell) {
        if (cell?.x===hoverCell?.x && cell?.z===hoverCell?.z) return;
        hoverCell = cell; updatePreview(); publish();
      },
      place(cell) {
        if(aiming){
          if(paused||cell.x<0||cell.z<0||cell.x>=config.grid.width||cell.z>=config.grid.depth) return;
          dispatch({type:'UseAbility',ability:'nuclear',cell});
          controls.aimStrike!(false);
          return;
        }
        const existing = towerAtCell(cell);
        if (paused || !selectedTower || current.phase === 'won' || current.phase === 'lost') {
          const next = existing ? existing.id : null;
          if (inspectedTowerId !== next) { inspectedTowerId = next; publish(); }
          return;
        }
        if (existing) {
          controls.inspectTower(existing.id);
          return;
        }
        controls.buildAt(cell);
      },
      zoom: view.camera.zoom,
      pan: view.camera.pan,
    });
    const owner = epoch;
    view.world.creatures.ready?.finally(() => {
      if (!disposed && owner === epoch) publish();
    });
    hud = options.mountHud?.(hudRoot, controls, state(), listener => owner === epoch && !disposed ? subscribe(listener) : () => {});
    view.world.render(previous, current, 0, 0, []);
  };
  const restart = () => {
    if (disposed) return;
    // A failed frame can leave Babylon's callback registered without a pending frame.
    engine.stopRenderLoop(frame);
    aiming=false;if(canvas.style) canvas.style.cursor='';
    epoch++; hud?.dispose(); input.dispose(); view.dispose(); listeners.clear();
    config = options.restartConfig?.() ?? config;
    sim = newSimulation(); clock.reset();
    previous = current = sim.snapshot(); paused = false; speed = 1; selectedTower = pickInitialTower(); inspectedTowerId = null; hoverCell = null; preview = null;
    autoWave = hasTimer; remaining = waitTicks(); startQueued = false;
    alpha = visualTime = request = 0; lastTime = null; mount();
    engine.runRenderLoop(frame);
  };
  const resize = () => { engine.resize(); view.camera.resize(); updatePreview(); };
  const visibility = () => { clock.discardBacklog(); lastTime = null; };
  const frame = () => {
    if (disposed || host.document.hidden) { lastTime = null; return; }
    const now = performance.now();
    const elapsed = lastTime === null ? 0 : (now - lastTime) / 1000; lastTime = now;
    const events: SimEvent[] = [], results: CommandResult[] = [];
    const advance = clock.advance(elapsed);
    for (let i = 0; i < advance.steps; i++) {
      if (autoWave && waiting() && !startQueued && --remaining <= 0) dispatch({ type: 'StartWave' });
      startQueued = false;
      previous = current; results.push(...sim.step()); events.push(...sim.drainEvents()); current = sim.snapshot();
      if (current.phase !== previous.phase && waiting()) remaining = waitTicks();
    }
    if (!paused) {
      alpha = advance.alpha;
      // Terminal sim stops ticking; finish bounded effects using presentation time only.
      visualTime = current.phase === 'won' || current.phase === 'lost'
        ? Math.max(visualTime, current.tick) + Math.min(elapsed, 0.25) * 30 * speed
        : Math.max(0, current.tick - 1 + alpha);
    }
    if (advance.steps) {
      for (const event of events) {
        if (event.type === 'TowerBuilt') inspectedTowerId = event.towerId;
      }
      if (inspectedTowerId !== null && !current.towers.some(t => t.id === inspectedTowerId)) {
        inspectedTowerId = null;
      }
      updatePreview();
    }
    view.world.render(previous, current, alpha, visualTime, events, inspectedTowerId);
    view.scene.render();
    view.effects?.draw(current,previous,visualTime,alpha,events,
      aiming && hoverCell && hoverCell.x>=0 && hoverCell.z>=0 && hoverCell.x<config.grid.width && hoverCell.z<config.grid.depth
        ? cellToWorld(config.grid,hoverCell):undefined);
    publish(events, results);
  };
  mount(); host.window.addEventListener('resize', resize); host.document.addEventListener('visibilitychange', visibility);
  const resizeObserver = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(resize);
  resizeObserver?.observe(canvas);
  engine.runRenderLoop(frame);
  return {
    getState: state, subscribe,
    tactics(command) { return controlsFor(epoch).tactics!(command); },
    selectTower(type) { controlsFor(epoch).selectTower(type); }, inspectTower(towerId) { controlsFor(epoch).inspectTower(towerId); }, buildAt(cell) { return controlsFor(epoch).buildAt(cell); },
    startWave() { return controlsFor(epoch).startWave(); }, setPaused(value) { controlsFor(epoch).setPaused(value); },
    upgradeTower(towerId) { return controlsFor(epoch).upgradeTower(towerId); },
    sellTower(towerId) { return controlsFor(epoch).sellTower(towerId); },
    setAutoWave(value) { controlsFor(epoch).setAutoWave?.(value); },
    setSpeed(value) { controlsFor(epoch).setSpeed(value); }, restart,
    dispose() {
      if (disposed) return; disposed = true; epoch++;
      engine.stopRenderLoop(frame); host.window.removeEventListener('resize', resize); host.document.removeEventListener('visibilitychange', visibility);
      resizeObserver?.disconnect();
      hud?.dispose(); listeners.clear(); input.dispose(); view.dispose(); engine.dispose();
    },
  };
}
