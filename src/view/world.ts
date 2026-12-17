import {railTrack,type RailSetting} from '../sim/rail';
import {rocketExhaust} from './exhaust';
import {Space} from '@babylonjs/core/Maths/math.axis';
import {towerFinish} from './towerFinish';
import {lunarEscort} from './lunar';
import {createShip} from './ship';
import {effectiveRange} from '../sim/canyon';
import { isCampaign } from '../sim/config';
import { groundLight } from './groundLight';
import { specialize } from '../sim/tactics';
import { coverWithDust } from './mars';
import {createRocket} from './rocket';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { createOutpost } from './outpost';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import type { GameConfig } from '../sim/config';
import { cellToWorld } from '../sim/grid';
import type { BuildPreview, SimEvent, SimSnapshot } from '../sim/types';
import { createTowerView } from './towerView';
import { createCreatureView } from './creatureView';
import { createWeaponEffects } from './weaponEffects';

export function createWorld(scene: Scene, config: GameConfig) {
  const material = (name: string, hex: string) => {
    const m = new StandardMaterial(name, scene); m.diffuseColor = Color3.FromHexString(hex); m.specularColor.set(0.08, 0.08, 0.08); return m;
  };
  const terrain = material('terrain', '#a85235'), path = material('path', '#394c61');
  if(config.stage===4) terrain.diffuseColor.set(.095,.157,.23);
  const armor = material('armor', '#628f79'), dark = material('metal', '#202d35');
  const satin=towerFinish(scene);
  const tankSurface = material('tank-surface', '#ffffff');
  tankSurface.emissiveColor = Color3.FromHexString('#1a1d24');
  tankSurface.specularColor.set(0.16, 0.16, 0.2);
  const shellMaterial = material('shell', '#ffe6a1');
  shellMaterial.emissiveColor.set(.85,.35,.09);
  const missileMaterial = material('missile-proj', '#ffffff');
  missileMaterial.emissiveColor.set(.14,.08,.04);
  let rocket: Mesh | undefined;
  function launchRocket(id: number) {
    if (!rocket) {
      rocket = createRocket('rocket-template',missileMaterial);
      rocket.isVisible = false;
    }
    const mesh = rocket.clone('rocket-'+id,null,true);
    mesh.isVisible = true;
    return mesh;
  }
  const selectedMaterial = material('selection', '#22ff98');
  selectedMaterial.emissiveColor.set(.07,.94,.43);
  let selection: Mesh | undefined;
  const rangeMaterial = material('range', '#06b6d4');
  const valid = material('valid', '#55efaa'), invalid = material('invalid', '#ff5368'); valid.alpha = invalid.alpha = 0.55;
  const staticMeshes: Mesh[] = [];
  const keys = (cells: readonly { x: number; z: number }[]) => new Set(cells.map(c => `${c.x},${c.z}`));
  const roads = keys(isCampaign(config) ? [] : config.grid.pathCells), blocked = keys(config.grid.blockedCells);
  const tilesByMaterial = new Map<StandardMaterial, Mesh[]>([[terrain, []], [path, []], [dark, []]]);
  for (let x = 0; x < config.grid.width; x++) for (let z = 0; z < config.grid.depth; z++) {
    const tile = CreateBox(`cell-${x}-${z}`, { width: 0.97, depth: 0.97, height: 0.12 }, scene);
    const p = cellToWorld(config.grid, { x, z }); tile.position.set(p.x, -0.08, p.z);
    const m = roads.has(`${x},${z}`) ? path : blocked.has(`${x},${z}`) ? dark : terrain;
    tile.material = m; tilesByMaterial.get(m)!.push(tile);
  }
  // One static draw per material instead of one per cell; world matrices are baked into the merged vertices.
  const mergeNames = new Map([[terrain, 'terrain-tiles'], [path, 'path-tiles'], [dark, 'blocked-tiles']]);
  for (const [m, tiles] of tilesByMaterial) {
    if (tiles.length === 0) continue;
    const merged = Mesh.MergeMeshes(tiles, true, config.grid.width * config.grid.depth > 1000, undefined, false, false);
    if (!merged) throw new Error('Không gộp được lưới địa hình');
    merged.name = mergeNames.get(m)!; merged.material = m; merged.isPickable = false;
    if (m===terrain && config.stage!==4 && isCampaign(config)) {
      coverWithDust(merged,m,config.grid,(config.stage??0)>=5);
      if(config.stage===2) m.diffuseColor.set(.76,.92,1.3);
      if(config.stage===3) m.diffuseColor.set(.53,1.14,1.95);
    }
    merged.freezeWorldMatrix(); staticMeshes.push(merged);
  }
  const lunar=config.stage===5?lunarEscort(scene,config,tankSurface):null;
  const ship=config.stage===4?createShip(scene,config,tankSurface):null;
  if (!lunar && !ship && isCampaign(config)) {
    const outpost = createOutpost(scene, config);
    outpost.material = tankSurface;
    staticMeshes.push(outpost);
  }
  const light=isCampaign(config)?groundLight(scene,config):null;
  const tanks = new Map<number, ReturnType<typeof createTowerView>>();
  const creatures = createCreatureView(scene,undefined,config.stage===4);
  let weather:Pick<SimSnapshot,'stormTicks'>={};
  const rangeFor=(tower:SimSnapshot['towers'][number])=>{
    const base=config.towers.find(t=>t.type===tower.towerType)?.levels[tower.level-1]?.stats;
    return base && effectiveRange(specialize(base,tower.towerType,tower.branch).range,weather);
  };
  let selectedRange:Mesh|undefined,selectedStrip:Mesh|undefined;
  function strip(mesh:Mesh,position:{x:number;z:number},setting:RailSetting,range:number,width:number){
    const {heading,origin,end}=railTrack(position,setting,range);
    mesh.position.set((origin.x+end.x)/2,.09,(origin.z+end.z)/2);
    mesh.scaling.set(width,.025,range);
    mesh.rotation.y=Math.atan2(heading.x,heading.z);
    mesh.isPickable=false;
    mesh.visibility=.44;
  }
  const weaponEffects = createWeaponEffects(scene, id => tanks.get(id)?.tips(),
    rangeFor);
  const enemies = new Map<number, Mesh>(), shells = new Map<number, Mesh>();
  const exhaust=rocketExhaust();
  const shellStarts = new Map<number, { offsets: ReturnType<ReturnType<typeof createTowerView>['tips']>; twin?: Mesh }>();
  const previews: Mesh[] = [];
  const reconcile = <T extends { readonly id: number }>(map: Map<number, Mesh>, entities: readonly T[], create: (entity: T) => Mesh, update: (mesh: Mesh, entity: T) => void) => {
    const alive = new Set(entities.map(e => e.id));
    for (const [id, mesh] of map) if (!alive.has(id)) { mesh.dispose(); map.delete(id); }
    for (const entity of entities) { let mesh = map.get(entity.id); if (!mesh) { mesh = create(entity); mesh.isPickable = false; map.set(entity.id, mesh); } update(mesh, entity); }
  };
  let previewKey = '';
  return { tanks, enemies, shells, exhaust, effects: weaponEffects.effects, weaponEffects, creatures,
    preview(preview: BuildPreview | null, range = 0, rail?:RailSetting) {
      const key = preview ? JSON.stringify([preview.cells, preview.verdict.accepted, range, rail]) : '';
      if (key === previewKey) return;
      previewKey = key;
      for (const mesh of previews) mesh.dispose(); previews.length = 0;
      if (!preview) return;
      if (range && preview.verdict.accepted && preview.cells.length) {
        const first = cellToWorld(config.grid, preview.cells[0]);
        const last = cellToWorld(config.grid, preview.cells[preview.cells.length - 1]);
        const weapon=rail && config.towers.find(t=>t.type==='railgun')?.levels[0].stats.weapon;
        if(rail && weapon?.kind==='line'){
          const lane=CreateBox('rail-preview',{},scene);
          strip(lane,first,rail,range,weapon.width);
          lane.material=selectedMaterial;
          previews.push(lane);
        }else{
          const ring = CreateTorus('range', { diameter: 2 * range, thickness: .052, tessellation: 64 }, scene);
          ring.position.set((first.x + last.x) / 2, .065, (first.z + last.z) / 2);
          ring.material = rangeMaterial;
          ring.isPickable = false;
          previews.push(ring);
        }
      }
      for (const cell of preview.cells) {
        const mesh = CreateBox('placement-preview', { width: 0.94, depth: 0.94, height: 0.06 }, scene);
        const p = cellToWorld(config.grid, cell); mesh.position.set(p.x, 0.04, p.z);
        mesh.material = preview.verdict.accepted ? valid : invalid; mesh.isPickable = false; previews.push(mesh);
      }
    },
    render(previous: SimSnapshot, current: SimSnapshot, alpha: number, time: number, events: readonly SimEvent[], inspectedId: number | null = null) {
      lunar?.update(current,previous,alpha);
      ship?.update(current,time);
      light?.update(current,previous,time,alpha);
      weather=current;
      creatures.render(previous, current, alpha, time, events);
      const alive = new Set(current.towers.map(t => t.id));
      for (const [id, rig] of tanks) if (!alive.has(id)) { rig.dispose(); tanks.delete(id); }
      for (const tower of current.towers) {
        const old = tanks.get(tower.id);
        if (old && (old.level !== tower.level || old.towerType !== tower.towerType)) { old.dispose(); tanks.delete(tower.id); }
        if (!tanks.has(tower.id)) tanks.set(tower.id, createTowerView(scene, tower, armor, dark, satin));
      }
      for (const event of events) {
        if (event.type === 'ShotFired') tanks.get(event.towerId)?.shot(event.tick);
      }
      for (const tower of current.towers) {
        const old = previous.towers.find(t => t.id === tower.id);
        tanks.get(tower.id)!.update({ ...tower, deployProgress: old ? old.deployProgress + (tower.deployProgress - old.deployProgress) * alpha : tower.deployProgress }, time);
      }
      const selected = inspectedId === null ? undefined : tanks.get(inspectedId);
      if (selected) {
        if (!selection) {
          selection = CreateTorus('selected-tower',{diameter:1,thickness:.058,tessellation:64},scene);
          selection.material=selectedMaterial;
          selection.isPickable=false;
        }
        selection.setEnabled(true);
        selection.position.copyFrom(selected.root.position);
        selection.position.y=.092;
        selection.scaling.setAll(selected.root.scaling.x*(selected.towerType==='tank'?2.38:1.52));
        selection.visibility=.89+.11*Math.cos(time*.13);
        const tower=current.towers.find(t=>t.id===inspectedId)!;
        const radius=rangeFor(tower)??0;
        const weapon=tower.rail && config.towers.find(t=>t.type==='railgun')?.levels[tower.level-1].stats.weapon;
        if(tower.rail && weapon?.kind==='line'){
          selectedStrip??=CreateBox('rail-lane',{},scene);
          selectedStrip.material=selectedMaterial;
          strip(selectedStrip,tower.position,tower.rail,radius,weapon.width);
        }
        selectedStrip?.setEnabled(!!tower.rail && !previews.length);
        if(!selectedRange){
          selectedRange=CreateTorus('selected-range',{diameter:1,thickness:.004,tessellation:96},scene);
          selectedRange.isPickable=false;
          selectedRange.material=selectedMaterial;
          selectedRange.visibility=.48;
        }
        selectedRange.setEnabled(!tower.rail && !previews.length && radius>0);
        selectedRange.position.copyFrom(selection.position);
        selectedRange.scaling.setAll(radius*2);
      } else { selection?.setEnabled(false); selectedStrip?.setEnabled(false); selectedRange?.setEnabled(false); }
      for (const id of shellStarts.keys()) {
        if (!current.projectiles.some(p => p.id === id)) shellStarts.delete(id);
      }
      weaponEffects.render(previous, current, time, events);
      exhaust.update(time);
      reconcile(shells, current.projectiles, e => {
        const isMissile = e.kind === 'missile';
        const m = isMissile ? launchRocket(e.id)
          : CreateSphere('shell-'+e.id,{diameter:.135,segments:6},scene);
        if (!isMissile) m.material = shellMaterial;
        const rig = tanks.get(e.sourceTowerId);
        if (rig) {
          // Follow the simulated path, fading out the visual offset at impact.
          // Snapshot on spawn so upgrades/sales never change projectiles in flight.
          const offsets = rig.tips().map(point => point.subtractInPlace(rig.root.position));
          const twin = offsets.length===2 ? m.clone('shell-twin-'+e.id,m,true) : undefined;
          if (twin) twin.isPickable=false;
          shellStarts.set(e.id,{offsets,twin});
        }
        return m;
      }, (mesh, e) => {
        const old = previous.projectiles.find(item => item.id === e.id);
        // The simulation advances new shots once before publishing its first snapshot.
        const source = old ?? current.towers.find(t => t.id === e.sourceTowerId);
        const from = source?.position ?? e.position;
        const startProgress = old?.flightProgress ?? (source ? 0 : e.flightProgress);
        const p = startProgress + (e.flightProgress - startProgress) * alpha;
        const arc = e.kind === 'missile' ? Math.sin(p * Math.PI) * 0.9 : 0;
        const launch = shellStarts.get(e.id);
        const x = from.x + (e.position.x-from.x)*alpha;
        const z = from.z + (e.position.z-from.z)*alpha;
        const first = launch?.offsets[0];
        const hitY = e.kind==='missile' && current.enemies.some(enemy =>
          enemy.id===e.targetId && enemy.enemyType==='wasp') ? 1.2 : .3;

        if (e.kind === 'missile') {
          // A tapered S-turn around the tracked path. The lateral offset and
          // its derivative both vanish at launch and impact.
          const dx=e.impactPoint.x-x,dz=e.impactPoint.z-z;
          const distance=Math.hypot(dx,dz);
          const ux=dx/(distance||1),uz=dz/(distance||1);
          const length=distance/Math.max(.001,1-p);
          const amplitude=Math.min(.36,length*.095);
          const theta=Math.PI*p;
          const sway=amplitude*Math.sin(theta)*Math.sin(2*theta);
          const turn=amplitude*Math.PI*(Math.cos(theta)*Math.sin(2*theta)+2*Math.sin(theta)*Math.cos(2*theta));
          const steer=(part:Mesh,offset:Vector3|undefined,side:number)=>{
            const start=offset??new Vector3(0,.9,0);
            const pos=new Vector3(x+start.x*(1-p)+side*uz*sway,
              hitY*p+start.y*(1-p)+arc,z+start.z*(1-p)-side*ux*sway);
            part.setAbsolutePosition(pos);
            part.computeWorldMatrix(true);
            const tangent=new Vector3(ux*length-start.x+side*uz*turn,
              hitY-start.y+.9*Math.PI*Math.cos(theta),uz*length-start.z-side*ux*turn);
            part.lookAt(pos.add(tangent),0,0,0,Space.WORLD);
            part.computeWorldMatrix(true);
            exhaust.emit(part,time);
          };
          steer(mesh,first,launch?.twin?-1:e.id%2?1:-1);
          if(launch?.twin) steer(launch.twin,launch.offsets[1],1);
          return;
        }
        mesh.position.set(x+(first?.x ?? 0)*(1-p),hitY*p+(first?.y ?? .9)*(1-p),z+(first?.z ?? 0)*(1-p));
        if (launch?.twin) {
          const [left,right] = launch.offsets;
          const delta = right.subtract(left).scaleInPlace(1-p);
          launch.twin.setAbsolutePosition(delta.addInPlace(mesh.position));
        }
      });
    }, dispose() {
      exhaust.dispose();
      satin.dispose();
      lunar?.dispose();
      ship?.dispose();
      light?.dispose();
      terrain.diffuseTexture?.dispose();
      selectedRange?.dispose(); selectedStrip?.dispose(); selection?.dispose(); selectedMaterial.dispose();
      rocket?.dispose();
      shellStarts.clear();
      creatures.dispose();
      weaponEffects.dispose();
      for (const rig of tanks.values()) rig.dispose(); tanks.clear();
      for (const map of [enemies, shells]) { for (const mesh of map.values()) mesh.dispose(); map.clear(); }
      for (const mesh of [...staticMeshes, ...previews]) mesh.dispose();
      for (const m of [terrain, path, armor, dark, tankSurface, shellMaterial, missileMaterial, valid, invalid, rangeMaterial]) m.dispose();
    } };
}
