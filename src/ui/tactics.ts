import {convoyLeg} from '../sim/convoy';
import { defaultPriority, matchups } from '../sim/matchups';
import {effectiveRange} from '../sim/canyon';
import { matchStats } from '../sim/rewards';
import { abilities, bosses, bossPhase, branches, priorities, specialize } from '../sim/tactics';
import type { GameConfig } from '../sim/config';
import type { GameControls, GameReadModel } from '../app/game';
import type { Priority, TowerSnapshot } from '../sim/types';

function node<K extends keyof HTMLElementTagNameMap>(tag:K,cls:string,text=''){
  const el=document.createElement(tag);
  el.className=cls; el.textContent=text;
  return el;
}
function label(el:HTMLElement,text:string){
  if(el.textContent!==text) el.textContent=text;
}

export function tacticalTools(config:GameConfig,controls:GameControls){
  const spells=node('div','powers');
  const notice=node('div','threat');
  const tools=node('div','tower-tactics');
  const row=node('div','target-line');
  const priority=node('select','target-order');
  priority.setAttribute('aria-label','Ưu tiên mục tiêu');
  for(const [value,title] of Object.entries(priorities)){
    const option=node('option','',title);
    option.value=value;
    priority.append(option);
  }
  const total=node('span','damage-total');
  const lockedLane=node('span','locked-lane');
  const arrows={up:'↑',right:'→',down:'↓',left:'←'};
  row.append(total,priority,lockedLane);
  const delta=node('div','upgrade-delta');
  const choices=node('div','branch-options');
  const pick=node('div','branch-title','Chọn một nhánh miễn phí · Không thể đổi');
  const a=node('button','hud-btn'), b=node('button','hud-btn');
  a.type=b.type='button';
  choices.append(pick,a,b);
  tools.append(row,delta,choices);
  let selected:number|undefined;
  priority.onchange=()=>{if(selected!==undefined) controls.tactics?.({type:'SetPriority',towerId:selected,priority:priority.value as Priority});};
  for(const button of [a,b]) button.onclick=()=>{
    if(selected!==undefined) controls.tactics?.({type:'Specialize',towerId:selected,branch:button===a?'power':'reach'});
  };
  const icons={
    freeze:'<path d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4m10 12-1-4 4-1M4 13l4 1-1 4M17 6l-1 4 4 1"/>',
    surge:'<path fill="currentColor" d="M14 2 4 14h7l-1 8 10-13h-7z"/>',
    nuclear:'<g fill="currentColor" stroke="none"><circle cx="12" cy="12" r="2.5"/>'+[0,120,240].map(a=>'<path transform="rotate('+a+' 12 12)" d="M7 3.34a10 10 0 0 1 10 0l-3 5.2a4 4 0 0 0-4 0z"/>').join('')+'</g>'
  };
  const skills=(['freeze','surge','nuclear'] as const).map(key=>{
    const button=node('button','hud-btn '+key);
    button.type='button';
    button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">'+icons[key]+'</svg>';
    const title=node('span','skill-name',abilities[key].label);
    const timer=node('span','skill-timer');
    button.append(title,timer);
    button.setAttribute('aria-label',abilities[key].label);
    button.title=key==='nuclear'?'Chọn vùng bán kính 3 ô · Mất 60% máu tối đa, boss 15%, Bọ chớp miễn nhiễm · Hồi 90 giây':key==='freeze'?'Dừng quái trong 3 giây, trừ Bọ chớp · Hồi 35 giây':'+50% sát thương trực tiếp trong 6 giây · Hồi 45 giây';
    button.onclick=()=>key==='nuclear'
      ? controls.aimStrike?.(button.getAttribute('aria-pressed')!=='true')
      : controls.tactics?.({type:'UseAbility',ability:key});
    spells.append(button);
    return {key,button,timer};
  });
  function render(state:GameReadModel,tower?:TowerSnapshot){
    const s=state.snapshot;
    const locked=state.paused||s.phase==='won'||s.phase==='lost';
    tools.hidden=!tower;
    selected=tower?.id;
    if(tower){
      const type=tower.towerType;
      const levels=config.towers.find(t=>t.type===type)?.levels;
      const base=levels?.[tower.level-1]?.stats, next=tower.level===3?undefined:levels?.[tower.level]?.stats;
      label(total,'Tổng ST '+Math.round(tower.damageDealt??0).toLocaleString('vi-VN'));
      priority.hidden=type==='railgun';
      lockedLane.hidden=!tower.rail;
      if(tower.rail) label(lockedLane,arrows[tower.rail.direction]+' · '+(tower.rail.lane==='left'?'Làn trái':'Làn phải'));
      priority.disabled=locked;
      priority.options[3].hidden=!matchups[type].air;
      const order=tower.priority??defaultPriority(type);
      if(priority.value!==order) priority.value=order;
      if(base){
        const cur=specialize(matchStats(base,type,s),type,tower.branch);
        const change=(v:number,n?:number)=>String(+v.toFixed(2))+(n===undefined?'':'→'+Number(n.toFixed(2)));
        label(delta,'ST '+change(cur.damage,next && matchStats(next,type,s).damage)+' · Tầm '+change(effectiveRange(cur.range,s),next && effectiveRange(next.range,s))+
          ' · Hồi '+change(+(cur.cooldownTicks/30).toFixed(2),next?+(next.cooldownTicks/30).toFixed(2):undefined)+'s'
          +(tower.branch?' · '+branches[type][tower.branch==='power'?0:1]:''));
      }
      choices.hidden=tower.level!==4||!!tower.branch;
      label(a,branches[type][0]);label(b,branches[type][1]);
      a.disabled=b.disabled=locked;
    }
    for(const {key,button,timer} of skills){
      const ability=abilities[key], wait=Math.max(0,(s.abilities?.[key]??0)-s.tick);
      const active=wait-ability.recharge+ability.duration;
      button.disabled=locked||s.phase!=='combat'||wait>0;
      if(key==='nuclear') button.setAttribute('aria-pressed',String(!!state.aiming));
      button.classList.toggle('casting',active>0);
      label(timer,wait?Math.ceil((active>0?active:wait)/30)+'s':'');
      button.style.setProperty('--ready',(100-100*wait/ability.recharge).toFixed(1)+'%');
    }
    const activeBosses=s.enemies.filter(e=>e.boss);
    const wave=s.phase==='combat'?s.wave.current:s.wave.next;
    const entries=wave?config.waves[wave-1]?.spawns??[]:[];
    const upcoming=entries.slice(entries.length-(s.phase==='combat'?s.wave.pendingSpawns:entries.length)).find(e=>e.boss)?.boss;
    const warning=[];
    if(config.stage===5 && wave){
      if(s.phase==='intermission' && convoyLeg(wave)>convoyLeg(s.wave.current)) warning.push('Hang mới · Bố trí lại trụ');
      warning.push('Chặng '+(convoyLeg(wave)+1)+'/3 · '+(s.phase==='combat'?'Chặn quái trước xe cuối':'Bán trụ lúc nghỉ hoàn 100%'));
    }
    const gravity=wave?config.waves[wave-1]?.gravityTick:undefined;
    if(s.gravityTicks) warning.push('Trọng lực yếu · Quái mặt đất +25% tốc độ · '+Math.ceil(s.gravityTicks/30)+'s');
    else if(gravity!==undefined && (s.phase!=='combat'||s.wave.elapsedTicks<=gravity)){
      warning.push('Trọng lực yếu sau '+Math.ceil((gravity-(s.phase==='combat'?s.wave.elapsedTicks:0))/30)+'s · Quái mặt đất +25% tốc độ');
    }
    const storm=wave?config.waves[wave-1]?.stormTick:undefined;
    const stormName=config.stage===8?'Bão băng':'Bão cát';
    if(s.stormTicks) warning.push(stormName+' · Tầm −20% · '+Math.ceil(s.stormTicks/30)+'s');
    else if(storm!==undefined && (s.phase!=='combat'||s.wave.elapsedTicks<=storm)){
      const left=Math.ceil((storm-(s.phase==='combat'?s.wave.elapsedTicks:0))/30);
      warning.push(stormName+' sau '+left+'s'+(s.phase==='combat'?'':' giao chiến')+' · Tầm −20% trong 10s');
    }
    if(entries.some(e=>e.enemyType==='burrower') && (s.phase!=='combat'||s.enemies.some(e=>e.buried)))
      warning.push('Bọ đào hang · Canh điểm trồi lên');
    if(activeBosses.some(e=>e.boss==='guardian')) warning.push('Khiên đồng minh −45% sát thương');
    if(entries.some(e=>e.enemyType==='flash')) warning.push('⚡ Bọ chớp · Chỉ Gatling đánh trúng');
    for(const boss of activeBosses) if(boss.boss) warning.push(bosses[boss.boss].name+' · '+Math.ceil(boss.hp)+' HP'+((boss.boss==='lord'||boss.boss==='hunter')?' · Pha '+bossPhase(boss):''));
    if(upcoming) warning.push('BOSS · '+bosses[upcoming].name+' · '+bosses[upcoming].trait);
    if(s.phase!=='combat'){
      if(entries.some(e=>!e.boss&&e.enemyType==='wasp')) warning.push('Quái bay');
      if(entries.some(e=>!e.boss&&e.enemyType==='armored')) warning.push('Giáp nặng');
    }
    const strength=wave ? config.waves[wave-1] : undefined;
    if(!activeBosses.length && !upcoming && strength && (strength.healthScale??1)>1){
      const speed=Math.round(((strength.speedScale??1)-1)*100);
      warning.push('Máu ×'+Number(strength.healthScale!.toFixed(2)).toLocaleString('vi-VN')+
        (speed?' · Tốc độ '+(speed>0?'+':'')+speed+'%':''));
    }
    notice.hidden=warning.length===0;
    label(notice,warning.join('  /  '));
  }
  return {spells,notice,tools,render};
}
