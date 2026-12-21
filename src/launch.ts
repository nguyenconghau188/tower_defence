import {testMatch} from './app/testMatch';
import {levels} from './data/campaign';
import {configuredLevel} from './data/balance';
import {balanceStore} from './app/balance';
import {stages,type Stage} from './sim/stages';
import {profileSave,type Profile} from './app/profiles';
import {languagePicker,localize} from './ui/language';
import { createGameAudio } from './ui/audio';

import { createGame, type Game } from './app/game';
import { mountHud } from './ui/hud';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';

import type {Music} from './ui/music';

export function launch(profile:Profile,music?:Music){
// Local encounter preview. The regular campaign keeps its own budget and unlocks.
const preview = import.meta.env.DEV && new URLSearchParams(location.search).get('boss')==='1';
const params=new URLSearchParams(location.search);
const save=profileSave(profile.id);
const tuning=balanceStore(profile.id);
const {progress,cleared,available}=save;
if(import.meta.env.DEV && !preview && !params.has('cp16')){
  const maps=params.get('testMaps');
  if(maps==='1' || maps==='0'){
    save.setTestMaps(maps==='1');
    const url=new URL(location.href);
    url.searchParams.delete('testMaps');
    history.replaceState(null,'',url);
  }
}
const requested=stages.find(n=>String(n)===params.get('level'))
  ?? [...stages].reverse().find(available)!;
const bossPreview = requested>=8 ? {
  ...levels[requested],startingMoney:3600,
  towers:levels[requested].towers.map(t=>({...t,unlockWave:1})),
  waves:[levels[requested].waves[13],levels[requested].waves[requested===8?18:17],levels[requested].waves.at(-1)!]
} : requested===7 ? {
  ...levels[7],startingMoney:3600,
  towers:levels[7].towers.map(t=>({...t,unlockWave:1})),
  waves:[levels[7].waves[16],levels[7].waves[19],levels[7].waves.at(-1)!]
} : requested===6 ? {
  ...levels[6],startingMoney:3600,
  towers:levels[6].towers.map(t=>({...t,unlockWave:1})),
  waves:[levels[6].waves[7],levels[6].waves[13],levels[6].waves.at(-1)!]
} : requested===5 ? {
  ...levels[5],startingMoney:3600,
  towers:levels[5].towers.map(t=>({...t,unlockWave:1})),
  waves:[{...levels[5].waves.at(-1)!,spawns:[{atTick:0,enemyType:'beast' as const,boss:'hunter' as const}]},
    levels[5].waves[8],levels[5].waves[17]]
} : requested===4 ? {
  ...levels[4],startingMoney:3600,
  towers:levels[4].towers.map(t=>({...t,unlockWave:1})),
  waves:[levels[4].waves[29],levels[4].waves[4],levels[4].waves[14]]
} : requested===3 ? {
  ...levels[3],startingMoney:3600,
  towers:levels[3].towers.map(t=>({...t,unlockWave:1})),
  waves:[{gravityTick:90,spawns:[{atTick:0,enemyType:'beast' as const,boss:'matriarch' as const}]},levels[3].waves[19],levels[3].waves[27]]
} : requested===2 ? {
  ...levels[2],startingMoney:3600,
  towers:levels[2].towers.map(t=>({...t,unlockWave:1})),
  waves:[{
    stormTick:90,
    spawns:[
      {enemyType:'beast' as const,boss:'guardian' as const,atTick:0},
      ...Array.from({length:16},(_,i)=>({enemyType:i%4<2?'burrower' as const:'beast' as const,
        secondary:i%2===1,atTick:15+i*15,lane:i%3===0 ? .33 : -.33})),
    ],
  },levels[2].waves.find(w=>w.spawns.some(e=>e.boss==='queen'))!,levels[2].waves.at(-1)!],
} : {
  ...levels[1], startingMoney:3600,
  towers:levels[1].towers.map(t=>({...t,unlockWave:1})),
  waves:levels[1].waves.flatMap(w=>w.spawns.filter(e=>e.boss).map(e=>({...w,spawns:[{...e,atTick:0}]})))
};
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud-root')!;
const audio = createGameAudio(music);
let game: Game | undefined;
function start(stage:Stage){
  const mapTesting=import.meta.env.DEV && !preview && !params.has('cp16') ? save : undefined;
  const prepare = () => {
    const base=progress.apply(configuredLevel(stage, tuning.read().values));
    return mapTesting?.testMaps ? testMatch(base) : base;
  };
  let match=preview ? bossPreview : prepare();
  const campaign=preview?undefined:{
    get progress(){return mapTesting?.testMaps ? undefined : progress;},
    profile, mapTesting,
    get unlocked(){return available(2);},
    get completed(){return cleared.has(stage);},
    available,
    clear(){
      if(mapTesting?.testMaps || cleared.has(stage)) return;
      save.clear(stage);
    },
    change(next:Stage){
      if(next===stage || !available(next)) return;
      const url=new URL(location.href);
      if(next!==1) url.searchParams.set('level',String(next)); else url.searchParams.delete('level');
      history.replaceState(null,'',url);
      game?.dispose();
      start(next);
    }
  };
  try {
    game = createGame({
      canvas,
      hudRoot,
      config: match,
      restartConfig: preview ? undefined : ()=>match=prepare(),
      mountHud: (root, controls, initial, subscribe) => mountHud(root, controls, initial, subscribe, match, audio,campaign),
    });
    // Development-only inspection boundary: actual app/config/clock, never a replacement simulation.
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('cp16')) {
      const events: unknown[] = [];
      const bind = () => game!.subscribe(update => events.push(...update.events));
      bind();
      Object.assign(window, { cp16: { game, events, restart() { game!.restart(); bind(); },
        counts() { const s = Engine.LastCreatedScene!; return { meshes: s.meshes.length, materials: s.materials.length,
          textures: s.textures.length, skeletons: s.skeletons.length, animationGroups: s.animationGroups.length, geometries: s.geometries.length }; },
        point(x: number, z: number) { const s = Engine.LastCreatedScene!, e = s.getEngine();
          const p = Vector3.Project(new Vector3(x, 0, z), Matrix.Identity(), s.getTransformMatrix(), s.activeCamera!.viewport.toGlobal(e.getRenderWidth(), e.getRenderHeight()));
          const rect = canvas.getBoundingClientRect();
          return { x: rect.left + p.x * rect.width / e.getRenderWidth(), y: rect.top + p.y * rect.height / e.getRenderHeight() }; },
      } });
    }
  } catch (error) {
    const failure=document.createElement('section');
    failure.className='hud-panel';
    failure.textContent=error instanceof Error ? error.message : 'Không thể khởi tạo bản đồ 3D.';
    failure.append(languagePicker());
    hudRoot.replaceChildren(failure);
    const stopLanguage=localize(failure);
    if(import.meta.hot) import.meta.hot.dispose(stopLanguage);
  }
}
start(available(requested) || preview || (import.meta.env.DEV && params.has("cp16")) ? requested : 1);
return ()=>{game?.dispose();audio.dispose();};
}
