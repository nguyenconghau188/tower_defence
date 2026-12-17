import {railTrack} from '../sim/rail';
import { towerScale, towerLayout } from './towerLayout';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { createOutpostTower } from './outpostTowers';
import type { Material } from '@babylonjs/core/Materials/material';
import type { Scene } from '@babylonjs/core/scene';
import type { TowerSnapshot } from '../sim/types';
import { createGatlingView } from './gatlingView';
import { createTankView } from './tankView';

/** Owns meshes/nodes only. Materials are shared and owned by world. No gameplay callbacks. */
export function createTowerView(
  scene: Scene,
  tower: TowerSnapshot,
  armor: Material,
  dark: Material,
  tankSurface?: Material,
) {
  const surface = tankSurface ?? armor;
  const tank = tower.towerType === 'tank' ? createTankView(scene, tower.id, armor, dark, surface, tower.level) : null;
  const root = tank?.root ?? new TransformNode(`tower-${tower.id}`, scene);
  root.scaling.setAll(towerScale(tower.towerType));
  const head = tank?.turret ?? new TransformNode(`head-${tower.id}`, scene);
  if (!tank) { head.parent = root; head.position.y = .65; }
  const modules = new TransformNode(`modules-${tower.id}-L${tower.level}`, scene);
  modules.parent = head;
  if (tower.rail) {
    const {heading,offset}=railTrack(tower.position,tower.rail,0);
    head.rotation.y=Math.atan2(heading.x,heading.z);
    modules.position.x=offset/root.scaling.x;
  }
  const level = tower.level;
  const layout = towerLayout(tower.towerType, level);
  if (tower.towerType === 'gatling') {
    createGatlingView(scene, tower.id, level, root, modules, surface);
  } else {
    createOutpostTower(tower, root, modules, surface);
  }
  let shotTick = -Infinity;
  return { root, level, towerType: tower.towerType,
    // Preserve the established tank inspection surface for renderer/benchmark consumers.
    body: tank?.body ?? head, turret: tank?.turret ?? head, barrel: tank?.barrel ?? head, supports: tank?.supports ?? [],
    // Transform the local effect sockets with the animated model, including recoil.
    tips() {
      const matrix = (tank?.barrel ?? modules).computeWorldMatrix(true);
      return layout.xs.map(x => Vector3.TransformCoordinates(new Vector3(x,layout.y,layout.z), matrix));
    },
    shot(tick: number) { shotTick = tick; tank?.shot(tick); },
    update(snapshot: TowerSnapshot, time: number) {
      if (tank) tank.update(snapshot, time);
      else {
        root.position.set(snapshot.position.x, 0, snapshot.position.z);
        if (!tower.rail && snapshot.aimPoint) head.rotation.y = Math.atan2(snapshot.aimPoint.x - snapshot.position.x, snapshot.aimPoint.z - snapshot.position.z);
        modules.position.z = tower.towerType !== 'flame' && tower.towerType !== 'pulse' && time - shotTick < 4 ? -.06 * (1 - Math.max(0, time - shotTick) / 4) : 0;
      }
    }, dispose() { root.dispose(false); },
  };
}
