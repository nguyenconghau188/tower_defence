import {finish,towerTrim} from './towerFinish';
import { towerLayout } from './towerLayout';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Material } from '@babylonjs/core/Materials/material';
import type { Scene } from '@babylonjs/core/scene';

const GOLIATH = {
  gunmetal:finish.graphite, steelMid:finish.silver, steelLight:finish.edge,
  dark:finish.rubber, glass:'#08111d',
  joint:finish.steel, cyan:finish.sensor,
} as const;

function paint(mesh: Mesh, hex: string): Mesh {
  const { r, g, b } = Color3.FromHexString(hex);
  const count = mesh.getTotalVertices();
  const colors = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    colors[o] = r; colors[o + 1] = g; colors[o + 2] = b; colors[o + 3] = 1;
  }
  mesh.setVerticesData(VertexBuffer.ColorKind, colors);
  mesh.isPickable = false;
  return mesh;
}

function merge(name: string, parts: Mesh[], material: Material, parent: TransformNode): Mesh {
  const merged = Mesh.MergeMeshes(parts, true, false, undefined, false, false);
  if (!merged) throw new Error(`Không thể gộp lưới ${name}`);
  merged.name = name;
  merged.material = material;
  merged.isPickable = false;
  merged.parent = parent;
  return merged;
}

export function createGatlingView(
  scene: Scene,
  id: number,
  level: 1 | 2 | 3 | 4,
  root: TransformNode,
  modules: TransformNode,
  surface: Material,
  singleBore = false,
) {
  const trim=towerTrim(level);
  const box = (name: string, w: number, h: number, d: number, x: number, y: number, z: number, hex: string, rx = 0, ry = 0, rz = 0) => {
    const mesh = paint(CreateBox(`${name}-${id}`, { width: w, height: h, depth: d }, scene), hex);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    return mesh;
  };
  const cyl = (name: string, diameter: number, height: number, tessellation: number, x: number, y: number, z: number, hex: string, rx = 0, ry = 0, rz = 0) => {
    const mesh = paint(CreateCylinder(`${name}-${id}`, { diameter, height, tessellation }, scene), hex);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    return mesh;
  };

  // 1. Reverse-joint mech legs anchored on root (stationary base, 1 merged mesh)
  const legParts: Mesh[] = [
    cyl('landing-pad', .94, .055, 8, 0, -.636, 0, GOLIATH.dark),
    cyl('deck-bezel', .88, .03, 12, 0, -.602, 0, GOLIATH.joint),
    cyl('deck-ring', .84, .023, 12, 0, -.581, 0, GOLIATH.cyan),
    cyl('deck', .81, .04, 12, 0, -.559, 0, GOLIATH.gunmetal),
    cyl('bearing', .51, .031, 12, 0, -.534, 0, GOLIATH.joint),
    ...[-1,1].map(s => box('ankle-guard',.205,.144,.24,s*.226,-.512,.048,trim.paint,.18)),
    box('pelvis', 0.28, 0.10, 0.24, 0, -0.06, 0, GOLIATH.dark),
  ];
  for (const sx of [-1, 1]) {
    const lx = sx * 0.21;
    legParts.push(
      // Clawed footpad
      cyl('foot-pad', 0.22, 0.05, 8, lx, -0.625, 0.02, GOLIATH.gunmetal),
      box('toe-inner', 0.055, 0.045, 0.16, lx - sx * 0.045, -0.625, 0.14, GOLIATH.steelMid),
      box('toe-outer', 0.055, 0.045, 0.16, lx + sx * 0.045, -0.625, 0.14, GOLIATH.steelMid),
      box('ankle-red', 0.14, 0.065, 0.14, lx, -0.57, 0.02, trim.shade),
      box('toe-cap', .175,.076,.135,lx,-.49,.187,GOLIATH.steelMid,.34),
      box('toe-lamp', .114,.022,.026,lx,-.493,.255,GOLIATH.cyan),
      cyl('piston', .053,.29,8,lx+sx*.068,-.402,-.049,GOLIATH.steelMid,-.58),
      cyl('knee-pin', .084,.018,8,lx+sx*.086,-.31,-.14,GOLIATH.steelLight,0,0,Math.PI/2),
      // Lower shin angled backward to knee joint
      box('shin', 0.105, 0.30, 0.115, lx, -0.43, -0.06, GOLIATH.gunmetal, -0.58),
      box('shin-plate', 0.08, 0.22, 0.04, lx, -0.42, -0.01, GOLIATH.steelLight, -0.58),
      // Reverse knee joint with red outer drum & steel inner actuator
      cyl('knee-red', 0.16, 0.10, 12, lx + sx * 0.03, -0.31, -0.14, trim.shade, 0, 0, Math.PI / 2),
      cyl('knee-bronze', 0.14, 0.11, 10, lx - sx * 0.02, -0.31, -0.14, GOLIATH.joint, 0, 0, Math.PI / 2),
      // Upper thigh angled forward up into pelvis
      box('thigh', 0.11, 0.26, 0.13, lx - sx * 0.03, -0.18, -0.06, GOLIATH.gunmetal, 0.56),
    );
  }
  // Offset legParts relative to root (head is at y = 0.65, so y = -0.65 is ground level)
  for (const part of legParts) part.position.y += 0.65;
  merge(`gatling-legs-${id}-L${level}`, legParts, surface, root);

  // 2. Torso cockpit pod + antennas on modules (rotates with aimPoint, 1 merged mesh)
  merge(`gatling-torso-${id}-L${level}`, [
    box('canopy',.256,.14,.34,0,.206,.052,GOLIATH.steelLight,.26),
    box('visor-rim',.289,.108,.119,0,.151,.226,GOLIATH.glass,.26),
    box('visor',.233,.054,.039,0,.146,.285,GOLIATH.cyan,.26),
    ...[-1,1].map(s=>box('antenna-beacon',.029,.045,.029,s*.124,.463,-.247,trim.lamp)),
    box('crest',.073,.033,.262,0,.285,.033,trim.paint,.26),
    box('torso-core', 0.36, 0.22, 0.42, 0, 0.06, -0.02, GOLIATH.gunmetal),
    box('torso-shell', 0.30, 0.09, 0.34, 0, 0.17, -0.04, GOLIATH.steelMid),
    box('torso-rear-red', 0.24, 0.08, 0.10, 0, 0.16, -0.21, trim.shade),
    box('cockpit-hood', 0.22, 0.16, 0.24, 0, 0.04, 0.18, GOLIATH.gunmetal, 0.42),
    box('cockpit-glass', 0.16, 0.09, 0.15, 0, 0.07, 0.20, GOLIATH.glass, 0.42),
    box('chin-bumper', 0.24, 0.05, 0.08, 0, -0.06, 0.23, trim.shade),
    box('chin-light-l', 0.035, 0.035, 0.035, -0.07, -0.01, 0.26, trim.lamp),
    box('chin-light-r', 0.035, 0.035, 0.035, 0.07, -0.01, 0.26, trim.lamp),
    box('antenna-l', 0.018, 0.34, 0.018, -0.11, 0.30, -0.20, GOLIATH.dark, -0.28, 0, -0.08),
    box('antenna-r', 0.018, 0.34, 0.018, 0.11, 0.30, -0.20, GOLIATH.dark, -0.28, 0, 0.08),
  ], surface, modules);

  // 3. Twin shoulder pylons + silver shoulder plates + rotary autocannon arms (1 merged mesh)
  const armParts: Mesh[] = [];
  for (const sx of [-1, 1]) {
    const ax = sx * 0.31;
    armParts.push(
      box('shoulder-mount', 0.18, 0.14, 0.26, ax, 0.08, -0.02, GOLIATH.gunmetal),
      box('pauldron',.24,.16,.382,ax,.112,-.022,GOLIATH.steelLight,-.23,0,-sx*.17),
      cyl('shoulder-joint',.204,.074,12,sx*.418,.089,-.029,GOLIATH.gunmetal,0,0,Math.PI/2),
      cyl('shoulder-bearing',.148,.081,12,sx*.423,.089,-.029,GOLIATH.steelMid,0,0,Math.PI/2),
      cyl('shoulder-pin',.076,.09,8,sx*.426,.089,-.029,trim.paint,0,0,Math.PI/2),
      ...[-.05,0,.05].map(z=>box('vent',.087,.024,.023,ax-sx*.024,.21+z*.24,z+.052,GOLIATH.gunmetal,-.23)),
      box('shoulder-red', 0.085, 0.15, 0.31, ax + sx * 0.076, 0.156, 0.02, trim.paint, -0.35, 0, -sx * 0.15),
      // Three cyan side sensor dots
      ...[-0.05, 0, 0.05].map(dz =>
        box('shoulder-led', 0.025, 0.025, 0.025, ax + sx * 0.095, 0.08, dz - 0.02, GOLIATH.cyan),
      ),
    );
  }
  const layout = towerLayout('gatling',level);
  for (const x of layout.xs) {
    armParts.push(box('arm-panel',.18,.15,.26,x,0,.18,GOLIATH.gunmetal));
    if(singleBore){
      armParts.push(
        cyl('breech',.16,.17,12,x,0,.34,GOLIATH.gunmetal,Math.PI/2),
        cyl('tube',.089,.52,12,x,0,.65,GOLIATH.steelMid,Math.PI/2),
        cyl('collar',.12,.045,12,x,0,.49,trim.paint,Math.PI/2),
        cyl('brake',.115,.104,12,x,0,.9,GOLIATH.steelLight,Math.PI/2),
        cyl('bore',.074,.01,12,x,0,.956,GOLIATH.dark,Math.PI/2),
      );
      continue;
    }
    armParts.push(
      cyl('central-tube',.074,.38,10,x,0,.45,GOLIATH.dark,Math.PI/2),
      ...Array.from({length:6},(_,i)=>{
        const a=i*Math.PI/3;
        return cyl('rotary-barrel',.035,.32,6,x+.056*Math.cos(a),.056*Math.sin(a),.475,GOLIATH.joint,Math.PI/2);
      }),
      cyl('silver-band',.165,.077,10,x,0,.326,GOLIATH.steelLight,Math.PI/2),
      cyl('red-rim',.17,.094,10,x,0,layout.z-.05,trim.paint,Math.PI/2),
      cyl('dark-inset',.143,.016,12,x,0,layout.z-.006,GOLIATH.glass,Math.PI/2),
      ...Array.from({length:6},(_,i)=>{
        const a=i*Math.PI/3;
        return cyl('bore',.031,.012,6,x+.046*Math.cos(a),.046*Math.sin(a),layout.z+.004,GOLIATH.steelMid,Math.PI/2);
      }),
    );
    if(level===4) armParts.push(
      box('wing',.084,.295,.24,x*1.33,.34,-.088,GOLIATH.gunmetal,-.47,0,-x*.74),
      box('wing-tip',.095,.078,.235,x*1.44,.481,-.151,trim.paint,-.47,0,-x*.74),
      cyl('drive',.195,.108,12,x,0,.396,trim.shade,Math.PI/2),
      cyl('drive-light',.202,.031,12,x,0,.413,trim.lamp,Math.PI/2),
    );
    if(level>=2) armParts.push(cyl('cooling-ring',.154,.052,10,x,0,.46,GOLIATH.steelMid,Math.PI/2));
  }
  merge(`gatling-arms-${id}-L${level}`, armParts, surface, modules);

  // 4. Level 2 upgrade: dual shoulder missile pods + side ammo drums (+2 meshes => 5 total)
  if (level >= 2) {
    for (const sx of [-1, 1]) {
      merge(`gatling-pod-${id}-${sx < 0 ? 'l' : 'r'}-L${level}`, [
        box('missile-pod', 0.193, 0.175, 0.318, sx * 0.35, 0.303, -0.061, GOLIATH.steelMid, -0.25),
        box('missile-face', 0.162, 0.124, 0.052, sx * 0.35, 0.34, 0.095, GOLIATH.dark, -0.25),
        box('pod-lamp', .108,.044,.032,sx*.35,.354,.127,GOLIATH.cyan,-.25),
        box('pod-cap', .173,.035,.12,sx*.35,.399,-.06,GOLIATH.steelLight,-.25),
        cyl('ammo-drum', 0.12, 0.16, 8, sx * 0.26, -0.03, -0.10, GOLIATH.joint, Math.PI / 2),
      ], surface, modules);
    }
  }

  // Raised dorsal plates leave the two side emitters visible.
  if (level >= 3) {
    for (const sx of [-1, 1]) {
      merge(`gatling-heavy-${id}-${sx < 0 ? 'l' : 'r'}-L${level}`, [
        box('dorsal-armor',.111,.144,.33,sx*.15,.327,-.06,trim.shade,-.24),
        box('dorsal-stripe',.091,.044,.269,sx*.15,.405,-.075,trim.paint,-.24),
        box('hip-guard', 0.08, 0.14, 0.22, sx * 0.24, 0.02, 0.0, trim.paint),
      ], surface, modules);
    }
  }
}
