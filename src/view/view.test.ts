import { describe, it, expect, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { prototypeConfig } from '../data/prototype';
import { createSimulation } from '../sim/simulation';
import { queryBuild } from '../sim/grid';
import { createGameScene } from './scene';
import { pickCell, createInput } from './input';

describe('CP06 headless presentation (not visual evidence)', () => {
  it('projects XZ cells and picks them after clamped zoom and resize with CSS offsets', () => {
    const engine = new NullEngine({ renderWidth: 800, renderHeight: 600, textureSize: 256, deterministicLockstep: false, lockstepMaxSteps: 4 });
    const view = createGameScene(engine, prototypeConfig);
    let renderWidth = 800, renderHeight = 600;
    vi.spyOn(engine, 'getRenderWidth').mockImplementation(() => renderWidth);
    vi.spyOn(engine, 'getRenderHeight').mockImplementation(() => renderHeight);
    let canvasRect = { left: 70, top: 30, width: 400, height: 300 };
    const canvas = { getBoundingClientRect: () => canvasRect };
    const check = () => {
      view.scene.updateTransformMatrix(true);
      const point = Vector3.Project(new Vector3(5.5, 0, 2.5), Matrix.Identity(), view.scene.getTransformMatrix(), view.camera.camera.viewport.toGlobal(renderWidth, renderHeight));
      const clientX = canvasRect.left + (point.x * canvasRect.width) / renderWidth;
      const clientY = canvasRect.top + (point.y * canvasRect.height) / renderHeight;
      expect(pickCell(view.scene, canvas as HTMLCanvasElement, prototypeConfig.grid, clientX, clientY)).toEqual({ x: 5, z: 2 });
    };
    check(); view.camera.zoom(-99999); check(); view.camera.zoom(99999); check();
    // Proven dimension and aspect ratio change (800x600 aspect 1.33 -> 1200x500 aspect 2.4).
    renderWidth = 1200; renderHeight = 500;
    canvasRect = { left: 50, top: 20, width: 600, height: 250 };
    view.camera.resize(); check();
    expect(pickCell(view.scene, canvas as HTMLCanvasElement, prototypeConfig.grid, 0, 0)).toBeNull();
    view.dispose(); view.dispose(); expect(engine.scenes).toHaveLength(0); engine.dispose();
  });

  it('anchors zoom, drags in CSS pixels, and only places on a click', () => {
    const engine = new NullEngine();
    const view = createGameScene(engine, prototypeConfig);
    const canvas = new EventTarget() as HTMLCanvasElement;
    canvas.getBoundingClientRect = () => ({ left: 20, top: 10, width: 800, height: 600 } as DOMRect);
    const place = vi.fn();
    const input = createInput(canvas, view.scene, prototypeConfig.grid, { ...view.camera, place, hover: vi.fn() });
    const send = (type: string, clientX: number, clientY: number) =>
      canvas.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, button: 0, clientX, clientY, deltaY: -900 }));
    const pick = (x: number, y: number) => pickCell(view.scene, canvas, prototypeConfig.grid, x, y);
    const start = pick(340, 270);
    expect(start).not.toBeNull();
    send('wheel', 340, 270);
    expect(pick(340, 270)).toEqual(start);
    send('pointerdown', 340, 270);
    send('pointermove', 420, 310);
    send('pointerup', 420, 310);
    expect(pick(420, 310)).toEqual(start);
    send('pointerdown', 420, 310);
    send('pointercancel', 420, 310);
    send('pointerup', 420, 310);
    expect(place).not.toHaveBeenCalled();
    send('pointerdown', 420, 310);
    send('pointerup', 420, 310);
    expect(place).toHaveBeenCalledWith(start);
    const cam = view.camera.camera;
    view.camera.pan(100, -100);
    const edge = cam.orthoLeft;
    view.camera.pan(1, -1);
    expect(cam.orthoLeft).toBe(edge);
    view.camera.zoom(9999);
    expect(cam.orthoLeft).toBe(-cam.orthoRight!);
    expect(cam.orthoTop).toBe(-cam.orthoBottom!);
    input.dispose(); view.dispose(); engine.dispose();
  });

  it('uses query cells/verdict for preview, renders modular deploy/aim/recoil and tick effects without changing sim', () => {
    const engine = new NullEngine(); const view = createGameScene(engine, prototypeConfig);
    const sim = createSimulation(prototypeConfig, 1);
    const preview = queryBuild(prototypeConfig, sim.snapshot(), 'tank', { x: 4, z: 1 });
    view.world.preview(preview);
    expect(view.scene.meshes.filter(m => m.name === 'placement-preview')).toHaveLength(4);
    sim.dispatch({ type: 'BuildTower', towerType: 'tank', cell: { x: 4, z: 1 }, requestId: 'b' });
    sim.step(); const initial = sim.snapshot(); sim.drainEvents();
    view.world.render(initial, initial, 1, 1, []);
    const rig = view.world.tanks.get(initial.towers[0].id)!; const high = rig.body.position.y;
    for (let i = 0; i < 30; i++) sim.step();
    const ready = sim.snapshot(); view.world.render(initial, ready, 1, 31, []);
    expect(rig.body.position.y).toBeLessThan(high);
    expect(rig.supports[0].mesh.position.x).toBeCloseTo(-0.85);
    rig.shot(31); rig.update({ ...ready.towers[0], aimPoint: { x: 10, z: 2 } }, 31);
    expect(rig.turret.rotation.y).toBeCloseTo(Math.PI / 2);
    expect(rig.barrel.position.z).toBeCloseTo(0.26);
    const event = { type: 'Impact' as const, id: 500, tick: 31, projectileId: 3, position: { x: 5, z: 3 }, radius: 1.5, hitEnemyIds: [] };
    view.world.render(ready, ready, 1, 32, [event]);
    expect(view.world.effects.size).toBe(1);
    const scale = view.world.effects.get(500)!.mesh.scaling.x;
    view.world.render(ready, ready, 1, 32, []);
    expect(view.world.effects.get(500)!.mesh.scaling.x).toBe(scale);
    expect(sim.snapshot()).toEqual(ready);
    view.world.render(ready, ready, 1, 44, []); expect(view.world.effects.size).toBe(0);
    view.dispose(); engine.dispose();
  });

  it('merges static terrain by material, keeps world coordinates and disposes cleanly with the tank rig meshes', () => {
    const engine = new NullEngine(); const view = createGameScene(engine, prototypeConfig);
    const scene = view.scene;
    const named = (name: string) => scene.meshes.filter(m => m.name === name);
    expect(scene.meshes.filter(m => m.name.startsWith('cell-'))).toHaveLength(0);
    const [terrain, road, blocked] = ['terrain-tiles', 'path-tiles', 'blocked-tiles'].map(n => { expect(named(n)).toHaveLength(1); return named(n)[0]; });
    expect([terrain, road, blocked].every(m => !m.isPickable && m.material !== null)).toBe(true);
    const { grid } = prototypeConfig;
    // 12x8 grid: 12 path cells, 1 blocked cell, rest terrain; 24 vertices per box.
    expect(road.getTotalVertices()).toBe(12 * 24);
    expect(blocked.getTotalVertices()).toBe(24);
    expect(terrain.getTotalVertices()).toBe((grid.width * grid.depth - 13) * 24);
    for (const m of [terrain, road, blocked]) m.computeWorldMatrix(true);
    const bounds = road.getBoundingInfo().boundingBox;
    expect(bounds.minimumWorld.x).toBeCloseTo(0.5 - 0.485); expect(bounds.maximumWorld.x).toBeCloseTo(11.5 + 0.485);
    expect(bounds.minimumWorld.z).toBeCloseTo(3.5 - 0.485); expect(bounds.maximumWorld.z).toBeCloseTo(3.5 + 0.485);
    expect(bounds.minimumWorld.y).toBeCloseTo(-0.14); expect(bounds.maximumWorld.y).toBeCloseTo(-0.02);
    expect(terrain.material!.name).toBe('terrain'); expect(road.material!.name).toBe('path'); expect(blocked.material!.name).toBe('metal');
    const sim = createSimulation(prototypeConfig, 1);
    sim.dispatch({ type: 'BuildTower', towerType: 'tank', cell: { x: 4, z: 1 }, requestId: 'b' }); sim.step();
    const snap = sim.snapshot(); view.world.render(snap, snap, 1, 1, []);
    expect(scene.meshes.filter(m => m.name.startsWith('track-'))).toHaveLength(1);
    const staticAndTank = scene.meshes.length;
    expect(named('build-base')).toHaveLength(1);
    expect(named('build-lift')).toHaveLength(1);
    expect(staticAndTank).toBe(3 + 1 + 1 + 1 + 1 + 4 + 2);
    view.dispose(); expect(scene.meshes).toHaveLength(0); expect(scene.materials).toHaveLength(0); engine.dispose();
  });

  it('removes input handlers idempotently and never handles an overlaid target', () => {
    const engine = new NullEngine(); const view = createGameScene(engine, prototypeConfig);
    const canvas = new EventTarget() as HTMLCanvasElement;
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 600 } as DOMRect);
    let zooms = 0, hovers = 0, places = 0;
    const input = createInput(canvas, view.scene, prototypeConfig.grid, {
      hover() { hovers++; },
      place() { places++; },
      zoom() { zooms++; },
      pan() {},
    });
    // Events whose target is not canvas (such as an overlaid HUD element) must be ignored.
    const overlaidTarget = new EventTarget();
    const overlaidWheel = new Event('wheel', { cancelable: true });
    Object.defineProperty(overlaidWheel, 'target', { value: overlaidTarget });
    Object.defineProperty(overlaidWheel, 'deltaY', { value: 10 });
    canvas.dispatchEvent(overlaidWheel);
    expect(zooms).toBe(0);
    expect(overlaidWheel.defaultPrevented).toBe(false);

    const overlaidMove = new Event('pointermove');
    Object.defineProperty(overlaidMove, 'target', { value: overlaidTarget });
    canvas.dispatchEvent(overlaidMove);
    expect(hovers).toBe(0);

    const overlaidDown = new Event('pointerdown');
    Object.defineProperty(overlaidDown, 'target', { value: overlaidTarget });
    Object.defineProperty(overlaidDown, 'button', { value: 0 });
    canvas.dispatchEvent(overlaidDown);
    expect(places).toBe(0);

    // Direct canvas event is handled.
    const wheel = new Event('wheel', { cancelable: true }); Object.defineProperty(wheel, 'deltaY', { value: 10 });
    canvas.dispatchEvent(wheel); expect(zooms).toBe(1); expect(wheel.defaultPrevented).toBe(true);

    // Disposal removes handlers idempotently.
    input.dispose(); input.dispose(); canvas.dispatchEvent(new Event('wheel')); expect(zooms).toBe(1);
    view.dispose(); engine.dispose();
  });
});
