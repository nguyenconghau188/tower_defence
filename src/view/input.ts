import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreatePickingRay } from '@babylonjs/core/Culling/ray';
import type { Scene } from '@babylonjs/core/scene';
import { worldToCell } from '../sim/grid';
import type { GameConfig } from '../sim/config';
import type { Cell } from '../sim/types';

/** CSS client pixels -> engine pixels, independent of DPR and canvas offsets. */
export function pickCell(scene: Scene, canvas: Pick<HTMLCanvasElement, 'getBoundingClientRect'>, grid: GameConfig['grid'], clientX: number, clientY: number): Cell | null {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const engine = scene.getEngine();
  const x = (clientX - rect.left) * engine.getRenderWidth() / rect.width;
  const y = (clientY - rect.top) * engine.getRenderHeight() / rect.height;
  if (x < 0 || y < 0 || x >= engine.getRenderWidth() || y >= engine.getRenderHeight()) return null;
  const ray = CreatePickingRay(scene, x, y, Matrix.Identity(), scene.activeCamera);
  if (Math.abs(ray.direction.y) < 1e-8) return null;
  const distance = -ray.origin.y / ray.direction.y;
  if (distance < 0) return null;
  const point = ray.origin.add(ray.direction.scale(distance));
  return worldToCell(grid, new Vector3(point.x, 0, point.z));
}

export function createInput(canvas: HTMLCanvasElement, scene: Scene, grid: GameConfig['grid'], callbacks: {
  hover(cell: Cell | null): void; place(cell: Cell): void; zoom(delta: number): void;
}) {
  const cell = (event: PointerEvent) => pickCell(scene, canvas, grid, event.clientX, event.clientY);
  const move = (event: PointerEvent) => { if (event.target === canvas) callbacks.hover(cell(event)); };
  const down = (event: PointerEvent) => { if (event.target === canvas && event.button === 0) { const hit = cell(event); if (hit) callbacks.place(hit); } };
  const leave = () => callbacks.hover(null);
  const wheel = (event: WheelEvent) => { if (event.target === canvas) { event.preventDefault(); callbacks.zoom(event.deltaY); callbacks.hover(pickCell(scene, canvas, grid, event.clientX, event.clientY)); } };
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointerleave', leave);
  canvas.addEventListener('wheel', wheel, { passive: false });
  let disposed = false;
  return { dispose() {
    if (disposed) return; disposed = true;
    canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointerleave', leave); canvas.removeEventListener('wheel', wheel);
  } };
}
