import { surplusCost, type Progress } from '../app/progress';
import { defaultStars } from '../sim/rules';
import type { GameConfig } from '../sim/config';
import { decorateTower } from './icons';
import { getTowerName } from './strings';
import './upgrades.css';

export const stars=(n:number)=>'★'.repeat(n)+'☆'.repeat(3-n);

export function upgrades(progress:Progress,config:GameConfig,refresh:()=>void){
  const price=surplusCost.toLocaleString('vi-VN');
  const amount = config.rules?.stars.damagePercent ?? defaultStars.damagePercent;
  const dialog=document.createElement('dialog');
  dialog.className='upgrade-shop';
  dialog.setAttribute('aria-label','Nâng cấp vũ khí');
  dialog.innerHTML=`<header><strong>Nâng cấp vũ khí</strong><b aria-live="polite"></b></header>
    <p>Mỗi điểm cộng ${amount}% sát thương gốc ở mọi cấp trụ.</p>
    <p class="surplus"><span>Tiền dư</span> <b aria-live="polite"></b></p>
    <section></section><p class="credit-help"></p>
    <small></small><button class="hud-btn hud-btn-primary">Xong</button>`;
  const balance=dialog.querySelector('b')!;
  const wallet=dialog.querySelector('.surplus b')!;
  const note=dialog.querySelector('small')!;
  const done=dialog.querySelector('button')!;
  let showCredits=false;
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
    action.textContent='★ +'+amount+'%';
    button.replaceChildren(button.querySelector('svg')!,name,bonus,action);
    const buy=document.createElement('button');
    buy.type='button';
    buy.className='surplus-buy';
    buy.textContent=price+' → +1%';
    const row=document.createElement('div');
    row.append(button,buy);
    dialog.querySelector('section')!.append(row);
    function spent(){
      draw();
      refresh();
      if(button.disabled && buy.disabled) done.focus();
    }
    button.onclick=()=>{if(progress.upgrade(tower.type,amount))spent();};
    buy.onclick=()=>{if(progress.spendSurplus(tower.type))spent();};
    return ()=>{
      const percent=Number(progress.damagePercent(tower.type).toFixed(6));
      bonus.textContent='+'+percent+'%';
      button.disabled=!progress.points;
      buy.hidden=!showCredits;
      buy.disabled=progress.surplus<surplusCost;
      buy.setAttribute('aria-label',getTowerName(tower.type)+' · Tiền dư '+price+' → +1%');
      button.setAttribute('aria-label',getTowerName(tower.type)+' +'+percent+'% → +'+Number((percent+amount).toFixed(6))+'%');
    };
  });
  function draw(){
    balance.textContent='★ '+progress.points;
    wallet.textContent=String(progress.surplus);
    wallet.parentElement!.hidden=!showCredits;
    dialog.querySelector('.credit-help')!.textContent=showCredits?'Chỉ dùng tiền dư ngay sau lần thắng đầu tiên. Dùng '+price+' để tăng 1% sát thương gốc cho loại trụ đã chọn.':'Chơi lại chỉ nhận thêm điểm khi đạt nhiều sao hơn kỷ lục cũ.';
    if(!progress.saved) note.textContent='Không lưu được trên trình duyệt này.';
    for(const update of rows) update();
  }
  return {dialog,open(parent:HTMLElement,nextMatch:boolean,onFinish:()=>void){
    parent.append(dialog);
    finish=onFinish;
    showCredits=progress.surplus>0;
    note.textContent=nextMatch?'Áp dụng từ trận tiếp theo.':'';
    draw();
    dialog.showModal();
    done.focus();
  }};
}
