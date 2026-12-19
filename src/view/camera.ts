import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import type { GameConfig } from '../sim/config';

/** No attached camera inputs: shift the orthographic window without rotating the camera. */
export function createCamera(scene: Scene, grid: GameConfig['grid']) {
  const center = new Vector3(grid.origin.x + grid.width / 2, 0, grid.origin.z + grid.depth / 2);
  const camera = new FreeCamera('fixed-oblique', center.add(new Vector3(4, 15, -14)), scene);
  camera.setTarget(center);
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
  camera.minZ = 0.1;
  camera.maxZ = 100;
  let zoom = 1, offsetX = 0, offsetY = 0;
  const fit = () => {
    const engine = scene.getEngine();
    const aspect = engine.getRenderWidth() / Math.max(1, engine.getRenderHeight());
    // Project both grid axes onto the fixed camera basis, including room for scenery.
    const horizontal = Math.hypot(4, 14);
    const width = (14 * grid.width + 4 * grid.depth) / horizontal;
    const height = (4 * grid.width + 14 * grid.depth) / horizontal * 15 / Math.hypot(horizontal, 15);
    const half = Math.max(height + 1.35, (width + .6) / aspect) / (2 * zoom);
    // Stay within the original overview, including its margins for the HUD.
    const limit = half * Math.max(0, zoom - 1);
    offsetX = Math.max(-limit * aspect, Math.min(limit * aspect, offsetX));
    offsetY = Math.max(-limit, Math.min(limit, offsetY));
    camera.orthoTop = offsetY + half;
    camera.orthoBottom = offsetY - half;
    camera.orthoLeft = offsetX - half * aspect;
    camera.orthoRight = offsetX + half * aspect;
    camera.getProjectionMatrix(true);
  };
  fit();
  // Coordinates are fractions of the canvas, with Y increasing downwards.
  const shift = (dx: number, dy: number) => {
    offsetX -= dx * (camera.orthoRight! - camera.orthoLeft!);
    offsetY += dy * (camera.orthoTop! - camera.orthoBottom!);
  };
  return {
    camera, resize: fit,
    pan(dx: number, dy: number) {
      shift(dx, dy);
      fit();
    },
    zoom(delta: number, x = .5, y = .5) {
      const next = Math.min(2.1, Math.max(0.75, zoom * Math.exp(-delta * 0.001)));
      const change = 1 - zoom / next;
      shift((.5 - x) * change, (.5 - y) * change);
      zoom = next;
      fit();
    },
    dispose() { camera.dispose(); },
  };
}
