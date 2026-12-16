import {convoyLeg} from '../sim/convoy';
import { matchups } from '../sim/matchups';
import {effectiveRange} from '../sim/canyon';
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
  row.append(total,priority);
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
  const skills=(['freeze','surge'] as const).map(key=>{
    const button=node('button','hud-btn '+key);
    button.type='button';
    button.title=key==='freeze'?'Dừng quái trong 3 giây, trừ Bọ chớp · Hồi 35 giây':'+50% sát thương trực tiếp trong 6 giây · Hồi 45 giây';
    button.onclick=()=>controls.tactics?.({type:'UseAbility',ability:key});
    spells.append(button);
    return {key,button};
  });
  function render(state:GameReadModel,tower?:TowerSnapshot){
    const s=state.snapshot;
    const locked=state.paused||s.phase==='won'||s.phase==='lost';
    tools.hidden=!tower;
    selected=tower?.id;
    if(tower){
      const type=tower.towerType;
      const levels=config.towers.find(t=>t.type===type)?.levels;
      const base=levels?.[tower.level-1]?.stats, next=levels?.[tower.level]?.stats;
      label(total,'Tổng ST '+Math.round(tower.damageDealt??0).toLocaleString('vi-VN'));
      priority.hidden=false;
      priority.disabled=locked;
      priority.options[3].hidden=!matchups[type].air;
      const order=tower.priority??(type==='missile'?'air':'first');
      if(priority.value!==order) priority.value=order;
      if(base){
        const cur=specialize(base,type,tower.branch);
        const change=(v:number,n?:number)=>String(+v.toFixed(2))+(n===undefined?'':'→'+Number(n.toFixed(2)));
        label(delta,'ST '+change(cur.damage,next?.damage)+' · Tầm '+change(effectiveRange(cur.range,s),next && effectiveRange(next.range,s))+
          ' · Hồi '+change(+(cur.cooldownTicks/30).toFixed(2),next?+(next.cooldownTicks/30).toFixed(2):undefined)+'s'
          +(tower.branch?' · '+branches[type][tower.branch==='power'?0:1]:''));
      }
      choices.hidden=tower.level!==3||!!tower.branch;
      label(a,branches[type][0]);label(b,branches[type][1]);
      a.disabled=b.disabled=locked;
    }
    for(const {key,button} of skills){
      const ability=abilities[key], wait=Math.max(0,(s.abilities?.[key]??0)-s.tick);
      const active=wait-ability.recharge+ability.duration;
      button.disabled=locked||s.phase!=='combat'||wait>0;
      button.classList.toggle('casting',active>0);
      label(button,ability.label+(wait?' '+Math.ceil((active>0?active:wait)/30)+'s':''));
    }
    const boss=s.enemies.find(e=>e.boss);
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
    if(s.stormTicks) warning.push('Bão cát · Tầm −20% · '+Math.ceil(s.stormTicks/30)+'s');
    else if(storm!==undefined && (s.phase!=='combat'||s.wave.elapsedTicks<=storm)){
      const left=Math.ceil((storm-(s.phase==='combat'?s.wave.elapsedTicks:0))/30);
      warning.push('Bão cát sau '+left+'s'+(s.phase==='combat'?'':' giao chiến')+' · Tầm −20% trong 10s');
    }
    if(entries.some(e=>e.enemyType==='burrower') && (s.phase!=='combat'||s.enemies.some(e=>e.buried)))
      warning.push('Bọ đào hang · Canh điểm trồi lên');
    if(boss?.boss==='guardian') warning.push('Khiên đồng minh −45% sát thương');
    if(entries.some(e=>e.enemyType==='flash')) warning.push('⚡ Bọ chớp · Chỉ Gatling đánh trúng');
    if(boss?.boss) warning.push(bosses[boss.boss].name+' · '+Math.ceil(boss.hp)+' HP'+((boss.boss==='lord'||boss.boss==='hunter')?' · Pha '+bossPhase(boss):''));
    else if(upcoming) warning.push('BOSS · '+bosses[upcoming].name+' · '+bosses[upcoming].trait);
    if(s.phase!=='combat'){
      if(entries.some(e=>!e.boss&&e.enemyType==='wasp')) warning.push('Quái bay');
      if(entries.some(e=>!e.boss&&e.enemyType==='armored')) warning.push('Giáp nặng');
    }
    const strength=wave ? config.waves[wave-1] : undefined;
    if(!boss && !upcoming && strength && (strength.healthScale??1)>1){
      const speed=Math.round(((strength.speedScale??1)-1)*100);
      warning.push('Máu ×'+Number(strength.healthScale!.toFixed(2)).toLocaleString('vi-VN')+
        (speed?' · Tốc độ '+(speed>0?'+':'')+speed+'%':''));
    }
    notice.hidden=warning.length===0;
    label(notice,warning.join('  /  '));
  }
  return {spells,notice,tools,render};
}
