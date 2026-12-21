import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { bossPhase } from '../sim/tactics';
import { Plates } from './plates';
import { buildBrood } from './brood';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { AssetContainer, InstantiatedEntries } from '@babylonjs/core/assetContainer';
import type { Scene } from '@babylonjs/core/scene';
import type { EnemySnapshot, EnemyType, SimEvent, SimSnapshot } from '../sim/types';
import '@babylonjs/loaders/glTF';

export const CREATURE_URL = '/assets/creatures/shellbug-refined.glb';
export type CreatureAssetStatus = 'loading' | 'ready' | 'error';
type Load = (scene: Scene) => Promise<AssetContainer>;
type Rig = {
  root: TransformNode; entries: InstantiatedEntries; born: number; death: number | null; heading: number;
  run: AnimationGroup; die: AnimationGroup; runFps: number; dieFps: number; active: AnimationGroup | null;
};
type RoleVisual = {
  readonly enemyType: Exclude<EnemyType, 'swarm'>;
  readonly root: TransformNode;
  readonly meshes: Mesh[];
};
type StatusCues = {
  slow?: Mesh;
  burn?: Mesh;
};

/**
 * Match-owned template; geometry/materials shared, skeletons and animation targets cloned.
 * Only `swarm` uses the real CC0 `shellbug-refined.glb` animated rig.
 * Other species share procedural shells and animated leg geometry.
 * Every pose is explicitly sampled from app presentation ticks, never wall time.
 */
export function createCreatureView(scene: Scene, load: Load = s => LoadAssetContainerAsync(CREATURE_URL, s, { pluginOptions: { gltf: { skipMaterials: true } } }),aboard=false) {
  let disposed = false;
  let status: CreatureAssetStatus = 'loading';
  let template: AssetContainer | null = null;
  let error: unknown = null;
  const rigs = new Map<number, Rig>();
  const placeholders = new Map<number, Mesh>();
  const roleVisuals = new Map<number, RoleVisual>();
  const statusCues = new Map<number, StatusCues>();
  const deaths = new Map<number, Extract<SimEvent, { type: 'EnemyDied' }>>();
  let fallback: Mesh[] | undefined;
  // Shared materials for brood models and status cues (disposed on view.dispose)
  const roleMaterials = new Map<string, StandardMaterial>();
  const getRoleMaterial = (key: string, diffuseHex: string, emissiveHex: string) => {
    let m = roleMaterials.get(key);
    if (!m) {
      m = new StandardMaterial(`creature-${key}`, scene);
      m.diffuseColor = Color3.FromHexString(diffuseHex);
      m.emissiveColor = Color3.FromHexString(emissiveHex);
      m.specularColor.set(0.08, 0.08, 0.08);
      roleMaterials.set(key, m);
    }
    return m;
  };

  const species = new Map<string, Mesh[]>();
  const createRoleVisual = (enemy: EnemySnapshot): RoleVisual => {
    const enemyType = enemy.enemyType as RoleVisual['enemyType'];
    const root = new TransformNode('enemy-role-'+enemy.id+'-'+enemyType,scene);
    const key=enemy.boss??enemyType;
    if(enemy.boss) root.scaling.setAll(enemy.boss==='eclipse'?1.9:enemy.boss==='breaker'?2.05:enemy.boss==='matriarch'?1.95:(enemy.boss==='lord'||enemy.boss==='hunter')?1.85:1.47);
    else if(aboard && enemyType==='splitter') root.scaling.setAll(1.13);
    else if(enemy.lane) root.scaling.setAll(.78);
    let source = species.get(key);
    if (!source) {
      source = buildBrood(scene,enemyType,getRoleMaterial('chitin','#ffffff','#07050e'),enemy.boss,aboard);
      species.set(key,source);
    }
    const meshes = source.map(part => {
      const mesh = part.clone(part.name+'-'+enemy.id,root,true);
      mesh.setEnabled(true);
      return mesh;
    });
    return {enemyType,root,meshes};
  };

  const removeRoleVisual = (id: number) => {
    const rv = roleVisuals.get(id);
    if (!rv) return;
    for (const m of rv.meshes) m.dispose();
    rv.root.dispose();
    roleVisuals.delete(id);
  };

  const removeStatusCues = (id: number) => {
    const cues = statusCues.get(id);
    if (!cues) return;
    cues.slow?.dispose();
    cues.burn?.dispose();
    statusCues.delete(id);
  };

  const updateStatusCues = (enemy: EnemySnapshot, x: number, z: number, tick: number) => {
    const hasSlow = Boolean(enemy.status?.slow && tick < enemy.status.slow.expiresTick);
    const hasBurn = Boolean(enemy.status?.burn && tick <= enemy.status.burn.expiresTick);
    if (!hasSlow && !hasBurn) {
      removeStatusCues(enemy.id);
      return;
    }
    let cues = statusCues.get(enemy.id);
    if (!cues) {
      cues = {};
      statusCues.set(enemy.id, cues);
    }
    if (hasSlow) {
      if (!cues.slow) {
        const slowMat = getRoleMaterial('status-slow', '#22d3ee', '#06b6d4');
        const ice=new Plates();
        for (let i=0;i<6;i++) {
          const a=i*Math.PI/3;
          ice.drum(.32*Math.cos(a),.11,.32*Math.sin(a),.156,i%2?.37:.235,'#d7ffff',0,.04,5);
        }
        cues.slow=ice.mount('status-slow-'+enemy.id,null,slowMat);
        cues.slow.isPickable = false;
      }
      cues.slow.position.set(x, enemy.enemyType==='wasp'?1.02:.06, z);
    } else if (cues.slow) {
      cues.slow.dispose();
      cues.slow = undefined;
    }
    if (hasBurn) {
      if (!cues.burn) {
        const burnMat = getRoleMaterial('status-burn', '#fb923c', '#ea580c');
        cues.burn = CreateSphere(`status-burn-${enemy.id}`, { diameter: 0.18, segments: 6 }, scene);
        cues.burn.material = burnMat;
        cues.burn.isPickable = false;
      }
      cues.burn.position.set(x, 0.72, z);
    } else if (cues.burn) {
      cues.burn.dispose();
      cues.burn = undefined;
    }
  };
  const ready = load(scene).then(container => {
    if (disposed || scene.isDisposed) { container.dispose(); return; }
    if (!['RUN', 'DEATH'].every(name => container.animationGroups.some(g => g.name === name))) {
      container.dispose(); throw new Error('Creature requires actual RUN and DEATH clips');
    }
    // The GLB separates the shell into four named groups. Use the same light response
    // as the procedural species, without depending on the PBR environment texture.
    const palette:Record<string,string> = {
      'shellbug-bone-hook':'#f3bd74', 'shellbug-dark-ventral-tissue':'#130e20',
      'shellbug-slate-brown-chitin':'#311633', 'shellbug-weathered-plate-ridges':'#902941',
    };
    for (const mesh of container.meshes) {
      const hex = palette[mesh.name];
      if (hex) mesh.material = getRoleMaterial(mesh.name,hex,'#090411');
    }
    template = container;
    status = 'ready';
    for (const group of container.animationGroups) group.stop();
  }).catch(reason => {
    error = reason;
    if (!disposed) {
      status = 'error';
      console.error('Không tải được sinh vật', reason);
    }
  });
  const remove = (id: number) => {
    const rig = rigs.get(id); if (!rig) return;
    rig.entries.dispose(); rig.root.dispose(); rigs.delete(id);
  };
  const spawn = (id: number, time: number) => {
    if (!template) return null;
    const entries = template.instantiateModelsToScene(n => `creature-${id}-${n}`, false, { doNotInstantiate: true });
    const root = new TransformNode(`enemy-${id}`, scene);
    for (const node of entries.rootNodes) { node.parent = root; node.setEnabled(true); }
    // Import conversion root is untouched (including its handedness quaternion).
    // Fixed source rest length, not a changing animated AABB.
    root.scaling.setAll(1.05 / 5.091850757598877);
    for (const mesh of root.getChildMeshes()) { mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; }
    for (const group of entries.animationGroups) group.stop();
    const run = entries.animationGroups.find(g => g.name.endsWith('RUN'))!;
    const die = entries.animationGroups.find(g => g.name.endsWith('DEATH'))!;
    const fpsOf = (g: AnimationGroup) => g.targetedAnimations[0]?.animation.framePerSecond ?? 60;
    const rig: Rig = { root, entries, born: time, death: null, heading: 0, run, die, runFps: fpsOf(run), dieFps: fpsOf(die), active: null };
    rigs.set(id, rig); return rig;
  };
  const pose = (rig: Rig, time: number) => {
    const group = rig.death === null ? rig.run : rig.die;
    if (rig.active !== group) {
      for (const other of rig.entries.animationGroups) if (other !== group && other.isStarted) other.stop();
      rig.active = group;
    }
    if (!group.isStarted) { group.start(false); group.pause(); }
    const duration = group.to - group.from;
    const elapsed = Math.max(0, time - (rig.death ?? rig.born)) / 30 * (rig.death === null ? rig.runFps : rig.dieFps);
    group.goToFrame(group.from + (rig.death === null ? elapsed % duration : Math.min(duration, elapsed)));
  };
  return { rigs, placeholders, roleVisuals, statusCues, ready, get status() { return status; }, get error() { return error; },
    render(previous: SimSnapshot, current: SimSnapshot, alpha: number, time: number, events: readonly SimEvent[]) {
      if (disposed) return;
      const previousById = new Map<number, EnemySnapshot>();
      for (const e of previous.enemies) previousById.set(e.id, e);

      // Reconcile brood models for the non-swarm enemy types
      const nonSwarmEnemies = current.enemies.filter(e => e.enemyType !== 'swarm');
      const liveNonSwarmIds = new Set(nonSwarmEnemies.map(e => e.id));
      for (const id of roleVisuals.keys()) {
        if (!liveNonSwarmIds.has(id)) removeRoleVisual(id);
      }
      for (const enemy of nonSwarmEnemies) {
        let rv = roleVisuals.get(enemy.id);
        if (!rv || rv.enemyType !== enemy.enemyType) {
          if (rv) removeRoleVisual(enemy.id);
          rv = createRoleVisual(enemy);
          roleVisuals.set(enemy.id, rv);
        }
        const old = previousById.get(enemy.id);
        const x = old ? old.position.x + (enemy.position.x - old.position.x) * alpha : enemy.position.x;
        const z = old ? old.position.z + (enemy.position.z - old.position.z) * alpha : enemy.position.z;
        rv.root.setEnabled(!enemy.buried);
        if(enemy.buried) continue;
        if((enemy.boss==='lord'||enemy.boss==='hunter')) rv.root.scaling.setAll(1.76+.095*bossPhase(enemy));
        const flying=enemy.enemyType==='wasp';
        rv.root.position.set(x, flying ? .91+.06*Math.sin(time*.23+enemy.id) : 0, z);
        rv.root.rotation.y = Math.atan2(enemy.direction.x, enemy.direction.z);
        const travelled = old ? old.pathDistance + (enemy.pathDistance-old.pathDistance)*alpha : enemy.pathDistance;
        const phase = travelled*12 + enemy.id*2.4;
        rv.meshes[0].position.y = .018*Math.cos(phase*2);
        rv.meshes[0].rotation.z = .042*Math.sin(phase);
        for (let leg=1;leg<=2;leg++) {
          if (flying) {
            rv.meshes[leg].position.y=.35;
            rv.meshes[leg].rotation.z=(leg===1?1:-1)*(.24+.57*Math.sin(time*1.31+enemy.id));
            continue;
          }
          const swing = phase+(leg-1)*Math.PI;
          rv.meshes[leg].position.z = .078*Math.cos(swing);
          rv.meshes[leg].position.y = .085*Math.max(0,Math.sin(swing));
        }
      }

      // Reconcile status cues across all live enemies
      const allLiveIds = new Set(current.enemies.map(e => e.id));
      for (const id of statusCues.keys()) {
        if (!allLiveIds.has(id)) removeStatusCues(id);
      }
      for (const enemy of current.enemies) {
        const old = previousById.get(enemy.id);
        const x = old ? old.position.x + (enemy.position.x - old.position.x) * alpha : enemy.position.x;
        const z = old ? old.position.z + (enemy.position.z - old.position.z) * alpha : enemy.position.z;
        if(enemy.buried) removeStatusCues(enemy.id); else updateStatusCues(enemy, x, z, current.tick);
      }

      // Death event positions survive removal from the simulation snapshot (swarm GLB death anim).
      for (const event of events) if (event.type === 'EnemyDied' && event.enemyType === 'swarm') deaths.set(event.enemyId, event);
      if (!template) {
        for (const [id, event] of deaths) {
          if (time - event.tick >= 24) deaths.delete(id);
        }
        const liveSwarms = current.enemies.filter(e => e.enemyType === 'swarm');
        const alive = new Set(liveSwarms.map(e => e.id));
        for (const [id, mesh] of placeholders) {
          if (!alive.has(id)) { mesh.dispose(); placeholders.delete(id); }
        }
        for (const enemy of liveSwarms) {
          let mesh = placeholders.get(enemy.id);
          if (!mesh) {
            fallback ??= buildBrood(scene,'swarm',getRoleMaterial('chitin','#ffffff','#07050e'));
            mesh = fallback[0].clone('swarm-fallback-'+enemy.id,null,true);
            mesh.setEnabled(true);
            for (const leg of fallback.slice(1)) {
              const group = leg.clone('fallback-leg-'+enemy.id,mesh,true);
              group.scaling.setAll(1);
              group.setEnabled(true);
            }
            if(enemy.lane) mesh.scaling.setAll(.8);
            placeholders.set(enemy.id, mesh);
          }
          const old: EnemySnapshot | undefined = previousById.get(enemy.id);
          mesh.position.set(
            old ? old.position.x + (enemy.position.x - old.position.x) * alpha : enemy.position.x,
            0,
            old ? old.position.z + (enemy.position.z - old.position.z) * alpha : enemy.position.z,
          );
          mesh.rotation.y = Math.atan2(enemy.direction.x, enemy.direction.z);
        }
        return;
      }
      if (placeholders.size > 0) {
        for (const mesh of placeholders.values()) mesh.dispose();
        placeholders.clear();
      }
      for (const [id, event] of deaths) {
        if (time - event.tick >= 24) { deaths.delete(id); continue; }
        const rig = rigs.get(event.enemyId) ?? spawn(event.enemyId, event.tick);
        if (rig) { rig.death = event.tick; rig.root.position.set(event.position.x, .045, event.position.z); }
      }
      const alive = new Set(current.enemies.filter(e => e.enemyType === 'swarm').map(e => e.id));
      for (const [id, rig] of rigs) if ((rig.death === null && !alive.has(id)) || (rig.death !== null && time - rig.death >= 24)) remove(id);
      for (const enemy of current.enemies) {
        if (enemy.enemyType !== 'swarm') continue;
        const rig = rigs.get(enemy.id) ?? spawn(enemy.id, time - (enemy.id % 7));
        if (!rig) continue;
        const old: EnemySnapshot | undefined = previousById.get(enemy.id);
        rig.root.position.set(old ? old.position.x + (enemy.position.x - old.position.x) * alpha : enemy.position.x, .045,
          old ? old.position.z + (enemy.position.z - old.position.z) * alpha : enemy.position.z);
        if(enemy.lane) rig.root.scaling.setAll(.82 / 5.091850757598877);
        rig.heading = Math.atan2(enemy.direction.x, enemy.direction.z);
        rig.root.rotation.y = rig.heading;
      }
      for (const rig of rigs.values()) pose(rig, time);
    },
    dispose() {
      if (disposed) return; disposed = true;
      for (const id of rigs.keys()) remove(id);
      for (const mesh of placeholders.values()) mesh.dispose();
      placeholders.clear();
      for (const id of [...roleVisuals.keys()]) removeRoleVisual(id);
      for (const id of [...statusCues.keys()]) removeStatusCues(id);
      for (const parts of species.values()) for (const part of parts) part.dispose();
      species.clear();
      for (const m of roleMaterials.values()) m.dispose();
      roleMaterials.clear();
      fallback?.forEach(m => m.dispose());
      deaths.clear();
      template?.dispose(); template = null;
    },
  };
}
