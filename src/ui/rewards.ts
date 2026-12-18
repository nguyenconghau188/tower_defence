import type { Progress } from '../app/progress';
import type { GameUpdate } from '../app/game';
import { symbols } from './icons';
import { getTowerName } from './strings';

export const slotIcon = ['#ffcc72', 'M4 21h16M6 21V10H4V4h4v3h3V4h2v3h3V4h4v6h-2v11M9 15l3-3 3 3m-3-3v6'];

export function rewardNotices(progress?: Progress) {
  const region = document.createElement('div');
  region.className = 'reward-notices';
  region.setAttribute('role', 'status');
  region.setAttribute('aria-relevant', 'additions');
  const timers = new Set<number>();
  let lastId = 0;

  const flights=new Set<{node:HTMLElement;target:Element;start:number;origin:{x:number;y:number};side:number}>();

  function animate(time:number){
    for(const flight of flights){
      const {node,target,start,origin,side}=flight;
      const age=Math.max(0,time-start);
      if(age>=52){
        node.remove();
        flights.delete(flight);
        target.closest('.reward-notice[data-expired]')?.remove();
        continue;
      }
      // Rise out of the enemy, fall back, then arc into the live HUD position.
      const pop=Math.min(1,age/18);
      const t=Math.max(0,Math.min(1,(age-18)/27));
      const u=t*t*(3-2*t);
      const box=target.getBoundingClientRect();
      const dx=box.left+box.width/2-origin.x-side*27*pop;
      const x=origin.x+side*27*pop+dx*u;
      const base=origin.y-15*pop-45*4*pop*(1-pop);
      const dy=box.top+box.height/2-base;
      const y=base+dy*u-64*u*(1-u);
      if(t>0){
        const angle=Math.atan2(dy-64+128*u,dx);
        node.style.setProperty('--heading',angle+'rad');
        node.style.setProperty('--trail',Math.min(160,Math.hypot(dx,dy)*t*(1-t))+'px');
      }
      const scale=(.55+.55*Math.min(1,age/4))*(1-.55*u);
      node.style.transform=`translate3d(${x}px,${y}px,0) translate(-50%,-50%) scale(${scale})`;
      node.style.opacity=String(Math.min(1,(52-age)/7));
      if(age>=45) node.classList.add('landed');
    }
  }

  function receive({events,visualTime,state,dropOrigins}:GameUpdate,slots:HTMLElement) {
    const time=visualTime??state.snapshot.tick;
    for (const event of events) {
      if (event.type !== 'EliteSlotsGained' && event.type !== 'TowerPowerGained') continue;
      if (event.id <= lastId) continue;
      lastId = event.id;
      const power = event.type === 'TowerPowerGained';
      if (power) progress?.gainPower(event.towerType, event.amount);
      const [tone, path] = power ? symbols[event.towerType] : slotIcon;
      const item = document.createElement('div');
      item.className = 'reward-notice';
      item.style.setProperty('--tone', tone);
      item.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${path}"/></svg><strong></strong><span></span>`;
      item.querySelector('strong')!.textContent = power
        ? getTowerName(event.towerType) + ' +' + (event.amount ?? 1) + '%'
        : '+' + event.amount + ' suất Siêu vũ khí';
      item.querySelector('span')!.textContent = power
        ? !progress ? 'Sát thương trong trận thử' : progress.saved ? 'Sát thương vĩnh viễn' : 'Không lưu được trên trình duyệt này.'
        : 'Giới hạn trong trận · ' + event.limit;
      region.append(item);
      const origin=dropOrigins?.[event.id];
      if(origin){
        const node=document.createElement('div');
        node.className='reward-shard';
        node.setAttribute('aria-hidden','true');
        node.style.setProperty('--tone',power?'#68ffde':tone);
        const amount='+'+(event.amount??1)+(power?'%':'');
        node.innerHTML=`<div><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"><path d="${path}"/></svg></div><b>${amount}</b>`;
        region.parentElement?.append(node);
        const icon=slots.querySelector('svg');
        const target=power?item.querySelector('svg')!:(icon?.clientWidth?icon:slots.querySelector('b')!);
        flights.add({node,target,start:time,origin,side:power?1:-1});
      }
      const timer = window.setTimeout(() => {
        if([...flights].some(f=>item.contains(f.target))){
          // Pausing the game also pauses the flight. Keep its destination mounted.
          item.dataset.expired='true';
        }else item.remove();
        timers.delete(timer);
      }, 4200);
      timers.add(timer);
    }
    if(flights.size) animate(time);
  }

  return { region, receive, dispose() {
    for (const timer of timers) window.clearTimeout(timer);
    timers.clear();
    for(const f of flights) f.node.remove();
    flights.clear();
    region.remove();
  } };
}
