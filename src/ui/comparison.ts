import type { GameConfig } from '../sim/config';
import type { TowerType } from '../sim/types';
import { bonusPercent,matchups,penaltyPercent } from '../sim/matchups';
import { getTowerName,getEnemyName,getTowerRole } from './strings';

export function counterHint(type:TowerType){
  const r=matchups[type];
  return 'Mạnh với '+r.strong.map(getEnemyName).join(', ')+'. Yếu với '+r.weak.map(getEnemyName).join(', ')+'.';
}

export function towerComparison(config:GameConfig){
  const dialog=document.createElement('dialog');
  dialog.className='counter-guide';
  dialog.setAttribute('aria-label','So sánh trụ');
  dialog.innerHTML=`<header><h2>So sánh trụ</h2><button type="button" class="hud-btn">Đóng ✕</button></header>
    <p>Hệ số áp dụng sau khi tính giáp. Bọ chớp né mọi trụ trừ Gatling. Boss theo hệ của loài gốc.</p>
    <div class="counter-scroll"><table>
    <thead><tr><th>Trụ · Đợt mở</th><th>Chức năng</th><th>Mạnh +${bonusPercent}%</th><th>Yếu −${penaltyPercent}%</th><th>Đánh bay</th></tr></thead>
    <tbody></tbody></table></div>
    <footer>⚡ Chỉ Gatling đánh trúng Bọ chớp. Chúng miễn làm chậm và đóng băng. Xe tăng đánh lan nhưng có thể bắn trượt quái nhanh. Đặt trụ băng gần khúc cua để giữ chúng trong tầm lâu hơn.</footer>`;
  const body=dialog.querySelector('tbody')!;
  for(const tower of [...config.towers].sort((a,b)=>a.unlockWave-b.unlockWave)){
    const {type,unlockWave,levels}=tower,r=matchups[type];
    const row=body.insertRow();
    const name=row.insertCell();
    name.textContent=getTowerName(type);
    const cost=document.createElement('small');
    cost.textContent=levels[0].cost+' tiền · Đợt '+unlockWave;
    name.append(cost);
    row.insertCell().textContent=getTowerRole(type,levels[0].stats);
    for(const types of [r.strong,r.weak]){
      const cell=row.insertCell();
      for(const kind of types){
        const item=document.createElement('div');
        item.textContent=getEnemyName(kind);
        cell.append(item);
      }
    }
    row.insertCell().textContent=r.air?'Có':'Không';
  }
  dialog.querySelector('button')!.onclick=()=>dialog.close();
  return dialog;
}
