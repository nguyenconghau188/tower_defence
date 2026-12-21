import {createGameAudio} from './audio';
import {aim,alignGuns,drawGun,explosion,muzzleFlash,tracer,dust} from './rangeEffects';

const clamp=(x:number)=>Math.max(-1,Math.min(1,x));
export function viewOffset(yaw:number,pitch:number){
  return {x:-480*clamp(yaw/30),y:160*clamp(pitch/10)};
}

export function mountRange(screen:HTMLElement) {
  const get=<T extends HTMLElement=HTMLElement>(selector:string)=>screen.querySelector<T>(selector)!;
  const glass=get('.range-glass'), land=get('.range-land');
  const toggle=get<HTMLButtonElement>('.range-toggle');
  const score=get('.range-score'), ammo=get('.range-ammo');
  const guns=[get('.range-gun.left'),get('.range-gun.right')];
  alignGuns(guns);
  const canvas=get<HTMLCanvasElement>('.range-effects');
  const context=canvas.getContext('2d');
  if(!context){
    toggle.hidden=true;
    return {leave(){},dispose(){}};
  }
  const ctx=context;
  const audio=createGameAudio();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const abort=new AbortController(), options={signal:abort.signal};
  const targets=Array.from(screen.querySelectorAll<HTMLElement>('.runner')).map((el,i)=>{
    const y=[354,365,346][i];
    return {
      el, sprite:el.querySelector('svg')!, label:el.querySelector<HTMLElement>('.contact-tag')!,
      distance:el.querySelector('i')!, base:[2170,2010,2390][i], speed:[125,97,79][i],
      left:551+(y-350)*.13, right:1132-(y-350)*.12,
      x:0,y,velocity:0,wait:0,visible:false,row:0
    };
  });
  // One steady stream and one intermittent stream share the three creature models.
  let spare=targets[2];
  let intermittent=targets[0];
  const shots:{time:number,x:number,y:number,side:number,impact?:'hit'|'ground'}[]=[];
  const capacity=2400;
  let active=false,held=false,rounds=capacity,hits=0;
  let yaw=0,pitch=0,wantYaw=0,wantPitch=0;
  let last=performance.now(),frame=0,lastShot=-Infinity;
  const fired=[-Infinity,-Infinity];
  function stop(){held=false}
  function reset(){
    stop(); shots.length=0;
    yaw=pitch=wantYaw=wantPitch=0;
    lastShot=fired[0]=fired[1]=-Infinity;
    hits=0;rounds=capacity;
    screen.classList.remove('empty-mag');
    const direction=Math.random()<.5?1:-1;
    spare=targets[2];
    spare.visible=false;
    spare.el.hidden=true;
    spare.wait=Infinity;
    intermittent=targets[0];
    launchTarget(intermittent,direction,aim.x+190);
    launchTarget(targets[1],-direction,aim.x);
    score.textContent='0';ammo.textContent=String(capacity);
  }
  function change(on:boolean){
    active=on;
    reset();
    screen.classList.toggle('practicing',on);
    toggle.setAttribute('aria-pressed',String(on));
    if(on) audio.previewRange('select');
    else audio.silenceRange();
    if(!on) drawIdle();
  }
  toggle.addEventListener('click',()=>change(!active),options);
  function steer(e:PointerEvent){
    const r=glass.getBoundingClientRect();
    const w=Math.min(r.width,screen.clientWidth);
    wantYaw=30*clamp((e.clientX-r.left-r.width/2)/(.4*w));
    wantPitch=10*clamp((r.top+r.height*.38-e.clientY)/(r.height*.13));
  }
  glass.addEventListener('pointermove',e=>{if(active) steer(e)},options);
  glass.addEventListener('pointerdown',e=>{
    if(!active||e.button!==0) return;
    e.preventDefault();glass.setPointerCapture(e.pointerId);
    steer(e);held=true;fire(performance.now());
  },options);
  for(const event of ['pointerup','pointercancel','lostpointercapture']) glass.addEventListener(event,stop,options);
  window.addEventListener('blur',stop,options);
  window.addEventListener('keydown',e=>{
    if(!active) return;
    if(e.key==='Escape') change(false);
    if(e.code==='Space'&&e.target===toggle){e.preventDefault();held=true}
  },options);
  window.addEventListener('keyup',e=>{if(e.code==='Space')stop()},options);
  document.addEventListener('visibilitychange',()=>{stop();last=performance.now()},options);
  function fire(now:number){
    if(now-lastShot<75 || !rounds) return;
    const offset=viewOffset(yaw,pitch),side=rounds%2;
    fired[side]=lastShot=now;
    shots.push({time:now,side,x:aim.x-offset.x,y:aim.y-offset.y});
    ammo.textContent=String(--rounds);
    if(!rounds)screen.classList.add('empty-mag');
    audio.previewRange('gatling');
  }
  function launchTarget(t:typeof targets[number],direction:number,x?:number){
    t.velocity=direction*t.speed*(.86+Math.random()*.28);
    t.x=x??(direction>0?t.left:t.right);
    t.wait=0;
    t.sprite.style.transform=direction>0?'':'scaleX(-1)';
  }

  function respawn(t:typeof targets[number]){
    t.visible=false;
    t.el.hidden=true;
    t.wait=Infinity;
    const occasional=t===intermittent;
    if(occasional)intermittent=spare;
    spare.wait=occasional?3.5+Math.random()*2:.18+Math.random()*.2;
    spare=t;
  }

  function advanceTargets(dt:number){
    let contacts=0;
    for(const t of targets){
      if(t===spare)continue;
      if(t.wait>0){
        t.wait-=dt;
        if(t.wait>0)continue;
        // Prefer a clear entrance when another target is still emerging.
        const busy=(edge:number)=>targets.some(other=>other.visible&&Math.abs(other.x-edge)<70);
        const leftBusy=busy(t.left),rightBusy=busy(t.right);
        const fromLeft=leftBusy===rightBusy?Math.random()<.5:!leftBusy;
        launchTarget(t,fromLeft?1:-1);
      }
      t.x+=t.velocity*dt;
      if(t.x<t.left||t.x>t.right){
        respawn(t);
        continue;
      }
      t.visible=true;
      t.el.hidden=false;
      // Keep the type and range legible when opposite patrols cross.
      let row=0;
      for(const other of targets){
        if(other===t)break;
        if(other.visible&&Math.abs(t.x-other.x)<172)row=Math.max(row,other.row+1);
      }
      if(row!==t.row){
        t.row=row;
        t.label.style.setProperty('--row',String(row));
      }
      const edge=Math.min(t.x-t.left,t.right-t.x);
      const cut=Math.max(0,50-5*edge);
      const entering=(t.x<aim.x)===(t.velocity>0);
      t.sprite.style.clipPath=cut ? (entering?'inset(0 0 0 '+cut+'%)':'inset(0 '+cut+'% 0 0)') : '';
      contacts++;
      t.el.style.left=t.x/16.72+'%';
      t.el.style.top=t.y/9.41+'%';
      const range=String(Math.round(Math.hypot(t.base,(t.x-aim.x)*1.35)));
      if(range!==t.distance.textContent)t.distance.textContent=range;
    }
    screen.classList.toggle('detected',contacts>0);
  }
  function render(now:number){
    const dt=Math.min(.06,Math.max(0,(now-last)/1000));
    last=now;
    const follow=1-Math.exp(-dt*13);
    yaw+=(wantYaw-yaw)*follow;pitch+=(wantPitch-pitch)*follow;
    const offset=viewOffset(yaw,pitch);
    land.style.transform='translate('+offset.x/16.72+'%,'+offset.y/9.41+'%)';
    advanceTargets(active||!reduced.matches?dt:0);
    if(held) fire(now);
    if(!active) return;
    ctx.clearRect(0,0,1672,941);
    const tips=fired.map((at,i)=>drawGun(guns[i],i?1:-1,now-at));
    for(let i=shots.length-1;i>=0;i--){
      const s=shots[i],age=now-s.time,tip=tips[s.side];
      const x=s.x+offset.x,y=s.y+offset.y;
      const near=Math.min(1,Math.max(0,(s.y-aim.y)/150));
      const travel=155-near*48;
      if(age<84)muzzleFlash(ctx,tip,age/84);
      if(age<travel){
        tracer(ctx,tip,x,y,age/travel);
      }else{
        if(!s.impact){
          const hit=targets.find(t=>t.visible&&Math.abs(t.x-s.x)<22&&Math.abs(t.y-s.y)<15);
          if(hit){
            s.impact='hit';
            respawn(hit);
            score.textContent=String(++hits);
            audio.previewRange('blast');
          }else if(s.y>=aim.y-5){
            s.impact='ground';
            if(near>.15)audio.previewRange('hit');
          }else {shots.splice(i,1);continue}
        }
        const t=(age-travel)/(s.impact==='hit'?500:650);
        if(t>=1)shots.splice(i,1);
        else if(s.impact==='hit')explosion(ctx,x,y,t);
        else dust(ctx,x,y,t,.35+near*1.2,s.time);
      }
    }
  }
  function drawIdle(){
    ctx.clearRect(0,0,1672,941);
    for(const gun of guns)gun.style.transform='';
  }
  function loop(now:number){render(now);frame=requestAnimationFrame(loop)}
  reset();drawIdle();loop(last);
  return {
    leave(){if(active)change(false)},
    dispose(){cancelAnimationFrame(frame);abort.abort();audio.dispose()}
  };
}
