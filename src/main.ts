import {level5Config} from './data/level5';
import {level4Config} from './data/level4';
import {createProgress} from './app/progress';
import {level3Config} from './data/level3';
import {languagePicker,localize} from './ui/language';
import { createGameAudio } from './ui/audio';
import './style.css';
import { level2Config } from './data/level2';
import { level1Config } from './data/level1';
import { createGame, type Game } from './app/game';
import { mountHud } from './ui/hud';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';

// Local encounter preview. The regular campaign keeps its own budget and unlocks.
const preview = import.meta.env.DEV && new URLSearchParams(location.search).get('boss')==='1';
const params=new URLSearchParams(location.search);
const levels={1:level1Config,2:level2Config,3:level3Config,4:level4Config,5:level5Config};
type Stage=keyof typeof levels;
const saved={1:'tower-defence.unlocked.2',2:'tower-defence.cleared.2',3:'tower-defence.cleared.3',4:'tower-defence.cleared.4',5:'tower-defence.cleared.5'};
const progress=createProgress();
if(import.meta.env.DEV && !preview && ['localhost','127.0.0.1','[::1]'].includes(location.hostname)){
  progress.claimLocalBonus();
}
const cleared=new Set<Stage>();
try {
  for(const stage of [1,2,3,4,5] as const) if(progress.best(stage) || localStorage.getItem(saved[stage])==='1') cleared.add(stage);
} catch { /* session only */ }
const requested:Stage=params.get('level')==='5'?5:params.get('level')==='4'?4:params.get('level')==='3'?3:params.get('level')==='2'?2:1;
function available(stage:Stage){
  return stage===1 || cleared.has(stage===2?1:stage===3?2:stage===4?3:4);
}
const bossPreview = requested===5 ? {
  ...level5Config,startingMoney:3600,
  towers:level5Config.towers.map(t=>({...t,unlockWave:1})),
  waves:[{...level5Config.waves[23],spawns:[{atTick:0,enemyType:'beast' as const,boss:'hunter' as const}]},
    level5Config.waves[7],level5Config.waves[15]]
} : requested===4 ? {
  ...level4Config,startingMoney:3600,
  towers:level4Config.towers.map(t=>({...t,unlockWave:1})),
  waves:[level4Config.waves[29],level4Config.waves[4],level4Config.waves[14]]
} : requested===3 ? {
  ...level3Config,startingMoney:3600,
  towers:level3Config.towers.map(t=>({...t,unlockWave:1})),
  waves:[{gravityTick:90,spawns:[{atTick:0,enemyType:'beast' as const,boss:'matriarch' as const}]},level3Config.waves[19],level3Config.waves[27]]
} : requested===2 ? {
  ...level2Config,startingMoney:3600,
  towers:level2Config.towers.map(t=>({...t,unlockWave:1})),
  waves:[{
    stormTick:90,
    spawns:[
      {enemyType:'beast' as const,boss:'guardian' as const,atTick:0},
      ...Array.from({length:16},(_,i)=>({enemyType:i%4<2?'burrower' as const:'beast' as const,
        secondary:i%2===1,atTick:15+i*15,lane:i%3===0 ? .33 : -.33})),
    ],
  },level2Config.waves.find(w=>w.spawns.some(e=>e.boss==='queen'))!,level2Config.waves.at(-1)!],
} : {
  ...level1Config, startingMoney:3600,
  towers:level1Config.towers.map(t=>({...t,unlockWave:1})),
  waves:level1Config.waves.flatMap(w=>w.spawns.filter(e=>e.boss).map(e=>({...w,spawns:[{...e,atTick:0}]})))
};
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud-root')!;
const audio = createGameAudio();
let game: Game | undefined;
function start(stage:Stage){
  let match=preview ? bossPreview : progress.apply(levels[stage]);
  const campaign=preview?undefined:{
    progress,
    get unlocked(){return available(2);},
    get completed(){return cleared.has(stage);},
    available,
    clear(){
      if(cleared.has(stage)) return;
      cleared.add(stage);
      try {localStorage.setItem(saved[stage],'1');} catch { /* session only */ }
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
      restartConfig: preview ? undefined : ()=>match=progress.apply(levels[stage]),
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
start(available(requested) || import.meta.env.DEV ? requested : 1);
if (import.meta.hot) import.meta.hot.dispose(() => { game?.dispose(); audio.dispose(); });
