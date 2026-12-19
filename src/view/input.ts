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
  hover(cell: Cell | null): void;
  place(cell: Cell): void;
  zoom(delta: number, x: number, y: number): void;
  pan(dx: number, dy: number): void;
}) {
  const cell = (event: MouseEvent) => pickCell(scene, canvas, grid, event.clientX, event.clientY);
  let press: { id: number; x: number; y: number; dragging: boolean } | null = null;
  const down = (event: PointerEvent) => {
    if (event.target !== canvas || event.button !== 0 || press) return;
    canvas.setPointerCapture?.(event.pointerId);
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
  };
  const drag = (event: PointerEvent) => {
    if (!press) return;
    const dx = event.clientX - press.x, dy = event.clientY - press.y;
    if (!press.dragging && Math.hypot(dx, dy) < 5) return;
    if (!press.dragging) callbacks.hover(null);
    press.dragging = true;
    press.x = event.clientX;
    press.y = event.clientY;
    const rect = canvas.getBoundingClientRect();
    if (rect.width && rect.height && (dx || dy)) callbacks.pan(dx / rect.width, dy / rect.height);
  };
  const move = (event: PointerEvent) => {
    if (event.target !== canvas || (press && press.id !== event.pointerId)) return;
    drag(event);
    if (!press?.dragging) callbacks.hover(cell(event));
  };
  const up = (event: PointerEvent) => {
    if (!press || press.id !== event.pointerId) return;
    drag(event);
    const { dragging } = press;
    press = null;
    const hit = cell(event);
    if (dragging) callbacks.hover(hit);
    else if (hit) callbacks.place(hit);
  };
  const cancel = (event: PointerEvent) => {
    if (!press || press.id !== event.pointerId) return;
    press = null;
    callbacks.hover(null);
  };
  const leave = () => callbacks.hover(null);
  const wheel = (event: WheelEvent) => {
    if (event.target !== canvas) return;
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    callbacks.zoom(event.deltaY, (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
    if (!press?.dragging) callbacks.hover(cell(event));
  };
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('lostpointercapture', cancel);
  canvas.addEventListener('pointerleave', leave);
  canvas.addEventListener('wheel', wheel, { passive: false });
  return { dispose() {
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointerup', up);
    canvas.removeEventListener('pointercancel', cancel);
    canvas.removeEventListener('lostpointercapture', cancel);
    canvas.removeEventListener('pointerleave', leave);
    canvas.removeEventListener('wheel', wheel);
    if (press && canvas.hasPointerCapture?.(press.id)) canvas.releasePointerCapture(press.id);
    press = null;
  } };
}
