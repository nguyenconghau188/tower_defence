import {orbitalScene} from './orbit';
import {flightRadar,flightDiagram,flightScale} from './flightInstruments';
import {armory} from './armory';
import {configuredLevel} from '../data/balance';
import {balanceStore} from '../app/balance';
import {openBalance,settingsIcon} from './balance';
import {profiles,profileSave,stages,type Profile} from '../app/profiles';
import {languagePicker,localize} from './language';
import type {Music} from './music';
import './profiles.css';

export function showProfiles(load:()=>Promise<typeof import('../launch')>,onStart:(dispose:()=>void)=>void,music?:Music){
  const screen=document.createElement('main');
  screen.className='profile-home';
  screen.innerHTML=`<div class="profile-screen">
    ${orbitalScene}
    <div class="canopy">
      <div class="callsign">BÌNH MINH &nbsp; / &nbsp; 01</div>
      <h1>Tháp Phòng Thủ</h1>
      ${flightScale}
      <svg class="flight-mark" viewBox="0 0 230 68" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <path d="M0 34h70l8 8h13m48 0h13l8-8h70M115 0v15m-6 20 6-6 6 6M92 60h46"/>
        <circle cx="115" cy="34" r="24" stroke-dasharray="24 13.7" transform="rotate(17 115 34)"/>
      </svg>
      <div class="contact-alert" aria-hidden="true"><span>Cảnh báo</span></div>
    </div>
    <section>
    <header>
      <span class="instrument-id" aria-hidden="true">NAV <b>01</b></span>
      <h2>Chọn hồ sơ</h2>
    </header>
    <div class="scope"><button type="button" aria-pressed="true" aria-label="Quét radar" title="Bật hoặc tạm dừng quét radar">${flightRadar}</button></div>
    <div class="roster">
      <div class="crew"><div class="pilots"></div>
      <form><label>Tên chỉ huy<input maxlength="20" autocomplete="off" required></label><button>Tạo hồ sơ</button></form>
      </div>
      <div class="flight-actions">
      ${flightDiagram}
      <button class="enter" disabled>▶ PLAY</button>
      <button class="profile-guide" type="button" aria-haspopup="dialog">
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">
          <path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5"/>
        </svg>
        <span>Giới thiệu vũ khí</span>
      </button></div>
    </div>
    <div class="loading" hidden><b>Đang tải chiến trường</b><output>0%</output><progress max="100" value="0"></progress></div>
    <footer><span class="bus" aria-hidden="true">SYS <i></i></span>
      <small>Chỉ lưu trên trình duyệt này.</small><p role="alert"></p>
      <button class="balance-open" type="button" aria-haspopup="dialog" disabled>${settingsIcon}Quản trị</button>
    </footer>
  </section></div>`;
  const app=document.getElementById('app')!;
  app.inert=true;
  document.body.append(screen);
  screen.querySelector('header')!.append(languagePicker());
  const radar=screen.querySelector<HTMLButtonElement>('.scope button')!;
  radar.onclick=()=>radar.setAttribute('aria-pressed',String(radar.getAttribute('aria-pressed')!=='true'));
  let guide:ReturnType<typeof armory>|undefined;
  const manage=screen.querySelector<HTMLButtonElement>('.balance-open')!;
  if(import.meta.env.MODE==='store') manage.remove();
  music?.mount(screen.querySelector('.canopy')!,'profile');
  const stop=localize(screen);
  const list=screen.querySelector<HTMLElement>('.pilots')!;
  const roster=screen.querySelector<HTMLElement>('.roster')!;
  const loading=screen.querySelector<HTMLElement>('.loading')!;
  const error=screen.querySelector('p')!;
  const form=screen.querySelector('form')!;
  const input=form.querySelector('input')!;
  const play=screen.querySelector<HTMLButtonElement>('.enter')!;
  const failed='Không thể lưu hồ sơ. Hãy kiểm tra quyền lưu dữ liệu.';
  function init(){
    const store=profiles(localStorage);
    let active:Profile|undefined=store.selected;
    screen.querySelector<HTMLButtonElement>('.profile-guide')!.onclick=()=>{
      guide?.dispose();
      guide?.dialog.remove();
      guide=armory(configuredLevel(1,active?balanceStore(active.id).read().values:{}));
      screen.append(guide.dialog);
      guide.open(null,1,false);
    };
    if(import.meta.env.MODE!=='store') manage.onclick=()=>{
      if(active) openBalance(screen,active,()=>{error.textContent='Đã lưu cấu hình.';});
    };
    function select(p:Profile){
      active=p;
      manage.disabled=false;
      Array.from(list.children).forEach((el,i)=>{
        const selected=store.all[i]===p;
        el.setAttribute('aria-pressed',String(selected));
        if(selected) el.scrollIntoView?.({block:'nearest'});
      });
      play.disabled=false;
      input.value='';
      error.textContent='';
    }
    function add(p:Profile){
      const {progress,cleared}=profileSave(p.id);
      const card=document.createElement('button');
      card.innerHTML='<i></i><strong translate="no"></strong><small></small><b></b>';
      card.querySelector('i')!.textContent=String(list.children.length+1).padStart(2,'0');
      card.querySelector('strong')!.textContent=p.name;
      card.querySelector('small')!.textContent='Đã thắng '+cleared.size+'/'+stages.length+' · Điểm còn lại '+progress.points;
      card.querySelector('b')!.textContent='★ '+stages.reduce((sum,n)=>sum+progress.best(n),0);
      card.onclick=()=>select(p);
      list.append(card);
    }
    store.all.forEach(add);
    if(active) select(active);
    else input.focus();
    input.oninput=()=>{play.disabled=!active||!!input.value.trim();};
    form.onsubmit=e=>{
      e.preventDefault();
      try{
        const p=store.create(input.value);
        if(!p){error.textContent='Nhập tên khác để tạo hồ sơ.';input.select();return;}
        add(p);
        select(p);
        list.scrollTop=list.scrollHeight;
        play.focus();
      }catch{error.textContent=failed;}
    };
    play.onclick=async()=>{
      if(!active||play.disabled) return;

      try{store.select(active);}catch{error.textContent=failed;return;}
      play.disabled=manage.disabled=true;
      error.textContent='';
      roster.hidden=true;
      loading.hidden=false;
      const bar=loading.querySelector('progress')!;
      const label=loading.querySelector('output')!;
      const start=performance.now();
      let frame=0;
      function update(n:number){bar.value=n;label.textContent=n+'%';}
      const delay=new Promise<void>(resolve=>{
        function tick(){
          const elapsed=performance.now()-start;
          update(Math.min(99,Math.floor(elapsed/19)));
          if(elapsed>=1900) resolve();
          else frame=requestAnimationFrame(tick);
        }
        tick();
      });
      try{
        const [{launch}]=await Promise.all([load(),delay]);
        update(100);
        await new Promise(resolve=>setTimeout(resolve,100));
        app.inert=false;
        onStart(launch(active,music));
        guide?.dispose();
        stop();
        screen.remove();
      }catch(err){
        cancelAnimationFrame(frame);
        console.error(err);
        app.inert=true;
        error.textContent='Không tải được game. Hãy thử lại.';
        play.disabled=manage.disabled=false;
        roster.hidden=false;
        loading.hidden=true;
      }
    };
  }
  try{init();}catch{error.textContent=failed;}
}
