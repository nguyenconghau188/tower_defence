// @vitest-environment happy-dom
import {afterEach,expect,it,vi} from 'vitest';
import {createMusic} from './music';
import {createGameAudio} from './audio';
import type {GameReadModel,GameUpdate} from '../app/game';

afterEach(()=>{
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.replaceChildren();
});

function mockAudio(){
  const players:Player[]=[];
  class Player{
    paused=true;
    play=vi.fn(async()=>{this.paused=false;});
    pause=vi.fn(()=>{this.paused=true;});
    removeAttribute=vi.fn();
    constructor(public src=''){players.push(this);}
  }
  vi.stubGlobal('Audio',Player);
  return players;
}

it('uses one music player across screens and remembers mute independently of effects',()=>{
  const players=mockAudio();
  const music=createMusic();
  music.mount(document.body,'profile');
  const player=players[0];
  expect(player.src).toContain('profile.mp3');
  const toggle=document.querySelector('button')!;
  toggle.click();
  expect(player.paused).toBe(true);
  music.mount(document.body,'battle');
  expect(players).toHaveLength(1);
  expect(player.src).toContain('battle.mp3');
  expect(player.paused).toBe(true);
  music.dispose();
  const next=createMusic();
  next.mount(document.body,'profile');
  expect(players[1].play).not.toHaveBeenCalled();
  document.querySelector('button')!.click();
  expect(players[1].play).toHaveBeenCalledOnce();
  expect(localStorage.getItem('outpost.audio.v1')).toBeNull();
  next.dispose();
});

it('announces the first visible enemy only once per match even with music off',()=>{
  const players=mockAudio();
  localStorage.setItem('outpost.music.v1','off');
  const audio=createGameAudio();
  const state=(count:number)=>({paused:false,snapshot:{enemies:Array(count).fill({})}} as unknown as GameReadModel);
  for(let i=0;i<2;i++){
    const hud=audio.mount(document.body,state(0));
    const update=(count:number)=>hud.update({state:state(count),events:[],results:[]} as unknown as GameUpdate);
    update(0);
    expect(players[i].play).not.toHaveBeenCalled();
    for(const n of [1,2,0,3]) update(n);
    expect(players[i].play).toHaveBeenCalledOnce();
    hud.dispose();
    expect(players[i].paused).toBe(true);
  }
  audio.dispose();
});
