import type { Material } from '@babylonjs/core/Materials/material';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Plates } from './plates';

function ease(p: number) {
  const t = Math.max(0, Math.min(1, p));
  return t * t * (3 - 2 * t);
}

// All motion is sampled from the deployment tick, even when the renderer is paused.
export function construction(root: TransformNode, surface: Material, tank: boolean) {
  const parts = root.getChildMeshes().map(mesh => {
    const start = /^(foundation|track|pad|gatling-legs)-/.test(mesh.name) ? .1
      : /^(body|gatling-torso)-/.test(mesh.name) ? .35
      : mesh.name.startsWith('barrel-') ? .74 : .56;
    return { mesh, start, position: mesh.position.clone(), scale: mesh.scaling.clone() };
  });
  const r = tank ? 1.32 : .71;
  const slab = new Plates(), clamps = new Plates();
  slab.plate(0,.055,0,2*r,.11,2*r,'#374657');
  slab.plate(0,.13,0,1.72*r,.05,1.72*r,'#71828c');
  for (const x of [-1,1]) for (const z of [-1,1]) {
    slab.plate(x*r*.84,.15,z*r*.84,.23,.16,.23,'#ffaf36');
    clamps.plate(x*r,.03,z*r*.78,.09,.09,r*.54,'#65fff6');
    clamps.plate(x*r*.78,.03,z*r,r*.54,.09,.09,'#65fff6');
  }
  const base = slab.mount('build-base',root,surface);
  const lift = clamps.mount('build-lift',root,surface);
  function update(p: number) {
    const open = .35 + .65*ease(p/.13);
    base.scaling.set(open,1,open).scaleInPlace(1-ease((p-.86)/.14));
    lift.position.y = .18 + (tank ? 1.25 : 1.65)*ease((p-.08)/.8);
    lift.scaling.setAll(open*(1-ease((p-.87)/.13)));
    for (const { mesh, start, position, scale } of parts) {
      const t = ease((p-start)/(start > .7 ? .24 : .32));
      mesh.setEnabled(t > 0);
      mesh.scaling.copyFrom(scale).scaleInPlace(1-(1-t)**3);
      mesh.position.copyFrom(position);
      if (start > .7) mesh.position.z += (1-t)*1.3;
      else mesh.position.y += (1-t)*.95;
    }
  }
  update(0);
  return { update, finish() { update(1); base.dispose(); lift.dispose(); } };
}
