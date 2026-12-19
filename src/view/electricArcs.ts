import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import type { VecXZ } from '../sim/types';

const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 coord;
void main() {
  coord = uv;
  gl_Position = worldViewProjection * vec4(position, 1.);
}`;

const fragmentSource = `
precision highp float;
varying vec2 coord;
uniform float clockTime;
uniform float strength;
void main() {
  float x = abs(coord.x);
  float t = coord.y;
  float a;
  float core;
  if (t > 2.) {
    // A soft contact flash with two narrow diffraction streaks.
    vec2 p = abs(vec2(x, t - 4.));
    float d = length(p);
    core = exp(-34.*d*d);
    a = core + .72*exp(-4.*d) + .75*exp(-20.*min(p.x,p.y)-2.6*d);
  } else {
    float pulse = exp(-95.*pow(abs(t - fract(clockTime)), 2.));
    core = 1. - smoothstep(.085, .21 + .07*pulse, x);
    a = core + .8*exp(-3.8*x) + .18*exp(-2.*x);
    a *= (.78 + .22*pulse) * (1. - smoothstep(.7, 1., x));
  }
  vec3 blue = mix(vec3(.10,.28,1.), vec3(.08,.84,1.), exp(-3.*x));
  gl_FragColor = vec4(mix(blue, vec3(.92,1.,1.), core), min(1.,a*strength));
}`;

// One dynamic mesh for the whole discharge. Each strip has a white core and
// transparent blue edges, so it stays continuous at different zoom levels.
export function electricArcs(scene: Scene, start: Vector3, ends: readonly VecXZ[], ground: number, preview = false) {
  const mesh = new Mesh('electric-arcs', scene);
  const material = new ShaderMaterial('electric-corona', scene, {vertexSource, fragmentSource}, {
    attributes: ['position','uv'], uniforms: ['worldViewProjection','clockTime','strength'], needAlphaBlending: true,
  });
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  mesh.material = material;
  mesh.isPickable = false;
  if (!preview) mesh.renderingGroupId = 1;
  mesh.onDisposeObservable.addOnce(() => material.dispose());

  const steps = 12, forkSteps = 4;
  const indices: number[] = [], uv: number[] = [];
  function strip(n: number, flash = false) {
    const first = uv.length / 2;
    for (let j = 0; j <= n; j++) {
      const t = flash ? 3 + 2*j : j/n;
      uv.push(-1,t,1,t);
      const k = first + j*2;
      if (j) indices.push(k-2,k-1,k, k,k-1,k+1);
    }
  }
  strip(1,true);
  for (const _ of ends) {
    strip(steps);
    strip(forkSteps);
    strip(1,true);
  }
  const positions = new Float32Array(uv.length / 2 * 3);
  const width = preview ? .056 : .16;
  const right = new Vector3(), up = new Vector3(), side = new Vector3();
  const bend = new Vector3(), point = new Vector3();
  let cursor = 0;
  function pair(p: Vector3, axis: Vector3, radius: number) {
    for (let sign = -1; sign <= 1; sign += 2) {
      positions[cursor++] = p.x + sign*radius*axis.x;
      positions[cursor++] = p.y + sign*radius*axis.y;
      positions[cursor++] = p.z + sign*radius*axis.z;
    }
  }
  function flash(x: number, y: number, z: number, size: number) {
    for (let sign = -1; sign <= 1; sign += 2) {
      point.set(x + sign*size*up.x, y + sign*size*up.y, z + sign*size*up.z);
      pair(point,right,size);
    }
  }
  function shape(frame: number, points: readonly VecXZ[]) {
    cursor = 0;
    const m = scene.activeCamera?.getViewMatrix().m;
    if (m) {
      right.set(m[0],m[4],m[8]);
      up.set(m[1],m[5],m[9]);
    } else {
      right.set(1,0,0);
      up.set(0,1,0);
    }
    flash(start.x,start.y,start.z,width*2.3);
    points.forEach((end,i) => {
      const dx = end.x-start.x, dy = ground-start.y, dz = end.z-start.z;
      const u = dx*right.x + dy*right.y + dz*right.z;
      const v = dx*up.x + dy*up.y + dz*up.z;
      const length = Math.hypot(u,v);
      side.set(u*up.x-v*right.x,u*up.y-v*right.y,u*up.z-v*right.z).normalize();
      if (length < .001) side.copyFrom(right);
      const seed = i*71.3 + frame*13.7 + start.x*3.1;
      const amplitude = Math.min(width*1.35,length*.14);
      const fork = 4 + (i+frame)%5;
      const sign = Math.sin(seed+2) < 0 ? -1 : 1;
      for (let j = 0; j <= steps; j++) {
        const t = j/steps;
        const envelope = 4*t*(1-t);
        const noise = .64*Math.sin(seed+j*2.43) + .5*Math.cos(seed*3+j*5.17);
        const offset = amplitude*envelope*noise;
        point.set(start.x+dx*t+side.x*offset, start.y+dy*t+side.y*offset + (preview ? .055 : .22)*envelope,
          start.z+dz*t+side.z*offset);
        if (j === fork) bend.copyFrom(point);
        pair(point,side,width*(.86+.14*Math.cos(seed+j)));
      }
      for (let j = 0; j <= forkSteps; j++) {
        const t = j/forkSteps;
        const offset = sign*amplitude*t*(1.65+.38*Math.cos(seed+4*j));
        point.set(bend.x+dx*t*.21+side.x*offset,bend.y+dy*t*.21+side.y*offset,bend.z+dz*t*.21+side.z*offset);
        pair(point,side,width*.56*(1-t));
      }
      flash(end.x,ground,end.z,width*(1.6+.25*Math.sin(seed)));
    });
  }
  shape(0,ends);
  mesh.setVerticesData('position',positions,true);
  mesh.setVerticesData('uv',uv);
  mesh.setIndices(indices);
  material.setFloat('strength',1).setFloat('clockTime',0);
  let last = -1;
  return {mesh, count:ends.length, update(time: number, points = ends, strength = 1) {
    material.setFloat('clockTime',time/9).setFloat('strength',strength);
    const frame = Math.floor(time/2);
    if (last === time) return;
    shape(frame,points);
    mesh.updateVerticesData('position',positions,true);
    last = time;
  }};
}
