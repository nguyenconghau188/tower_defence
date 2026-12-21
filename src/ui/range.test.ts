// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {mountRange,viewOffset} from './range';
import {canyon} from './canyon';

const sound=vi.hoisted(()=>vi.fn());
vi.mock('./audio',()=>({createGameAudio:()=>({previewRange:sound,silenceRange:vi.fn(),dispose:vi.fn()})}));
vi.mock('./rangeEffects',()=>({
  aim:{x:836,y:357},alignGuns:()=>{},drawGun:()=>({x:470,y:398}),dust:()=>{},tracer:()=>{},muzzleFlash:()=>{},explosion:()=>{}
}));

it('keeps the view within the 30° horizontal and 10° vertical stops',()=>{
  expect(viewOffset(55,20)).toEqual({x:-480,y:160});
  expect(viewOffset(-35,-15)).toEqual({x:480,y:-160});
});

it('consumes exactly one round per shot, locks at zero and resets on a fresh practice session',()=>{
  let next:FrameRequestCallback=()=>{};
  vi.stubGlobal('requestAnimationFrame',(cb:FrameRequestCallback)=>{next=cb;return 1});
  const screen=document.createElement('div');
  screen.innerHTML=`<button class="range-toggle"></button><div class="range-glass">
    <div class="range-land">${canyon}</div><canvas class="range-effects"></canvas>
    <div class="range-gun left"></div><div class="range-gun right"></div></div>
    <b class="range-score"></b><b class="range-ammo"></b>`;
  const canvas=screen.querySelector('canvas')!;
  Object.defineProperty(canvas,'getContext',{value:()=>({
    clearRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}
  })});
  const toggle=screen.querySelector('button')!,ammo=screen.querySelector('.range-ammo')!;
  const random=vi.spyOn(Math,'random').mockReturnValue(.3);
  const practice=mountRange(screen);
  try {
    toggle.click();
    const time=performance.now();
    const fire=()=>toggle.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}));
    document.body.append(screen);
    fire();
    next(time+80);
    expect(ammo.textContent).toBe('2399');
    next(time+100);
    expect(ammo.textContent).toBe('2399');
    const runners=Array.from(screen.querySelectorAll<HTMLElement>('.runner'));
    const positions=()=>runners.map(el=>parseFloat(el.style.left));
    const initial=positions();
    next(time+160);
    expect(positions()[0]).toBeGreaterThan(initial[0]);
    expect(positions()[1]).toBeLessThan(initial[1]);
    next(time+240);
    expect(runners[1].hidden).toBe(true);
    expect(screen.querySelector('.range-score')!.textContent).toBe('1');
    for(let i=4;i<=10;i++)next(time+i*80);
    expect(runners[2].hidden).toBe(false);
    expect(positions()[2]).toBeLessThan(38);
    random.mockReturnValue(.8);
    let total=0, peak=0;
    for(let i=11;i<=2410;i++){
      next(time+i*80);
      const count=runners.filter(r=>!r.hidden).length;
      total+=count;
      peak=Math.max(peak,count);
    }
    expect(peak).toBe(2);
    expect(total/2400).toBeGreaterThan(1.1);
    expect(total/2400).toBeLessThan(1.7);
    expect(screen.classList.contains('empty-mag')).toBe(true);
    expect(ammo.textContent).toBe('0');
    expect(sound.mock.calls.filter(([cue])=>cue==='gatling')).toHaveLength(2400);
    expect(Number(screen.querySelector('.range-score')!.textContent)).toBeGreaterThan(10);
    toggle.click();toggle.click();
    expect(ammo.textContent).toBe('2400');
    expect(screen.classList.contains('empty-mag')).toBe(false);
  }finally{
    practice.dispose();random.mockRestore();screen.remove();vi.unstubAllGlobals();
  }
});
