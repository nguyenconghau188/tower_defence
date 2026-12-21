import {unlockStage} from '../data/roster';
import {createGameAudio} from './audio';
import type {GameConfig} from '../sim/config';
import type {TowerType,Level} from '../sim/types';
import {matchups} from '../sim/matchups';
import {getTowerName,getTowerRole,getEnemyName} from './strings';
import {decorateTower} from './icons';
import {languagePicker} from './language';
import type {towerPreview} from '../view/towerPreview';
import './armory.css';

const advice:Record<TowerType,string>={
  gatling:'Đặt gần cửa ra của quái. Giữ lại ít nhất một Gatling để bắt Bọ chớp.',
  tank:'Chừa khoảng trống 2×2 gần đoạn đường hẹp để một phát trúng nhiều con.',
  missile:'Đặt sát nơi đường bay cắt đường bộ để trụ có thể bảo vệ cả hai tuyến.',
  pulse:'Đặt ở đầu khúc cua, ngay trước cụm trụ gây sát thương. Bọ chớp miễn làm chậm.',
  flame:'Đặt sát mép đường, cạnh trụ băng để đàn quái ở trong lửa lâu hơn.',
  railgun:'Đặt sát khúc cua để đánh nhiều quái trong tầm ngắn.',
  lance:'Đặt ở cuối đoạn thẳng để một phát xuyên cả hàng quái.',
  laser:'Đặt sát đường bay. Giữ ưu tiên trên không để khóa Ong chúa trước đàn ong con.'
};

export function armory(config:GameConfig,pause?:(value:boolean)=>void){
  const dialog=document.createElement('dialog');
  dialog.className='armory';
  dialog.setAttribute('aria-label','Giới thiệu vũ khí');
  dialog.innerHTML=`<header><h2>Giới thiệu vũ khí</h2><button class="hud-btn" type="button">Đóng ✕</button></header>
    <div class="armory-body"><nav aria-label="Chọn trụ"></nav>
    <section class="armory-preview"><canvas aria-label="Mô hình 3D"></canvas>
      <small>Kéo để xoay</small><div class="armory-levels"></div></section>
    <article aria-live="polite"><h3></h3><div class="armory-meta"></div>
      <p></p><dl><dt>Mạnh với</dt><dd></dd><dt>Yếu với</dt><dd></dd></dl>
      <aside><strong>Mẹo đặt trụ</strong><div></div></aside></article></div>`;
  const close=dialog.querySelector('header button') as HTMLButtonElement;
  close.before(languagePicker(true));
  const canvas=dialog.querySelector('canvas')!;
  const hint=dialog.querySelector('small')!;
  const menu=dialog.querySelector('nav')!;
  const towers=[...config.towers].sort((a,b)=>a.unlockWave-b.unlockWave);
  let current=towers[0],level:Level=1,resume=false,disposed=false;
  let preview:ReturnType<typeof towerPreview>|undefined;
  const choices=towers.map((tower,index)=>{
    const button=document.createElement('button');
    button.type='button';
    decorateTower(button,tower,index+1);
    button.removeAttribute('aria-keyshortcuts');
    button.replaceChildren(button.querySelector('svg')!,button.querySelector('strong')!);
    button.onclick=()=>{current=tower;render();};
    menu.append(button);
    return button;
  });
  const levels=towers[0].levels.map(({level:n})=>{
    const button=document.createElement('button');
    button.textContent=n===4?'Siêu vũ khí':'Cấp '+n;
    button.type='button';
    button.onclick=()=>{level=n;render();};
    dialog.querySelector('.armory-levels')!.append(button);
    return button;
  });
  let sound:ReturnType<typeof createGameAudio>|undefined;
  function stopPreviewSound(){
    sound?.dispose();
    sound=undefined;
  }
  function render(){
    stopPreviewSound();
    if(current.type==='railgun' && typeof WebGLRenderingContext!=='undefined'){
      sound=createGameAudio();
      sound.previewElectric();
    }
    const {type,unlockWave}=current;
    const rule=matchups[type],stats=current.levels[level-1].stats;
    choices.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(towers[i]===current)));
    levels.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i+1===level)));
    dialog.querySelector('h3')!.textContent=getTowerName(type);
    dialog.querySelector('.armory-meta')!.textContent='Màn '+String(unlockStage[type]).padStart(2,'0')+' · Đợt '+unlockWave+' · '+current.levels[0].cost+' tiền · Tầm '+Number(stats.range.toFixed(2))+' ô';
    dialog.querySelector('article p')!.textContent=getTowerRole(type,stats);
    dialog.querySelectorAll('dd').forEach((el,i)=>{
      el.textContent=(i===0?rule.strong:rule.weak).map(getEnemyName).join(', ');
    });
    dialog.querySelector('aside div')!.textContent=advice[type];
    preview?.show(current,level);
  }
  function release(){
    stopPreviewSound();
    preview?.dispose();
    preview=undefined;
    if(resume && !disposed) pause?.(false);
    resume=false;
  }
  close.onclick=()=>dialog.close();
  dialog.onclose=release;
  return {dialog,open(type:TowerType|null,initial:Level,paused:boolean){
    if(disposed||dialog.open) return;
    current=towers.find(t=>t.type===type)??towers[0];
    level=initial;
    resume=!paused;
    if(resume) pause?.(true);
    render();
    dialog.showModal();
    close.focus();
    hint.textContent='Kéo để xoay';
    if(typeof WebGLRenderingContext==='undefined') {hint.textContent='Không thể hiển thị 3D';return;}
    void import('../view/towerPreview').then(({towerPreview})=>{
      if(!dialog.open||disposed||preview) return;
      preview=towerPreview(canvas,()=>sound?.previewElectric());
      preview.show(current,level);
    }).catch(()=>{stopPreviewSound();hint.textContent='Không thể hiển thị 3D';});
  },dispose(){disposed=true;release();}};
}
