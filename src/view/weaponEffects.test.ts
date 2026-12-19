import { describe, it, expect } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { createWeaponEffects } from './weaponEffects';
import type { SimEvent, SimSnapshot, TowerSnapshot, TowerType } from '../sim/types';

function makeSnap(towers: TowerSnapshot[] = []): SimSnapshot {
  return {
    tick: 10,
    phase: 'combat',
    money: 300,
    baseDurability: 20,
    wave: { current: 1, completed: 0, total: 30, elapsedTicks: 10, pendingSpawns: 0, next: 2 },
    towers,
    enemies: [],
    projectiles: [],
  };
}

function makeTower(id: number, towerType: TowerType, overrides: Partial<TowerSnapshot> = {}): TowerSnapshot {
  return {
    id,
    towerType,
    level: 1,
    cell: { x: id, z: 1 },
    position: { x: id + 0.5, z: 1.5 },
    footprint: { width: 1, depth: 1 },
    state: 'ready',
    deployProgress: 1,
    cooldownTicks: 0,
    targetId: null,
    aimPoint: null,
    ...overrides,
  };
}

describe('CP15 7-role weaponEffects', () => {
  it('spawns and expires role-specific shot and impact effects on sim ticks and disposes cleanly', () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const baselineMaterials = new Set(scene.materials);
    const fx = createWeaponEffects(scene);

    const shotRoles: TowerType[] = ['gatling', 'tank', 'missile', 'pulse', 'railgun', 'flame'];
    const towers = shotRoles.map((role, idx) => makeTower(idx + 1, role, {level:3}));
    const snap = makeSnap(towers);

    const events: SimEvent[] = shotRoles.map((_, idx) => ({
      ...(shotRoles[idx]==='railgun'?{arcs:Array.from({length:10},(_,i)=>({x:i,z:2}))}:{}),
      id: idx + 1,
      tick: 10,
      type: 'ShotFired' as const,
      towerId: idx + 1,
      projectileId: 100 + idx,
      from: { x: idx + 1.5, z: 1.5 },
      impactPoint: { x: idx + 3.5, z: 3.5 },
    }));
    events.push({
      id: 200,
      tick: 10,
      type: 'Impact',
      projectileId: 101,
      position: { x: 4, z: 4 },
      radius: 1.5,
      hitEnemyIds: [],
    });

    fx.render(snap, snap, 10, events);
    expect(fx.shotEffects.size).toBe(6);
    const discharge = fx.shotEffects.get(5)!.mesh;
    expect(discharge.getTotalIndices()).toBeGreaterThan(0);
    expect(discharge.getVerticesData('position')!.every(Number.isFinite)).toBe(true);
    expect(discharge.getVerticesData('uv')!.length).toBe(discharge.getTotalVertices()*2);
    const pair = fx.shotEffects.get(1)!;
    expect(pair.twin).toBeDefined();
    expect(pair.mesh.position.subtract(pair.twin!.position).length()).toBeCloseTo(.66*.64);
    const start = pair.mesh.position.clone();
    fx.render(snap,snap,12,[]);
    expect(pair.mesh.position.x).toBeCloseTo((start.x+3.5)/2);
    expect(pair.mesh.position.subtract(pair.twin!.position).length()).toBeCloseTo(.33*.64);
    expect(fx.shotEffects.get(2)!.twin).toBeDefined();
    expect(fx.shotEffects.get(3)!.twin).toBeDefined();
    expect(fx.effects.size).toBe(1);
    expect(scene.meshes.every(m => !m.isPickable)).toBe(true);

    // Advance past all shot durations (max 16) and impact duration (12)
    fx.render(snap, snap, 27, []);
    expect(fx.shotEffects.size).toBe(0);
    expect(fx.effects.size).toBe(0);

    fx.dispose();
    fx.dispose();
    expect(scene.meshes).toHaveLength(0);
    expect(scene.materials.filter(m => !baselineMaterials.has(m))).toHaveLength(0);
    scene.dispose();
    engine.dispose();
  });

  it('tracks laser lock beam smoothly and removes it immediately on target loss, tower sale, or dispose', () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const fx = createWeaponEffects(scene);

    const locked = makeSnap([
      makeTower(10, 'laser', { targetId: 99, aimPoint: { x: 6, z: 4 } }),
    ]);
    fx.render(locked, locked, 10, []);
    expect(fx.laserBeams.size).toBe(1);
    const beam = fx.laserBeams.get(10)!;
    const initialThick = beam.mesh.scaling.x;

    // Holding lock thickens the beam
    fx.render(locked, locked, 40, []);
    expect(fx.laserBeams.get(10)!.mesh.scaling.x).toBeGreaterThan(initialThick);

    // Losing target removes beam immediately
    const lost = makeSnap([
      makeTower(10, 'laser', { targetId: null, aimPoint: null }),
    ]);
    fx.render(locked, lost, 41, []);
    expect(fx.laserBeams.size).toBe(0);
    expect(beam.mesh.isDisposed()).toBe(true);

    // Reacquire then sell tower -> removes beam immediately
    fx.render(lost, locked, 42, []);
    expect(fx.laserBeams.size).toBe(1);
    const empty = makeSnap([]);
    fx.render(locked, empty, 43, []);
    expect(fx.laserBeams.size).toBe(0);

    // Reacquire then dispose -> 0 meshes/materials left
    fx.render(empty, locked, 44, []);
    expect(fx.laserBeams.size).toBe(1);
    fx.dispose();
    expect(fx.laserBeams.size).toBe(0);
    expect(scene.meshes).toHaveLength(0);
    expect(scene.materials).toHaveLength(0);
    scene.dispose();
    engine.dispose();
  });
});

it('keeps electricity visible and tracks moving targets between damaging shots',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  const fx=createWeaponEffects(scene);
  const tower=makeTower(1,'railgun',{targetId:2,electricEnds:[{x:2,z:2}]});
  const snap=makeSnap([tower]);
  fx.render(snap,snap,10,[]);
  const beam=fx.currents.get(1)!.mesh;
  const before=beam.getVerticesData('position')!.slice();
  const next=makeSnap([{...tower,electricEnds:[{x:3,z:2}]}]);
  fx.render(snap,next,45,[]);
  expect(fx.currents.get(1)?.mesh).toBe(beam);
  expect(beam.getVerticesData('position')).not.toEqual(before);
  fx.render(next,makeSnap(),46,[]);
  expect(beam.isDisposed()).toBe(true);
  fx.dispose();scene.dispose();engine.dispose();
});
