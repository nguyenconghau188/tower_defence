import {blastShift,burstTicks,drawBurst} from './nuclearBurst';
import type {rocketExhaust} from './exhaust';
import {convoy,convoyLeg} from '../sim/convoy';
import {shieldRadius,tunnel} from '../sim/canyon';
import { isCampaign } from '../sim/config';
import { createPath, flightPath } from '../sim/path';
import { Matrix,Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import type { GameConfig } from '../sim/config';
import type { SimEvent,SimSnapshot,VecXZ } from '../sim/types';
import { abilities } from '../sim/tactics';

type Pop={tick:number;pos:VecXZ;kind:'blast'|'build'|'upgrade'|'money';value:number;air:boolean};
export function fieldEffects(scene:Scene,config:GameConfig,exhaust?:ReturnType<typeof rocketExhaust>) {
  const canvas=scene.getEngine().getRenderingCanvas();
  if(!canvas?.parentElement || !isCampaign(config)) return;
  const layer=canvas.ownerDocument.createElement('canvas');
  layer.setAttribute('aria-hidden','true');
  layer.style.cssText='position:absolute;pointer-events:none';
  const c=layer.getContext('2d');
  if(!c) return;
  canvas.after(layer);
  const motion=canvas.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)');
  let shift='';
  function shake(next:string){
    if(next===shift) return;
    canvas!.style.translate=layer.style.translate=shift=next;
  }
  // Cache soft edges once instead of allocating a gradient per puff per frame.
  const smoke=canvas.ownerDocument.createElement('canvas');
  smoke.width=smoke.height=32;
  const brush=smoke.getContext('2d');
  if(brush){
    const falloff=brush.createRadialGradient(16,16,0,16,16,16);
    falloff.addColorStop(0,'#f1f6ffbc');
    falloff.addColorStop(.44,'#c5d4ea73');
    falloff.addColorStop(1,'#8493a900');
    brush.fillStyle=falloff;
    brush.fillRect(0,0,32,32);
  }
  const pops:Pop[]=[];
  const grid=config.grid;
  const escort=config.stage===5?createPath(config.path,config.bendRadius):null;
  let lastHit=-100;
  const air=flightPath(config);
  const roads=config.secondaryPath?[config.path,config.secondaryPath]:[config.path];
  const tunnels=config.enemies.some(e=>e.type==='burrower')?roads.map(points=>
    createPath(points,config.bendRadius,config.bottlenecks)):[];
  const markers=air?[.19,.5,.81].map(t=>air.sample(air.length*t)):[];
  let trail:Path2D|undefined,projection='';

  const identity=Matrix.Identity();
  const point=new Vector3();
  let layout='';
  function draw(s:SimSnapshot,previous:SimSnapshot,time:number,alpha:number,events:readonly SimEvent[],aim?:VecXZ){
    const w=canvas!.clientWidth,h=canvas!.clientHeight;
    if(!w||!h||!scene.activeCamera) return;
    const key=[canvas!.offsetLeft,canvas!.offsetTop,w,h].join('/');
    if(key!==layout){
      layout=key;
      const ratio=Math.min(2,window.devicePixelRatio||1);
      layer.width=w*ratio;layer.height=h*ratio;
      Object.assign(layer.style,{width:w+'px',height:h+'px',left:canvas!.offsetLeft+'px',top:canvas!.offsetTop+'px'});
      c!.setTransform(ratio,0,0,ratio,0,0);
    }
    const ctx=c!;
    ctx.clearRect(0,0,w,h);
    const viewport=scene.activeCamera.viewport.toGlobal(w,h);
    const matrix=scene.getTransformMatrix();
    const project=(x:number,z:number,y:number)=>Vector3.Project(point.set(x,y,z),identity,matrix,viewport);
    const unit=w/((scene.activeCamera.orthoRight??1)*2);
    const circle=(x:number,y:number,r:number,col:string)=>{
      ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    };
    const elapsed=(k:keyof typeof abilities)=>time-(s.abilities?.[k]??0)+abilities[k].recharge;
    const age=elapsed('nuclear');
    const reduced=motion?.matches??false;
    const strike=age>=0 && age<burstTicks?s.strikeCenter:undefined;
    shake(strike?blastShift(age,unit,reduced):'');
    const center=aim??strike;
    if(center){
      const p=project(center.x,center.z,.12);
      const reach=abilities.nuclear.radius;
      const a=project(center.x+reach,center.z,.12), b=project(center.x,center.z+reach,.12);
      if(aim){
        ctx.save();
        ctx.transform(a.x-p.x,a.y-p.y,b.x-p.x,b.y-p.y,p.x,p.y);
        ctx.lineWidth=2/(unit*reach);
        ctx.strokeStyle='#ffd49c';
        circle(0,0,1,'#ff532c42');ctx.stroke();
        ctx.beginPath();ctx.moveTo(-.15,0);ctx.lineTo(.15,0);ctx.moveTo(0,-.15);ctx.lineTo(0,.15);ctx.stroke();
        ctx.restore();
      }else drawBurst(ctx,age,p,a,b,unit*reach,reduced);
    }
    const frozen=elapsed('freeze')<abilities.freeze.duration;
    const boosted=elapsed('surge')<abilities.surge.duration;
    if(s.gravityTicks){
      ctx.save();
      const strength=Math.min(1,s.gravityTicks/20,(301-s.gravityTicks)/20);
      const rim=ctx.createLinearGradient(0,0,0,h);
      rim.addColorStop(0,'#a958ff70');rim.addColorStop(.32,'#984fff00');
      rim.addColorStop(.68,'#984fff00');rim.addColorStop(1,'#ab68ff70');
      ctx.globalAlpha=strength;ctx.fillStyle=rim;ctx.fillRect(0,0,w,h);
      for(let i=0;i<82;i++){
        const phase=(time*.014+i*.618)%1;
        const p=project((i*5.531)%grid.width,(i*7.279)%grid.depth,phase*2);
        ctx.globalAlpha=strength*Math.sin(Math.PI*phase)*.73;
        circle(p.x,p.y,1+i%3*.48,'#ecd1ff');
      }
      ctx.restore();
    }
    if(s.stormTicks){
      ctx.save();
      ctx.globalAlpha=Math.min(1,s.stormTicks/18,(301-s.stormTicks)/18);
      const haze=ctx.createLinearGradient(0,0,0,h);
      const ice=config.stage===8;
      const tint=ice?'#86dfff':'#f09836';
      haze.addColorStop(0,tint+'00');haze.addColorStop(.2,tint+'2d');
      haze.addColorStop(.8,tint+'2d');haze.addColorStop(1,tint+'00');
      ctx.fillStyle=haze;
      ctx.fillRect(0,0,w,h);
      for(let i=0;i<145;i++){
        const x=((time*(4+i%7)+i*183.31)%(w+200))-100;
        const y=(i*127.73+time*.85)%h;
        ctx.strokeStyle=ice?(i%2?'#d8ffff73':'#91ccff54'):i%2?'#ffca7540':'#cc803d38';
        ctx.lineWidth=1+i%3;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+10+8*(i%9),y+6);ctx.stroke();
      }
      ctx.restore();
    }
    if(escort && s.convoyRear!==undefined){
      const leg=convoyLeg(s.phase==='combat'?s.wave.current:s.wave.next??s.wave.current);
      const start=convoy.entries[leg];
      const pointAt=(d:number,y=.1)=>{
        const p=escort.sample(d).position;
        return project(p.x,p.z,y);
      };
      const rear=s.convoyRear;
      const gate=pointAt(start);
      ctx.save();
      if(s.phase!=='combat'){
        ctx.lineWidth=unit*.87;
        ctx.strokeStyle='#ff993532';
        ctx.beginPath();
        for(let d=start+.8;d<rear-.75;d+=.17){
          const p=pointAt(d);
          ctx.lineTo(p.x,p.y);
        }
        ctx.stroke();
      }
      ctx.strokeStyle='#ff513d';
      ctx.lineWidth=2;
      ctx.beginPath();ctx.ellipse(gate.x,gate.y,unit*.92,unit*.69,0,0,Math.PI*2);ctx.stroke();
      if(s.baseDurability<previous.baseDurability || events.some(e=>e.type==='EnemyEscaped')) lastHit=time;
      const hit=time-lastHit<12;
      const tail=pointAt(rear,1.44);
      const bar=unit*1.9;
      ctx.fillStyle='#081321';ctx.fillRect(tail.x-bar/2-2,tail.y-4,bar+4,8);
      ctx.fillStyle=hit?'#ff594b':'#45f6cf';ctx.fillRect(tail.x-bar/2,tail.y-2,bar*s.baseDurability/config.baseDurability,4);
      if(hit){
        const target=pointAt(rear,.35);
        circle(target.x,target.y,unit*.88,'#ff5e475e');
      }
      ctx.restore();
    }else if(config.stage===4){
      const gate=config.secondaryPath![0];
      const breaker=s.enemies.find(e=>e.boss==='breaker');
      const age=breaker?.born===undefined?Infinity:time-breaker.born;
      const p=project(gate.x,gate.z,.95);
      if(age>=0 && age<24){
        const t=age/24;
        ctx.save();
        ctx.globalAlpha=1-t;
        circle(p.x,p.y,unit*(1-t),'#ffb44899');
        for(let i=0;i<32;i++){
          const a=i*2.4,r=unit*t*(1.3+i%5*.55);
          circle(p.x-r*Math.abs(Math.cos(a)),p.y+r*Math.sin(a)+unit*t*t,unit*.052,i%2?'#ff8f41':'#fff2a7');
        }
        ctx.restore();
      }
      for(const door of [config.path[0],gate]){
        const lamp=project(door.x,door.z,1.52);
        const glow=ctx.createRadialGradient(lamp.x,lamp.y,0,lamp.x,lamp.y,unit);
        glow.addColorStop(0,'#ff3423a8');glow.addColorStop(1,'#ff321800');
        ctx.globalAlpha=s.phase==='combat'?.65+.35*Math.sin(time*.22):.46;
        ctx.fillStyle=glow;ctx.fillRect(lamp.x-unit,lamp.y-unit,unit*2,unit*2);
      }
    }else for(let i=0;i<55;i++){
      const x=(i*8.427+time*.011*(1+i%4*.15))%grid.width;
      const z=(i*5.541)%grid.depth;
      const p=project(grid.origin.x+x,grid.origin.z+z,.11+.085*Math.sin(i+time*.045));
      ctx.globalAlpha=.23*Math.min(1,x,grid.width-x);
      circle(p.x,p.y,.6+i%3*.35,config.stage===3?'#e6d6ff':'#ffbf80');
    }
    ctx.globalAlpha=1;
    if(air){
      // Cache projected geometry until the viewport or camera changes.
      const viewKey=key+'/'+matrix.updateFlag;
      if(!trail || projection!==viewKey){
        projection=viewKey;
        trail=new Path2D();
        for(let i=0;i<=96;i++){
          const {x,z}=air.sample(air.length*i/96).position;
          const p=project(x,z,1.2);
          if(!i) trail.moveTo(p.x,p.y); else trail.lineTo(p.x,p.y);
        }
      }
      const wave=s.phase==='combat'?s.wave.current:s.wave.next;
      const imminent=wave && config.waves[wave-1]?.spawns.some(e=>e.enemyType==='wasp');
      ctx.save();
      ctx.globalAlpha=imminent ? .94 : .66;
      ctx.lineCap='round';
      ctx.setLineDash([7,7]);
      ctx.strokeStyle='#2b1834';ctx.lineWidth=3.6;ctx.stroke(trail);
      ctx.strokeStyle='#ffdf79';ctx.lineWidth=1.9;ctx.stroke(trail);
      ctx.setLineDash([]);
      for(const {position:p,direction:v} of markers){
        const a=project(p.x,p.z,1.2), b=project(p.x+v.x,p.z+v.z,1.2);
        ctx.save();
        ctx.translate(a.x,a.y);ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x));
        ctx.beginPath();ctx.moveTo(7,0);ctx.lineTo(-5,-5);ctx.lineTo(-2,0);ctx.lineTo(-5,5);ctx.closePath();
        ctx.lineWidth=1.6;ctx.strokeStyle='#302036';ctx.stroke();ctx.fillStyle='#ffdf79';ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    if(boosted) for(const t of s.towers){
      const p=project(t.position.x,t.position.z,.13);
      ctx.strokeStyle='#ffc64a';ctx.lineWidth=1.8;ctx.beginPath();
      ctx.ellipse(p.x,p.y,unit*.47,unit*.33,0,time*.12,time*.12+4.7);ctx.stroke();
    }
    const guardian=s.enemies.find(e=>e.boss==='guardian');
    if(guardian){
      ctx.save();ctx.beginPath();
      for(let i=0;i<=64;i++){
        const a=i*Math.PI/32;
        const p=project(guardian.position.x+Math.cos(a)*shieldRadius,guardian.position.z+Math.sin(a)*shieldRadius,.08);
        if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);
      }
      ctx.fillStyle='#459cff26';ctx.fill();ctx.strokeStyle='#82dfff';ctx.lineWidth=1.8;ctx.stroke();
      ctx.restore();
    }
    for(const [index,route] of tunnels.entries()){
      const digging=s.enemies.some(e=>e.buried && Number(!!e.secondary)===index);
      if(!digging && config.stage!==7) continue;
      const exit=route.sample(tunnel[1]).position,p=project(exit.x,exit.z,.15);
      ctx.save();
      if(!digging) ctx.setLineDash([5,3]);
      ctx.strokeStyle='#ffbd47';ctx.lineWidth=2.5;ctx.beginPath();
      ctx.ellipse(p.x,p.y,unit*.61,unit*.44,0,0,Math.PI*2);ctx.stroke();
      ctx.restore();
      if(digging) circle(p.x,p.y,unit*(.18+.07*Math.sin(time*.35)),'#ffb540cc');
    }
    if(exhaust){
      ctx.save();
      for(const puff of exhaust.samples){
        const age=Math.max(0,(time-puff.born)/exhaust.life);
        if(age>=1) continue;
        const {x,y,z}=puff.pos;
        const p=project(x+.07*age*Math.sin(puff.born*.65),z,y+age*.28);
        const r=unit*(.093+.19*age);
        ctx.globalAlpha=(1-age)**1.65;
        ctx.drawImage(smoke,p.x-r,p.y-r,r*2,r*2);
        if(age<.08) circle(p.x,p.y,r*.44,'#ffdf9fbd');
      }
      ctx.restore();
    }
    const old=new Map(previous.enemies.map(e=>[e.id,e]));
    for(const e of s.enemies){
      if(!e.buried && !e.shielded && !frozen && !e.boss && e.enemyType!=='flash' && e.hp>=e.maxHp) continue;
      const last=old.get(e.id)?.position??e.position;
      const x=last.x+(e.position.x-last.x)*alpha,z=last.z+(e.position.z-last.z)*alpha;
      if(e.buried){
        const p=project(x,z,.09);
        for(let i=0;i<9;i++){
          const a=i*2.4+time*.07;
          circle(p.x+Math.sin(a)*unit*.25,p.y+Math.cos(a)*unit*.14,unit*(.06+i%3*.029),i%2?'#efaa58ba':'#70341dd9');
        }
        continue;
      }
      if(e.shielded){
        const p=project(x,z,e.enemyType==='wasp'?1.2:.38);
        circle(p.x,p.y,unit*.45,'#4dbeff42');ctx.strokeStyle='#98eaff';ctx.lineWidth=1.3;ctx.stroke();
      }
      if(e.enemyType==='flash'){
        // Short paired sparks behind the carapace, visible even at 2× speed.
        const {x:dx,z:dz}=e.direction;
        for(const side of [-.1,.1]){
          for(let i=0;i<5;i++){
            const distance=.23+i*.115;
            const p=project(x-dx*distance-dz*side,z-dz*distance+dx*side,.16);
            ctx.globalAlpha=.9-i*.18;
            circle(p.x,p.y,Math.max(1,unit*.05),i<2?'#fff36d':'#ff3976');
          }
        }
        ctx.globalAlpha=1;
      }
      const air=e.enemyType==='wasp';
      if(frozen && e.enemyType!=='flash'){
        const p=project(x,z,air?1.24:.35);
        circle(p.x,p.y,unit*.42,'#93f6ff63');
      }
      if(!e.boss && e.hp>=e.maxHp) continue;
      const barHeight=e.boss==='queen'?3.1:e.boss?2.84:air?1.95:1.05;
      const p=project(x,z,barHeight);
      const width=e.boss?68:Math.max(15,Math.min(38,unit*(e.lane ? .53 : .76)));
      const left=Math.round(p.x-width*.5),top=Math.max(3,Math.round(p.y));
      ctx.fillStyle='#0c1421';ctx.fillRect(left-1,top-1,width+2,e.armor?9:6);
      ctx.fillStyle=frozen?'#76f5ff':e.hp/e.maxHp>.35?'#ffb45e':'#ff565f';
      ctx.fillRect(left,top,width*e.hp/e.maxHp,4);
      if(e.armor){
        ctx.fillStyle='#a1c8f0';ctx.fillRect(left,top+5,width*Math.min(1,Math.max(.1,e.armor/100)),2);
      }
    }
    const sources=new Map<number,string>();
    for(const e of events){
      const tick=e.tick;
      if(e.type==='TowerBuilt'||e.type==='TowerUpgraded'){
        const pos=s.towers.find(t=>t.id===e.towerId)?.position;
        if(pos) pops.push({pos,tick,kind:e.type==='TowerBuilt'?'build':'upgrade',value:0,air:false});
      }
      if(e.type==='EnemyDied'&&e.bounty) pops.push({pos:e.position,tick,kind:'money',value:e.bounty,air:e.enemyType==='wasp'});
      if(e.type==='ShotFired') sources.set(e.projectileId,s.towers.find(t=>t.id===e.towerId)?.towerType??'');
      if(e.type==='Impact'&&e.radius>0&&!['flame','pulse'].includes(sources.get(e.projectileId)??''))
        pops.push({pos:e.position,tick,kind:'blast',value:e.radius,air:!!e.airborne});
    }
    if(pops.length>96)pops.splice(0,pops.length-96);
    for(let i=pops.length-1;i>=0;i--){
      const fx=pops[i],u=Math.max(0,(time-fx.tick)/(fx.kind==='money'?28:21));
      if(u>=1){pops.splice(i,1);continue;}
      const p=project(fx.pos.x,fx.pos.z,fx.air?1.2:.34);
      ctx.globalAlpha=Math.min(1,(1-u)*2);
      if(fx.kind==='money'){
        ctx.font='bold 14px system-ui';ctx.textAlign='center';ctx.lineWidth=3;
        ctx.strokeStyle='#231d24';ctx.fillStyle='#ffe376';
        const y=p.y-15-u*29;
        ctx.strokeText('+'+fx.value,p.x,y);ctx.fillText('+'+fx.value,p.x,y);
      } else if(fx.kind==='blast'){
        const size=unit*Math.min(1,fx.value);
        for(let j=0;j<5;j++){
          circle(p.x+Math.sin(j*5)*u*size*.54,p.y-size*u*(.38+.15*j),size*(.11+.25*u),'#43374444');
        }
        for(let j=0;j<13;j++){
          const angle=j*2.4+fx.tick;
          const x=p.x+Math.cos(angle)*size*u*(1+j%3*.35);
          const y=p.y+Math.sin(angle)*size*u*.8-size*2.6*u*(1-u);
          ctx.fillStyle=j%3?'#ffd687':'#543e3a';
          ctx.fillRect(x,y,j%3?2:4,j%3?2:3);
        }
      } else {
        ctx.strokeStyle=fx.kind==='upgrade'?'#ffdc73':'#74ffe4';ctx.lineWidth=2;
        for(let j=0;j<2;j++){
          ctx.beginPath();ctx.ellipse(p.x,p.y+unit*(.2-u*.95+j*.18),unit*.58,unit*.38,0,0,Math.PI*2);ctx.stroke();
        }
      }
    }
    ctx.globalAlpha=1;
    ctx.save();
    ctx.font='bold 11px system-ui';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    for(const tower of s.towers){
      if(tower.state!=='deploying' && (tower.level!==4 || tower.branch)) continue;
      const p=project(tower.position.x,tower.position.z,1.3);
      const x=Math.round(p.x), y=Math.max(13,Math.round(p.y)-7);
      const progress=tower.deployProgress;
      const width=Math.max(26,Math.min(42,Math.round(unit)-2));
      const color=tower.upgradingTo===4||tower.level===4?'#ffdc7c':'#71f6db';
      ctx.fillStyle='#041225ed';
      ctx.beginPath();ctx.roundRect(x-width/2,y-10,width,21,5);ctx.fill();
      ctx.fillStyle=color;
      ctx.fillText(tower.level===4?'★ +':Math.floor(progress*100)+'%',x,y-2,width-2);
      if(tower.state==='deploying'){
        ctx.fillStyle='#34475a';ctx.fillRect(x-width/2+2,y+6,width-4,3);
        ctx.fillStyle=color;ctx.fillRect(x-width/2+2,y+6,(width-4)*progress,3);
      }
    }
    ctx.restore();
  }
  return {draw,dispose(){shake('');pops.length=0;layer.remove();}};
}
