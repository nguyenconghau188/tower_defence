import { createFlameJet } from './flameJet';
import { towerScale, towerLayout } from './towerLayout';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder';
import { FROST_HALF_ANGLE } from '../sim/weapons/pulse';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import type { SimEvent, SimSnapshot, TowerSnapshot, VecXZ } from '../sim/types';

export interface TimedEffect {
  readonly mesh: Mesh;
  readonly tick: number;
  readonly duration: number;
  readonly radius: number;
}

interface ShotVisual {
  readonly twin?: Mesh;
  readonly snow?: Mesh;
  readonly radius?: number;
  readonly jet?: ReturnType<typeof createFlameJet>;
  readonly rounds?: {head: Mesh; flash: Mesh; start: Vector3; end: Vector3}[];
  readonly mesh: Mesh;
  readonly kind: 'tracer' | 'muzzle' | 'pulse' | 'rail' | 'flame';
  readonly tick: number;
  readonly duration: number;
}

interface LaserBeam {
  readonly mesh: Mesh;
  targetId: number;
  lockStart: number;
}

function orientAlongSegment(mesh: Mesh, from: VecXZ, fromY: number, to: VecXZ, toY: number): number {
  const dx = to.x - from.x;
  const dy = toY - fromY;
  const dz = to.z - from.z;
  const length = Math.max(0.05, Math.hypot(dx, dy, dz));
  mesh.position.set((from.x + to.x) * 0.5, (fromY + toY) * 0.5, (from.z + to.z) * 0.5);
  const dir = new Vector3(dx / length, dy / length, dz / length);
  const up = Vector3.Up();
  const dot = Vector3.Dot(up, dir);
  if (dot < -0.9999) {
    mesh.rotation.set(Math.PI, 0, 0);
  } else if (dot > 0.9999) {
    mesh.rotation.set(0, 0, 0);
  } else {
    const axis = Vector3.Cross(up, dir).normalize();
    const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
    mesh.rotationQuaternion = null;
    const q = mesh.rotationQuaternion ?? undefined;
    void q;
    // Use lookAt + PI/2 pitch so standard rotation works cleanly without quaternion allocation
    mesh.lookAt(new Vector3(to.x, toY, to.z));
    mesh.rotate(Vector3.Right(), Math.PI / 2);
    void axis;
    void angle;
  }
  return length;
}

/**
 * Sim-clock-driven weapon visual effects for all 7 tower roles.
 * Never uses wall-clock time; disposes all meshes and owned materials cleanly.
 */
export function createWeaponEffects(scene: Scene, tips?: (id: number) => Vector3[] | undefined, towerRange?: (tower: TowerSnapshot) => number | undefined) {
  let disposed = false;

  const makeMat = (name: string, diffuseHex: string, emissiveHex: string, alpha = 0.9) => {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = Color3.FromHexString(diffuseHex);
    m.emissiveColor = Color3.FromHexString(emissiveHex);
    m.specularColor.set(0.05, 0.05, 0.05);
    m.alpha = alpha;
    m.freeze();
    return m;
  };

  const blastMaterial = makeMat('fx-blast', '#ff983f', '#ff6020', 0.85);
  const missileImpactMaterial = makeMat('fx-missile-impact', '#fb7185', '#e11d48', 0.9);
  const gatlingMaterial = makeMat('fx-gatling', '#f9ffff', '#c9faff', 0.95);
  const muzzleMaterial = makeMat('fx-muzzle', '#fdba74', '#f97316', 0.9);
  const pulseMaterial = makeMat('fx-pulse', '#22d3ee', '#06b6d4', 0.85);
  const snowMaterial = makeMat('snowflakes','#daffff','#a9efff',.98);
  const railMaterial = makeMat('fx-rail', '#cffafe', '#38bdf8', 0.95);
  const laserMaterial = makeMat('fx-laser', '#f472b6', '#ec4899', 0.92);

  const ownedMaterials = [
    blastMaterial,
    missileImpactMaterial,
    gatlingMaterial,
    muzzleMaterial,
    pulseMaterial, snowMaterial,
    railMaterial,
    laserMaterial,
  ];

  const effects = new Map<number, TimedEffect>();
  const shotEffects = new Map<number, ShotVisual>();
  const jets = new Map<number,number>();
  const laserBeams = new Map<number, LaserBeam>();
  const towers = new Map<number, TowerSnapshot>();
  // Reuse identical effect geometry instead of allocating/uploading a new vertex/index
  // buffer for every shot (continuous lasers also emit impacts each simulation tick).
  // Clones keep independent transforms, visibility, lifetime and the exact same mesh shape.
  const templates = new Map<string, Mesh>();
  const effectMesh = (key: string, name: string, create: () => Mesh): Mesh => {
    let template = templates.get(key);
    if (!template) { template = create(); template.name = `template-${key}`; template.isVisible = false; template.isPickable = false;
      template.material = ({ gatling: gatlingMaterial, flash: muzzleMaterial, tail: blastMaterial, tank: muzzleMaterial, missile: muzzleMaterial,
        pulse: pulseMaterial, snow:snowMaterial, rail: railMaterial, impact: blastMaterial, 'missile-impact': missileImpactMaterial } as Record<string, StandardMaterial>)[key];
      templates.set(key, template); }
    const mesh = template.clone(name, null, true)!; mesh.isVisible = true; return mesh;
  };

  const createShotVisual = (
    event: Extract<SimEvent, { type: 'ShotFired' }>,
    tower: TowerSnapshot,
  ): ShotVisual | null => {
    const towerType=tower.towerType;
    switch (towerType) {
      case 'gatling':
      case 'missile':
      case 'tank': {
        const tracer = towerType === 'gatling';
        const angle = Math.atan2(event.impactPoint.x-event.from.x,event.impactPoint.z-event.from.z);
        const layout = towerLayout(towerType,tower.level);
        const scale = towerScale(towerType);
        const points = tips?.(event.towerId) ?? layout.xs.map(x => {
          const z = towerType==='tank' ? .48 + layout.z : layout.z-.06;
          return new Vector3(event.from.x + scale*(x*Math.cos(angle) + z*Math.sin(angle)),
            scale*(towerType==='tank' ? .8 : .65+layout.y),
            event.from.z + scale*(z*Math.cos(angle) - x*Math.sin(angle)));
        });
        if (tracer) {
          const end = new Vector3(event.impactPoint.x,event.airborne?1.2:.32,event.impactPoint.z);
          const rounds = points.map((start,index) => {
            const name = 'fx-round-'+event.id+'-'+index;
            const head = effectMesh('gatling',name,() =>
              CreateSphere('template',{diameterX:.108,diameterY:.155,diameterZ:.108,segments:5},scene));
            orientAlongSegment(head,start,start.y,end,end.y);
            const tail = effectMesh('tail',name+'-tail',() =>
              CreateCylinder('template',{diameterTop:.092,diameterBottom:.008,height:.30,tessellation:6},scene));
            tail.parent = head;
            tail.position.y = -.175;
            const flash = effectMesh('flash',name+'-flash',() =>
              CreateSphere('template',{diameter:.195,segments:5},scene));
            flash.position.copyFrom(start);
            return {head,flash,start,end};
          });
          return {mesh:rounds[0].head,twin:rounds[1]?.head,rounds,kind:'tracer',tick:event.tick,duration:4};
        }
        const [mesh,twin] = points.map((point,index) => {
          const part = effectMesh(towerType, 'fx-'+towerType+'-'+event.id+'-'+index, () =>
            CreateSphere('template', { diameter:towerType==='tank' ? .17 : .21, segments:6 },scene));
          part.position.copyFrom(point);
          return part;
        });
        return {mesh,twin,kind:'muzzle',tick:event.tick,duration:towerType==='tank' ? 5 : 6};
      }
      case 'pulse': {
        const mesh = effectMesh('pulse', `fx-pulse-${event.id}`, () => CreateTube('template', {
          path: Array.from({length:25}, (_,i) => {
            const a = (i/12-1)*FROST_HALF_ANGLE;
            return new Vector3(Math.sin(a), 0, Math.cos(a));
          }), radius:.014, tessellation:6
        }, scene));
        mesh.material = pulseMaterial;
        mesh.isPickable = false;
        mesh.position.set(event.from.x, 0.18, event.from.z);
        const snow = effectMesh('snow','snow-'+event.id,()=>{
          const flakes:Mesh[]=[];
          for(let i=0;i<38;i++){
            const angle=((i*.618034)%1*2-1)*FROST_HALF_ANGLE, r=Math.sqrt((i+.5)/38);
            for(let k=0;k<3;k++){
              const arm=CreateBox('flake',{width:.075,height:.012,depth:.012},scene);
              arm.position.set(Math.sin(angle)*r,(i%7)*.07,Math.cos(angle)*r);
              arm.rotation.y=angle+k*Math.PI/3;
              flakes.push(arm);
            }
          }
          return Mesh.MergeMeshes(flakes,true)!;
        });
        snow.position.copyFrom(mesh.position);
        snow.rotation.y = mesh.rotation.y = Math.atan2(event.impactPoint.x-event.from.x, event.impactPoint.z-event.from.z);
        return {mesh,snow,radius:towerRange?.(tower)??3,kind:'pulse',tick:event.tick,duration:16};
      }
      case 'railgun': {
        const mesh = effectMesh('rail', `fx-rail-${event.id}`, () => CreateCylinder('template', { diameter: 0.14, height: 1, tessellation: 8 }, scene));
        mesh.material = railMaterial;
        mesh.isPickable = false;
        const start = tips?.(tower.id)?.[0];
        const len = orientAlongSegment(mesh, start ?? event.from, start?.y ?? .78, event.impactPoint, .35);
        mesh.scaling.set(1, len, 1);
        return { mesh, kind: 'rail', tick: event.tick, duration: 8 };
      }
      case 'flame': {
        const oldId = jets.get(tower.id);
        const jet = (oldId === undefined ? undefined : shotEffects.get(oldId)?.jet)
          ?? createFlameJet(scene,tower.id);
        if (oldId !== undefined) shotEffects.delete(oldId);
        jets.set(tower.id,event.id);
        return {mesh:jet.mesh,jet,kind:'flame',tick:event.tick,duration:9};
      }
      case 'laser':
        // Continuous laser beam is driven by live tower target/aimPoint below.
        return null;
    }
  };

  function disposeShot(fx: ShotVisual) {
    if (fx.jet) jets.delete(fx.jet.towerId);
    fx.snow?.dispose();
    fx.mesh.dispose();
    fx.twin?.dispose();
    fx.rounds?.forEach(round => round.flash.dispose());
  }

  return {
    effects,
    shotEffects,
    laserBeams,
    render(previous: SimSnapshot, current: SimSnapshot, time: number, events: readonly SimEvent[]) {
      if (disposed) return;

      towers.clear();
      for (const t of previous.towers) towers.set(t.id, t);
      for (const t of current.towers) towers.set(t.id, t);

      // Area casts already have their own directional effects.
      const areaCasts = new Set<number>();
      for (const event of events) {
        if (event.type === 'ShotFired' && (towers.get(event.towerId)?.towerType === 'flame' || towers.get(event.towerId)?.towerType === 'pulse')) {
          areaCasts.add(event.projectileId);
        }
      }
      for (const event of events) {
        if (event.type === 'Impact' && areaCasts.has(event.projectileId)) continue;
        if (event.type === 'ShotFired' && time - event.tick < 10) {
          const tower = towers.get(event.towerId);
          if (tower && !shotEffects.has(event.id)) {
            const visual = createShotVisual(event, tower);
            if (visual) shotEffects.set(event.id, visual);
          }
        }
        if ((event.type === 'Impact' || event.type === 'EnemyDied') && time - event.tick < 12) {
          if (!effects.has(event.id)) {
            const isSmallPierce = event.type === 'Impact' && event.radius > 0 && event.radius <= 0.7;
            const mesh = effectMesh(isSmallPierce ? 'missile-impact' : 'impact', `effect-${event.id}`, () => {
              const m = CreateSphere('template', { diameter: 1, segments: 8 }, scene); return m;
            });
            mesh.material = isSmallPierce ? missileImpactMaterial : blastMaterial;
            mesh.isPickable = false;
            mesh.position.set(event.position.x, (event.type==='EnemyDied'?event.enemyType==='wasp':event.airborne)?1.2:.25, event.position.z);
            effects.set(event.id, {
              mesh,
              tick: event.tick,
              duration: 12,
              radius: event.type === 'Impact' ? Math.max(0.2, event.radius) : 0.35,
            });
          }
        }
      }

      // Continuous laser beams for active laser towers
      const activeLaserIds = new Set<number>();
      for (const tower of current.towers) {
        if (tower.towerType !== 'laser') continue;
        if (tower.state === 'ready' && tower.targetId !== null && tower.aimPoint !== null) {
          activeLaserIds.add(tower.id);
          let beam = laserBeams.get(tower.id);
          if (!beam) {
            const mesh = CreateCylinder(`fx-laser-${tower.id}`, { diameter: 0.07, height: 1, tessellation: 8 }, scene);
            mesh.material = laserMaterial;
            mesh.isPickable = false;
            beam = { mesh, targetId: tower.targetId, lockStart: time };
            laserBeams.set(tower.id, beam);
          } else if (beam.targetId !== tower.targetId) {
            beam.targetId = tower.targetId;
            beam.lockStart = time;
          }
          const airborne = current.enemies.some(e=>e.id===tower.targetId && e.enemyType==='wasp');
          const start = tips?.(tower.id)?.[0];
          const len = orientAlongSegment(beam.mesh,start??tower.position,start?.y??.78,tower.aimPoint,airborne?1.2:.35);
          const ramp = Math.min(1, Math.max(0, time - beam.lockStart) / 60);
          const thickness = 0.75 + ramp * 1.45;
          beam.mesh.scaling.set(thickness, len, thickness);
          beam.mesh.visibility = 0.65 + ramp * 0.35;
        }
      }
      for (const [towerId, beam] of laserBeams) {
        if (!activeLaserIds.has(towerId)) {
          beam.mesh.dispose();
          laserBeams.delete(towerId);
        }
      }

      // Advance & expire impact/death bursts
      for (const [id, effect] of effects) {
        const p = Math.max(0, (time - effect.tick) / effect.duration);
        if (p >= 1) {
          effect.mesh.dispose();
          effects.delete(id);
        } else {
          effect.mesh.scaling.setAll(Math.max(0.02, effect.radius * 2 * (0.25 + p * 0.75)));
          effect.mesh.visibility = 1 - p;
        }
      }

      // Advance & expire shot effects
      for (const [id, fx] of shotEffects) {
        const p = Math.max(0, (time - fx.tick) / fx.duration);
        if (p >= 1) {
          disposeShot(fx);
          shotEffects.delete(id);
        } else {
          if (fx.jet) {
            const tower = towers.get(fx.jet.towerId);
            if (!tower) {
              disposeShot(fx);
              shotEffects.delete(id);
              continue;
            }
            const yaw = tower.aimPoint ? Math.atan2(tower.aimPoint.x-tower.position.x,
              tower.aimPoint.z-tower.position.z) : 0;
            const nozzle = towerLayout('flame',tower.level), scale = towerScale('flame');
            const tip = tips?.(tower.id)?.[0] ?? new Vector3(
              tower.position.x+Math.sin(yaw)*nozzle.z*scale,(.65+nozzle.y)*scale,
              tower.position.z+Math.cos(yaw)*nozzle.z*scale);
            fx.jet.update(tower,tip,towerRange?.(tower) ?? 2.5,time,fx.duration*(1-p));
            continue;
          }
          if (fx.rounds) {
            for (const {head,flash,start,end} of fx.rounds) {
              Vector3.LerpToRef(start,end,p,head.position);
              head.scaling.y = Math.min(1,.26+p*4);
              flash.visibility = Math.max(0,1-p*2.7);
              flash.scaling.setAll(1+p);
            }
            continue;
          }
          if (fx.snow && fx.radius) {
            const radius = fx.radius*(1-.91*(1-p)**3);
            fx.mesh.scaling.set(radius,1,radius);
            fx.snow.scaling.set(radius,1,radius);
            fx.snow.position.y=.79-.69*p;

            fx.snow.visibility=Math.min(1,4*(1-p));
          } else if (fx.kind === 'muzzle') {
            fx.mesh.scaling.setAll(1 - p * 0.5);
          }
          fx.mesh.visibility = 1 - p;
          if (fx.twin) {
            fx.twin.visibility = 1 - p;
            if (fx.kind === 'muzzle') fx.twin.scaling.copyFrom(fx.mesh.scaling);
          }
        }
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const e of effects.values()) e.mesh.dispose();
      effects.clear();
      for (const fx of shotEffects.values()) { disposeShot(fx); }
      shotEffects.clear();
      for (const beam of laserBeams.values()) beam.mesh.dispose();
      laserBeams.clear();
      towers.clear();
      for (const mesh of templates.values()) mesh.dispose();
      templates.clear();
      for (const m of ownedMaterials) m.dispose();
    },
  };
}
