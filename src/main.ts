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
const key='tower-defence.unlocked.2';
let unlocked=false;
try { unlocked=localStorage.getItem(key)==='1'; } catch { /* session only */ }
const requested=params.get('level')==='2';
const demo=import.meta.env.DEV && requested && !unlocked;
const bossPreview = requested ? {
  ...level2Config,startingMoney:3600,
  towers:level2Config.towers.map(t=>({...t,unlockWave:1})),
  waves:[{
    stormTick:90,
    spawns:[
      {enemyType:'beast' as const,boss:'guardian' as const,atTick:0},
      ...Array.from({length:16},(_,i)=>({enemyType:i%4<2?'burrower' as const:'beast' as const,
        secondary:i%2===1,atTick:15+i*15,lane:i%3===0 ? .33 : -.33})),
    ],
  },level2Config.waves[29],level2Config.waves[31]],
} : {
  ...level1Config, startingMoney:3600,
  towers:level1Config.towers.map(t=>({...t,unlockWave:1})),
  waves:level1Config.waves.flatMap(w=>w.spawns.filter(e=>e.boss).map(e=>({...w,spawns:[{...e,atTick:0}]})))
};
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud-root')!;
const audio = createGameAudio();
let game: Game | undefined;
function start(stage:1|2){
  const match=preview ? bossPreview : stage===2 ? level2Config : level1Config;
  const campaign=preview?undefined:{
    get unlocked(){return unlocked||demo;},
    clear(){
      if(stage!==1 || unlocked) return;
      unlocked=true;
      try { localStorage.setItem(key,'1'); } catch { /* keep the unlock for this session */ }
    },
    change(next:1|2){
      if(next===stage || (next===2 && !unlocked && !demo)) return;
      const url=new URL(location.href);
      if(next===2) url.searchParams.set('level','2'); else url.searchParams.delete('level');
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
    hudRoot.textContent = error instanceof Error ? error.message : 'Không thể khởi tạo bản đồ 3D.';
  }
}
start(requested && (unlocked || demo) ? 2 : 1);
if (import.meta.hot) import.meta.hot.dispose(() => { game?.dispose(); audio.dispose(); });
