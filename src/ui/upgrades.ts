import type { Progress } from '../app/progress';
import { defaultStars } from '../sim/rules';
import type { GameConfig } from '../sim/config';
import { decorateTower } from './icons';
import { getTowerName } from './strings';
import './upgrades.css';

export const stars=(n:number)=>'★'.repeat(n)+'☆'.repeat(3-n);

export function upgrades(progress:Progress,config:GameConfig,refresh:()=>void){
  const amount = config.rules?.stars.damagePercent ?? defaultStars.damagePercent;
  const dialog=document.createElement('dialog');
  dialog.className='upgrade-shop';
  dialog.setAttribute('aria-label','Nâng cấp vũ khí');
  dialog.innerHTML=`<header><strong>Nâng cấp vũ khí</strong><b aria-live="polite"></b></header>
    <p>Mỗi điểm cộng ${amount}% sát thương gốc ở mọi cấp trụ.</p>
    <section></section><p>Thắng lại màn cũ để kiếm thêm điểm.</p>
    <small></small><button class="hud-btn hud-btn-primary">Xong</button>`;
  const balance=dialog.querySelector('b')!;
  const note=dialog.querySelector('small')!;
  const done=dialog.querySelector('button')!;
  let finish=()=>{};
  const close=()=>{dialog.close();dialog.remove();finish();};
  done.onclick=close;
  dialog.oncancel=e=>{e.preventDefault();close();};
  const rows=config.towers.map(tower=>{
    const button=document.createElement('button');
    button.type='button';
    decorateTower(button,tower,0);
    button.removeAttribute('aria-keyshortcuts');
    const name=button.querySelector('strong')!;
    const bonus=document.createElement('b');
    const action=document.createElement('span');
    action.textContent='+'+amount+'%';
    button.replaceChildren(button.querySelector('svg')!,name,bonus,action);
    button.onclick=()=>{
      if(!progress.upgrade(tower.type,amount)) return;
      draw();
      refresh();
      if(!progress.points) done.focus();
    };
    dialog.querySelector('section')!.append(button);
    return ()=>{
      const percent=Number(progress.damagePercent(tower.type).toFixed(6));
      bonus.textContent='+'+percent+'%';
      button.disabled=!progress.points;
      button.setAttribute('aria-label',getTowerName(tower.type)+' +'+percent+'% → +'+Number((percent+amount).toFixed(6))+'%');
    };
  });
  function draw(){
    balance.textContent='★ '+progress.points;
    if(!progress.saved) note.textContent='Không lưu được trên trình duyệt này.';
    for(const update of rows) update();
  }
  return {dialog,open(parent:HTMLElement,nextMatch:boolean,onFinish:()=>void){
    parent.append(dialog);
    finish=onFinish;
    note.textContent=nextMatch?'Áp dụng từ trận tiếp theo.':'';
    draw();
    dialog.showModal();
    done.focus();
  }};
}
