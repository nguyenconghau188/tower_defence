import profile from './music/profile.mp3';
import battle from './music/battle.mp3';

const tracks={profile,battle};
const key='outpost.music.v1';

// One player survives loading, restarting and switching stages.
export function createMusic(){
  const player=new Audio();
  player.loop=true;
  player.preload='none';
  let track:keyof typeof tracks | undefined;
  let enabled=true;
  function setRadioActive(active:boolean){
    player.volume=track==='profile' ? .48 : active ? .1 : .31;
  }
  try{enabled=localStorage.getItem(key)!=='off';}catch{/* session only */}
  const button=document.createElement('button');
  button.type='button';
  button.className='hud-btn music-toggle';
  button.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 5v11a4 3 0 1 0 2 2.6V9l9-2v7a4 3 0 1 0 2 2.6V2z"/><path class="music-off" d="M3 2l18 20" stroke="currentColor" stroke-width="2.5"/></svg>';
  function refresh(){
    const label=enabled?'Tắt nhạc nền':'Bật nhạc nền';
    button.title=label;
    button.setAttribute('aria-label',label);
    button.setAttribute('aria-pressed',String(enabled));
  }
  function sync(){
    if(!enabled || document.hidden || !track) player.pause();
    else if(player.paused) void player.play().catch(()=>{/* Retry on the next user gesture. */});
  }
  function unlock(e:Event){
    if(!button.contains(e.target as Node) && player.paused) sync();
  }
  button.onclick=()=>{
    enabled=!enabled;
    try{localStorage.setItem(key,enabled?'on':'off');}catch{/* session only */}
    refresh();
    sync();
  };
  document.addEventListener('click',unlock,true);
  document.addEventListener('keydown',unlock,true);
  document.addEventListener('visibilitychange',sync);
  return {
    setRadioActive,
    mount(parent:HTMLElement,next:keyof typeof tracks){
      parent.append(button);
      refresh();
      if(next!==track){
        track=next;
        player.src=tracks[next];
        setRadioActive(false);
      }
      sync();
    },
    dispose(){
      document.removeEventListener('click',unlock,true);
      document.removeEventListener('keydown',unlock,true);
      document.removeEventListener('visibilitychange',sync);
      player.pause();
      player.removeAttribute('src');
      button.remove();
    }
  };
}
export type Music=ReturnType<typeof createMusic>;
