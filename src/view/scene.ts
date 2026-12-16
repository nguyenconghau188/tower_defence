import { fieldEffects } from './fieldEffects';
import { Scene } from '@babylonjs/core/scene';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import type { GameConfig } from '../sim/config';
import { createCamera } from './camera';
import { createWorld } from './world';

export function createGameScene(engine: AbstractEngine, config: GameConfig) {
  const scene = new Scene(engine); scene.clearColor = new Color4(0, 0, 0, 0);
  const light = new HemisphericLight('sky', new Vector3(0.4, 1, -0.3), scene); light.intensity = 1.15;
  const camera = createCamera(scene, config.grid);
  const world = createWorld(scene, config);
  const effects=fieldEffects(scene,config,world.exhaust);
  let disposed = false;
  return { scene, camera, world, effects, dispose() {
    if (disposed) return; disposed = true;
    effects?.dispose(); world.dispose(); camera.dispose(); light.dispose(); scene.dispose();
  } };
}
