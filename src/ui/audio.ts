import warning from './music/warning.wav';
import type {Music} from './music';
import type { GameReadModel, GameUpdate } from '../app/game';
import { synthesize, type SoundCue } from './sounds';

const interval: Partial<Record<SoundCue,number>> = {
  lance:.15, gatling:.066, laser:.147, flame:.164, missile:.145, tank:.13, railgun:.22,
  pulse:.21, hit:.13, blast:.14, escaped:.6, select:.06, deny:.15,
};
const storageKey='outpost.audio.v1';
const validVolume=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100;

export function createGameAudio(music?:Music) {
  let context:AudioContext | undefined, output:GainNode | undefined;
  let volume=62, muted=false, blocked=false;
  const buffers=new Map<string,AudioBuffer>();
  let electricVariant=0;
  const voices=new Map<AudioBufferSourceNode,boolean>();
  const last=new Map<SoundCue,number>();
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey)??'null');
    if(validVolume(saved?.volume) && saved.volume>0) volume=saved.volume;
    muted=saved?.muted===true;
  } catch { /* Storage may be unavailable in private windows. */ }

  function stop() {
    for(const node of voices.keys()) { node.stop(); node.disconnect(); }
    voices.clear();
    last.clear();
  }
  function level() {
    if (!context || !output) return;
    output.gain.setTargetAtTime(muted || blocked ? 0 : (volume/100)**1.4,context.currentTime,.009);
  }
  function play(cue:SoundCue) {
    if (!context || !output || muted || blocked || document.hidden || context.state==='closed') return;
    const now=context.currentTime;
    if(now-(last.get(cue)??-Infinity)<(interval[cue]??.05)) return;
    // Leave two voices free for warnings, controls and wave transitions.
    const combat=['lance','gatling','laser','flame','missile','tank','railgun','pulse','hit','blast'].includes(cue);
    if(combat && voices.size>=8) return;
    if(voices.size>=10) {
      const victim=[...voices].find(([,lowPriority])=>lowPriority)?.[0] ?? voices.keys().next().value;
      if(victim) { victim.stop(); victim.disconnect(); voices.delete(victim); }
    }
    if(cue==='railgun') electricVariant=(electricVariant+1+Math.floor(Math.random()*3))%4;
    const variant=cue==='railgun'?electricVariant:0;
    const key=cue+variant;
    let buffer=buffers.get(key);
    if(!buffer) {
      const samples=synthesize(cue,24000,variant);
      buffer=context.createBuffer(1,samples.length,24000);
      buffer.getChannelData(0).set(samples);
      buffers.set(key,buffer);
    }
    const source=context.createBufferSource();
    source.buffer=buffer;
    if(combat) source.playbackRate.value=.96+Math.random()*.08;
    source.connect(output);
    source.onended=()=>{ voices.delete(source); source.disconnect(); };
    voices.set(source,combat);
    last.set(cue,now);
    source.start();
  }
  function activate() {
    if(muted || !window.AudioContext) return;
    try {
      if(!context) {
        context=new AudioContext();
        output=context.createGain();
        output.gain.value=0;
        const limiter=context.createDynamicsCompressor();
        limiter.threshold.value=-12;
        limiter.ratio.value=6;
        output.connect(limiter);
        limiter.connect(context.destination);
        level();
      }
      if(context.state!=='running') void context.resume().catch(()=>{});
    } catch { /* Audio is optional on devices without a working output. */ }
  }

  function mount(parent:HTMLElement, initial:GameReadModel) {
    let previous=initial;
    // Each restart or map change mounts a fresh HUD. Count actual sightings, not wave previews.
    let spotted=false;
    const radio=new Audio(warning);
    radio.onplaying=()=>music?.setRadioActive(true);
    radio.onpause=radio.onended=()=>music?.setRadioActive(false);
    function silenceRadio(){
      radio.pause();
      music?.setRadioActive(false);
    }
    const group=document.createElement('div');
    group.className='audio-controls';
    const button=document.createElement('button');
    button.type='button';
    button.className='hud-btn sound-toggle';
    const range=document.createElement('input');
    range.type='range';
    range.min='0';
    range.max='100';
    range.setAttribute('aria-label','Âm lượng');
    music?.mount(group,'battle');
    group.append(button,range);
    parent.prepend(group);
    function refresh() {
      const enabled=!muted && context?.state==='running';
      const label=!window.AudioContext?'Trình duyệt không hỗ trợ âm thanh':enabled?'Tắt hiệu ứng âm thanh':'Bật hiệu ứng âm thanh';
      button.disabled=range.disabled=!window.AudioContext;
      button.title=label;
      button.setAttribute('aria-label',label);
      button.setAttribute('aria-pressed',String(enabled));
      button.innerHTML=`<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="${enabled?'M16 8q4 4 0 8M19 5q7 7 0 14':'M16 9l6 6m0-6-6 6'}"/></svg>`;
      range.value=String(muted?0:volume);
      range.title='Âm lượng '+range.value+'%';
    }
    function save() {
      try { localStorage.setItem(storageKey,JSON.stringify({volume,muted})); } catch { /* session only */ }
      radio.volume=volume/100;
      if(muted) {stop();silenceRadio();}
      else activate();
      level();
      refresh();
    }
    button.onclick=()=>{
      muted=!muted && context?.state==='running';
      save();
      if(!muted) play('ready');
    };
    range.oninput=()=>{
      const next=Number(range.value);
      muted=next===0;
      if(!muted) volume=next;
      save();
    };
    range.onchange=()=>play('select');

    // Unlock on a trusted interaction, before the first command reaches the next tick.
    const unlock=(event:Event)=>{
      if(group.contains(event.target as Node) || muted || context?.state==='running') return;
      if(event instanceof KeyboardEvent && (event.repeat || event.ctrlKey || event.metaKey || event.altKey)) return;
      activate();
      play('ready');
      refresh();
    };
    const stateChanged=()=>refresh();
    let watched:AudioContext | undefined;
    const watch=()=>{
      if (context && watched!==context) {
        watched=context;
        context.addEventListener('statechange',stateChanged);
      }
    };
    const gate=(event:Event)=>{ unlock(event); watch(); };
    const visibility=()=>{
      blocked=document.hidden || previous.paused;
      if(blocked) {stop();silenceRadio();}
      level();
    };
    document.addEventListener('pointerdown',gate,true);
    document.addEventListener('keydown',gate,true);
    document.addEventListener('visibilitychange',visibility);
    group.addEventListener('click',watch);
    group.addEventListener('input',watch);
    watch();
    visibility();
    refresh();
    return {
      update({state,events,results}:GameUpdate) {
        const old=previous;
        previous=state;
        if(old.paused!==state.paused) visibility();
        const snap=state.snapshot;
        if(!spotted && snap.enemies.length){
          spotted=true;
          if(!blocked && !muted){
            radio.volume=volume/100;
            void radio.play().catch(()=>music?.setRadioActive(false));
          }
        }
        if(blocked || muted || !context) return;
        if(old.selectedTower!==state.selectedTower || state.speed!==old.speed || old.autoWave!==state.autoWave) play('select');
        if(state.waveSeconds!==old.waveSeconds && state.waveSeconds!==undefined && state.waveSeconds<=3) play('warning');
        if(snap.phase==='combat' && old.snapshot.phase!=='combat') play('start');
        if(results.some(r=>!r.accepted)) play('deny');
        if(results.some(r=>r.accepted && r.action==='nuclear')) play('nuclear');
        if(snap.phase==='combat' && snap.towers.some(t=>t.state==='ready' && t.targetId!==null && t.electricEnds?.length)) play('railgun');
        const areaCasts=new Set<number>();
        for(const event of events) {
          switch(event.type) {
            case 'EliteSlotsGained': play('upgrade'); break;
            case 'TowerBuilt': play('build'); break;
            case 'TowerUpgraded': play('upgrade'); break;
            case 'TowerSold': play('sell'); break;
            case 'EnemyEscaped': play('escaped'); break;
            case 'EnemyDied': play('hit'); break;
            case 'ShotFired': {
              const tower=snap.towers.find(t=>t.id===event.towerId);
              if(tower?.towerType==='pulse'||tower?.towerType==='flame') areaCasts.add(event.projectileId);
              if(tower) play(tower.towerType);
              break;
            }
            case 'Impact': if(!areaCasts.has(event.projectileId) && event.radius>0 && event.hitEnemyIds.length) play('blast'); break;
            case 'WaveEnded': if(snap.phase==='intermission') play('clear'); break;
            case 'MatchEnded': stop(); play(event.outcome); break;
          }
        }
      },
      dispose() {
        document.removeEventListener('pointerdown',gate,true);
        document.removeEventListener('keydown',gate,true);
        document.removeEventListener('visibilitychange',visibility);
        watched?.removeEventListener('statechange',stateChanged);
        radio.onplaying=radio.onpause=radio.onended=null;
        silenceRadio();
        group.remove();
        stop();
      }
    };
  }
  return {mount,previewRange(cue:'gatling'|'blast'|'select'|'hit'){
    activate();
    play(cue);
  },silenceRange:stop,previewElectric(){
    if(!context) activate();
    play('railgun');
  },dispose(){
    stop();
    buffers.clear();
    if(context && context.state!=='closed') void context.close().catch(()=>{});
  }};
}
