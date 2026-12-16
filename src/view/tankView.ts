import { towerLayout } from './towerLayout';
import { Plates } from './plates';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Scene } from '@babylonjs/core/scene';
import type { TowerSnapshot } from '../sim/types';

const rubber='#101e2e', slate='#30475b', armorBlue='#7395a9', pearl='#d5e9f0';
const teal='#11ad99', mint='#82fff0';

export function createTankView(
  scene: Scene,
  id: number,
  armor: StandardMaterial,
  dark: StandardMaterial,
  surface: StandardMaterial = armor,
  level: TowerSnapshot['level'] = 1,
) {
  const root = new TransformNode(`tank-${id}`, scene);


  const tracks = new Plates();
  tracks.plate(0,.15,0,1.36,.22,1.13,slate);
  for (const side of [-1,1]) {
    tracks.plate(side*.61,.16,0,.39,.31,1.55,rubber,0,.93);
    tracks.plate(side*.61,.324,0,.386,.12,1.36,armorBlue,0,.86);
  }
  tracks.mount('track-'+id,root,surface);

  const deck = new Plates();
  deck.plate(0,-.066,0,1.16,.23,1.43,slate,0,.92);
  deck.plate(0,.033,0,1.07,.144,1.34,armorBlue,0,.87);
  for (const side of [-1,1]) {
    deck.plate(side*.606,-.035,0,.24,.118,1.16,teal);
    deck.plate(side*.365,.02,.633,.18,.063,.08,mint);
  }
  deck.drum(0,.11,0,.91,.115,rubber);
  const body = deck.mount('body-'+id,root,surface);
  const turret = new TransformNode('turret-'+id,scene);
  turret.parent = body;
  const cap = new Plates();
  cap.plate(0,.265,-.064,.92,.28,.89,teal,0,.82);
  cap.plate(0,.408,-.115,.65,.104,.61,pearl,0,.85);
  cap.plate(0,.464,-.115,.144,.02,.47,teal);
  cap.plate(0,.295,.324,.58,.224,.23,slate);
  cap.mount('turret-cap-'+id,turret,surface);

  const elevation = new TransformNode('elevation-'+id,scene);
  elevation.parent = turret;
  elevation.position.set(0,.315,.22);
  const tubes = new Plates();
  for (const x of towerLayout('tank',level).xs) {
    tubes.drum(x,0,-.056,.158,.592,rubber,Math.PI/2);
    tubes.drum(x,0,.174,.201,.18,pearl,Math.PI/2);
    tubes.drum(x,0,.269,.144,.032,teal,Math.PI/2);
  }
  const barrel = tubes.mount('barrel-'+id,elevation,surface);
  // Compact sliding corners stay tucked against the track guards.
  const supports = [-1,1].flatMap(x => [-1,1].map(z => {
    const pad = new Plates();
    pad.plate(-x*.10,0,-z*.10,.27,.24,.27,slate);
    return {mesh:pad.mount('pad-'+id+'-'+x+'-'+z,root,surface),x,z};
  }));

  let shotTick = -Infinity;
  return {
    root,
    body,
    turret,
    barrel,
    supports,
    shot(tick: number) { shotTick = tick; },
    update(tower: TowerSnapshot, time: number) {
      root.position.set(tower.position.x, 0, tower.position.z);
      const p = tower.deployProgress;
      body.position.y = 0.68 - 0.22 * p;
      for (const { mesh, x, z } of supports) {
        mesh.position.set(x * (0.45 + p * 0.4), 0.15, z * (0.4 + p * 0.4));
      }
      elevation.rotation.x = (1 - p) * 0.65;
      if (tower.aimPoint) {
        turret.rotation.y = Math.atan2(tower.aimPoint.x - tower.position.x, tower.aimPoint.z - tower.position.z);
      }
      const age = Math.max(0, time - shotTick);
      barrel.position.z = 0.48 - (age < 6 ? 0.22 * (1 - age / 6) : 0);
    },
    dispose() { root.dispose(false); },
  };
}
