import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import type { GameConfig } from '../sim/config';

/** No attached camera inputs: the only permitted camera operation is bounded zoom. */
export function createCamera(scene: Scene, grid: GameConfig['grid']) {
  const center = new Vector3(grid.origin.x + grid.width / 2, 0, grid.origin.z + grid.depth / 2);
  const camera = new FreeCamera('fixed-oblique', center.add(new Vector3(4, 15, -14)), scene);
  camera.setTarget(center);
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
  camera.minZ = 0.1;
  camera.maxZ = 100;
  let zoom = 1;
  const fit = () => {
    const engine = scene.getEngine();
    const aspect = engine.getRenderWidth() / Math.max(1, engine.getRenderHeight());
    // Project both grid axes onto the fixed camera basis, including room for scenery.
    const horizontal = Math.hypot(4, 14);
    const width = (14 * grid.width + 4 * grid.depth) / horizontal;
    const height = (4 * grid.width + 14 * grid.depth) / horizontal * 15 / Math.hypot(horizontal, 15);
    const half = Math.max(height + 1.35, (width + .6) / aspect) / (2 * zoom);
    camera.orthoTop = half;
    camera.orthoBottom = -half;
    camera.orthoLeft = -half * aspect;
    camera.orthoRight = half * aspect;
    camera.getProjectionMatrix(true);
  };
  fit();
  return { camera, resize: fit, zoom(delta: number) {
    zoom = Math.min(2.1, Math.max(0.75, zoom * Math.exp(-delta * 0.001)));
    fit();
  }, dispose() { camera.dispose(); } };
}
