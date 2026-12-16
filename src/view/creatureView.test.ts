import { describe, it, expect, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { AssetContainer } from '@babylonjs/core/assetContainer';
import { createCreatureView } from './creatureView';
import { createSimulation } from '../sim/simulation';
import { prototypeConfig } from '../data/prototype';

describe('actual creature rig ownership and sampling', () => {
  it('loads real GLB, independently clones targets, freezes exact poses and disposes deaths/shared template', async () => {
    const engine=new NullEngine(); const scene=new Scene(engine);
    const bytes=await readFile('public/assets/creatures/shellbug-refined.glb');
    const view=createCreatureView(scene,s=>LoadAssetContainerAsync(new Uint8Array(bytes),s,{pluginExtension:'.glb'}));
    await view.ready; expect(view.error).toBeNull();
    const base=createSimulation(prototypeConfig,1).snapshot();
    const enemies=[1,2].map(id=>({id,enemyType:'swarm' as const,position:{x:id,z:4},direction:{x:1,z:0},pathDistance:1,hp:10,maxHp:10}));
    const snapshot={...base,enemies};
    view.render(snapshot,snapshot,0,5,[]);
    const a=view.rigs.get(1)!, b=view.rigs.get(2)!;
    expect(a.entries.skeletons[0]).not.toBe(b.entries.skeletons[0]);
    expect(a.entries.animationGroups[0].targetedAnimations[0].target).not.toBe(b.entries.animationGroups[0].targetedAnimations[0].target);
    const run=a.entries.animationGroups.find(g=>g.name.endsWith('RUN'))!;
    const frame=run.animatables[0].masterFrame;
    view.render(snapshot,snapshot,0,5,[]); expect(run.animatables[0].masterFrame).toBe(frame);
    view.render(snapshot,snapshot,0,8,[]); expect(run.animatables[0].masterFrame).not.toBe(frame);
    view.render(snapshot,{...snapshot,enemies:[enemies[1]]},0,9,[{type:'EnemyDied',id:1,tick:9,enemyId:1,enemyType:'swarm',position:{x:1,z:4},bounty:1}]);
    expect(a.death).toBe(9); expect(a.entries.animationGroups.find(g=>g.name.endsWith('DEATH'))!.isStarted).toBe(true);
    view.render(snapshot,{...snapshot,enemies:[enemies[1]]},0,34,[]); expect(view.rigs.has(1)).toBe(false); expect(view.rigs.has(2)).toBe(true);
    view.dispose(); view.dispose(); expect(view.rigs.size).toBe(0); expect(scene.skeletons).toHaveLength(0); engine.dispose();
  });
  it('keeps the merged asset to 4 material-grouped skinned meshes per rig with all 32 bones and 7 clips, and disposes every clone', async () => {
    const engine = new NullEngine(); const scene = new Scene(engine);
    const bytes = await readFile('public/assets/creatures/shellbug-refined.glb');
    const view = createCreatureView(scene, s => LoadAssetContainerAsync(new Uint8Array(bytes), s, { pluginExtension: '.glb' }));
    await view.ready; expect(view.status).toBe('ready');
    const base = createSimulation(prototypeConfig, 1).snapshot();
    const enemies = [1, 2, 3].map(id => ({ id, enemyType: 'swarm' as const, position: { x: id, z: 4 }, direction: { x: 1, z: 0 }, pathDistance: 1, hp: 10, maxHp: 10 }));
    const snapshot = { ...base, enemies };
    view.render(snapshot, snapshot, 0, 5, []);
    expect(view.rigs.size).toBe(3);
    for (const rig of view.rigs.values()) {
      const skinned = rig.root.getChildMeshes().filter(m => m.skeleton && m.getTotalVertices() > 0);
      expect(skinned).toHaveLength(4);
      expect(new Set(skinned.map(m => m.material)).size).toBe(4);
      expect(skinned.every(m => !m.isPickable)).toBe(true);
      expect(rig.entries.skeletons).toHaveLength(1);
      expect(rig.entries.skeletons[0].bones).toHaveLength(32);
      expect(rig.entries.animationGroups.map(g => g.name.replace(/^creature-\d+-/, '')).sort()).toEqual(['ATTACK', 'ATTACK_2', 'DEATH', 'IDLE', 'RUN', 'TAKE_DAMAGE', 'WALK']);
    }
    expect(scene.meshes.filter(m => m.skeleton && m.getTotalVertices() > 0)).toHaveLength(12);
    expect(scene.skeletons).toHaveLength(3);
    view.dispose();
    expect(scene.skeletons).toHaveLength(0); expect(scene.animationGroups).toHaveLength(0);
    expect(scene.meshes.filter(m => m.name.startsWith('creature-'))).toHaveLength(0);
    engine.dispose();
  });
  it('disposes a late loader result without attaching to a retired match', async () => {
    const engine=new NullEngine(); const scene=new Scene(engine); const container=new AssetContainer(scene);
    const dispose=vi.spyOn(container,'dispose'); let resolve!: (c:AssetContainer)=>void;
    const view=createCreatureView(scene,()=>new Promise(r=>{resolve=r;})); view.dispose(); resolve(container); await view.ready;
    expect(dispose).toHaveBeenCalledOnce(); expect(view.rigs.size).toBe(0); engine.dispose();
  });
  it('renders temporary distinct placeholders on pending/rejected load, replaces them without double visuals on ready, and cleans up on dispose', async () => {
    const engine = new NullEngine(); const scene = new Scene(engine);
    const bytes = await readFile('public/assets/creatures/shellbug-refined.glb');
    const base = createSimulation(prototypeConfig, 1).snapshot();
    const enemies = [1, 2].map(id => ({ id, enemyType: 'swarm' as const, position: { x: id, z: 4 }, direction: { x: 1, z: 0 }, pathDistance: 1, hp: 10, maxHp: 10 }));
    const snapshot = { ...base, enemies };

    // 1. Pending -> Ready transition (with pending death event)
    let resolveLoad!: (c: AssetContainer) => void;
    const pendingView = createCreatureView(scene, () => new Promise(r => { resolveLoad = r; }));
    expect(pendingView.status).toBe('loading');
    pendingView.render(snapshot, snapshot, 0, 5, []);
    expect(pendingView.placeholders.size).toBe(2);
    expect(pendingView.rigs.size).toBe(0);
    expect(pendingView.placeholders.get(1)!.position.x).toBe(1);
    expect(pendingView.placeholders.get(1)!.isPickable).toBe(false);

    // Enemy 1 dies while template is still pending -> placeholder removed, death survives for rig
    const oneAlive = { ...snapshot, enemies: [enemies[1]] };
    pendingView.render(snapshot, oneAlive, 0, 6, [{ type: 'EnemyDied', id: 1, tick: 6, enemyId: 1, enemyType: 'swarm', position: { x: 1, z: 4 }, bounty: 1 }]);
    expect(pendingView.placeholders.size).toBe(1);
    expect(pendingView.placeholders.has(1)).toBe(false);
    expect(pendingView.placeholders.has(2)).toBe(true);

    // Resolve loader with real GLB -> placeholders removed, real rigs spawned, no double visuals
    const container = await LoadAssetContainerAsync(new Uint8Array(bytes), scene, { pluginExtension: '.glb' });
    resolveLoad(container);
    await pendingView.ready;
    expect(pendingView.status).toBe('ready');
    pendingView.render(oneAlive, oneAlive, 0, 10, []);
    expect(pendingView.placeholders.size).toBe(0);
    expect(pendingView.rigs.size).toBe(2);
    expect(pendingView.rigs.get(1)!.death).toBe(6);
    expect(pendingView.rigs.get(2)!.death).toBeNull();
    expect(scene.meshes.filter(m => m.name.startsWith('swarm-fallback-'))).toHaveLength(0);
    pendingView.dispose();
    expect(scene.skeletons).toHaveLength(0);

    // 2. Rejected load -> error status, placeholders remain visible for live swarm, disposed cleanly
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failedView = createCreatureView(scene, () => Promise.reject(new Error('network abort')));
    await failedView.ready;
    expect(failedView.status).toBe('error');
    expect(failedView.error).toBeInstanceOf(Error);
    failedView.render(snapshot, snapshot, 0, 1, []);
    expect(failedView.placeholders.size).toBe(2);
    expect(failedView.rigs.size).toBe(0);
    failedView.render(snapshot, oneAlive, 0, 2, []);
    expect(failedView.placeholders.size).toBe(1);
    failedView.dispose();
    expect(failedView.placeholders.size).toBe(0);
    expect(scene.meshes.filter(m => m.name.startsWith('swarm-fallback-'))).toHaveLength(0);
    errSpy.mockRestore();
    engine.dispose();
  });

  it('renders distinct animated brood models for all 6 non-swarm enemy types, keeps swarm GLB, shows/clears status cues, and disposes with zero leaks', async () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const baselineMaterials = new Set(scene.materials);
    const bytes = await readFile('public/assets/creatures/shellbug-refined.glb');
    const view = createCreatureView(scene, s => LoadAssetContainerAsync(new Uint8Array(bytes), s, { pluginExtension: '.glb' }));
    await view.ready;

    const base = createSimulation(prototypeConfig, 1).snapshot();
    const allSeven = [
      { id: 1, enemyType: 'swarm' as const, position: { x: 1, z: 2 }, direction: { x: 1, z: 0 }, pathDistance: 1, hp: 18, maxHp: 18 },
      { id: 2, enemyType: 'runner' as const, position: { x: 2, z: 2 }, direction: { x: 1, z: 0 }, pathDistance: 2, hp: 30, maxHp: 30, status: { slow: { factor: 0.45, expiresTick: 20 } } },
      { id: 3, enemyType: 'beast' as const, position: { x: 3, z: 2 }, direction: { x: 1, z: 0 }, pathDistance: 3, hp: 220, maxHp: 220, status: { burn: { damage: 5, intervalTicks: 15, nextTick: 15, expiresTick: 30 } } },
      { id: 4, enemyType: 'armored' as const, position: { x: 4, z: 2 }, direction: { x: 1, z: 0 }, pathDistance: 4, hp: 300, maxHp: 300 },
      { id: 5, enemyType: 'regenerator' as const, position: { x: 5, z: 2 }, direction: { x: 1, z: 0 }, pathDistance: 5, hp: 180, maxHp: 180 },
      { id: 6, enemyType: 'electricResistant' as const, position: { x: 6, z: 2 }, direction: { x: 1, z: 0 }, pathDistance: 6, hp: 120, maxHp: 120 },
      { id: 7, enemyType: 'splitter' as const, position: { x: 7, z: 2 }, direction: { x: 1, z: 0 }, pathDistance: 7, hp: 100, maxHp: 100 },
    ];

    const snap1 = { ...base, tick: 5, enemies: allSeven };
    view.render(snap1, snap1, 0, 5, []);

    expect(view.rigs.size).toBe(1);
    expect(view.roleVisuals.size).toBe(6);
    for (const role of view.roleVisuals.values()) {
      expect(role.meshes).toHaveLength(3);
      expect(role.meshes.every(m => m.isEnabled() && !m.isPickable)).toBe(true);
      expect(role.meshes[1].position.z).toBeCloseTo(-role.meshes[2].position.z);
    }
    expect(view.statusCues.get(2)?.slow).toBeDefined();
    expect(view.statusCues.get(3)?.burn).toBeDefined();

    // Advance tick past slow expiry (20) -> slow cue clears while burn remains
    const snap2 = { ...base, tick: 21, enemies: allSeven };
    view.render(snap1, snap2, 0, 21, []);
    expect(view.statusCues.has(2)).toBe(false);
    expect(view.statusCues.get(3)?.burn).toBeDefined();

    // Dispose cleans up every rig, temporary role mesh, status cue, and owned material
    view.dispose();
    expect(view.rigs.size).toBe(0);
    expect(view.roleVisuals.size).toBe(0);
    expect(view.statusCues.size).toBe(0);
    expect(scene.meshes).toHaveLength(0);
    expect(scene.skeletons).toHaveLength(0);
    expect(scene.materials.filter(m => !baselineMaterials.has(m))).toHaveLength(0);
    scene.dispose();
    engine.dispose();
  });
});
