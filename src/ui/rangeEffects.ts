type Point={x:number,y:number};
type Context=CanvasRenderingContext2D;
export const aim={x:836,y:357};

// Calibrated in windshield pixels. The tip is at (962,213) on the
// 2172 × 724 transparent paired cannon artwork.
const width=1513,height=401;
const reach=219,drop=50;
export function alignGuns(guns:HTMLElement[]){
  const inset=aim.x-reach-962*width/2172;
  const top=aim.y+drop-213*height/724;
  guns.forEach((gun,i)=>{
    gun.style.width=width/16.72+'%';
    gun.style.height=height/9.41+'%';
    gun.style.top=top/9.41+'%';
    gun.style[i?'right':'left']=inset/16.72+'%';
  });
}

export function drawGun(gun:HTMLElement,side:number,age:number) {
  const kick=.048*Math.max(0,1-age/115)**2;
  const dx=side*reach*kick, dy=drop*kick;
  gun.style.transform='translate('+dx*100/width+'%,'+dy*100/height+'%)';
  return {x:aim.x+side*reach+dx,y:aim.y+drop+dy};
}

export function tracer(ctx:Context,tip:Point,x:number,y:number,t:number) {
  const start=Math.max(0,t-.62);
  const end=Math.min(1,t+.26);
  const dx=x-tip.x,dy=y-tip.y;
  const headX=tip.x+dx*end,headY=tip.y+dy*end;
  const trail=ctx.createLinearGradient(tip.x+dx*start,tip.y+dy*start,headX,headY);
  trail.addColorStop(0,'#ff650000');trail.addColorStop(.48,'#ff8b17');
  trail.addColorStop(.85,'#ffe179');trail.addColorStop(1,'#fff');
  ctx.save();
  ctx.lineCap='round';ctx.strokeStyle=trail;ctx.shadowColor='#ff5b00';ctx.shadowBlur=11;
  ctx.lineWidth=6-3*t;
  ctx.beginPath();ctx.moveTo(tip.x+dx*start,tip.y+dy*start);ctx.lineTo(headX,headY);ctx.stroke();
  ctx.lineWidth=2;ctx.shadowBlur=3;ctx.stroke();
  flare(ctx,headX,headY,9);
  ctx.restore();
}

// Ballistic debris falls back towards the impact while fine dust drifts away.
export function dust(ctx:Context,x:number,y:number,t:number,scale:number,seed:number) {
  ctx.save();
  ctx.translate(x,y);ctx.scale(scale,scale);
  ctx.globalAlpha=1-t;
  ctx.fillStyle='#441a14';
  ctx.beginPath();ctx.ellipse(0,0,15,4,0,0,Math.PI*2);ctx.fill();
  if(t<.15)flare(ctx,0,0,28*(1-t/.15));
  for(let i=0;i<9;i++){
    const a=i*2.4+seed;
    const px=Math.cos(a)*48*t+t*16,py=-(.6+Math.sin(a)*.4)*72*t;
    const r=7+28*t;
    const puff=ctx.createRadialGradient(px,py,0,px,py,r);
    puff.addColorStop(0,i%2?'#ffbb75c9':'#b7562ccd');
    puff.addColorStop(1,'#bd532400');
    ctx.fillStyle=puff;ctx.fillRect(px-r,py-r,r*2,r*2);
    const rockY=210*t*t-(90+i*10)*t;
    if(rockY<0){
      ctx.fillStyle=i%3?'#60261b':'#ffa752';
      ctx.fillRect(Math.sin(a)*72*t,rockY,2+i%3,3);
    }
  }
  ctx.restore();
}

export function muzzleFlash(ctx:Context,tip:Point,t:number) {
  ctx.save();
  ctx.translate(tip.x,tip.y);
  ctx.rotate(Math.atan2(aim.y-tip.y,aim.x-tip.x));
  ctx.scale(1-t,1-t);
  ctx.globalCompositeOperation='lighter';
  flare(ctx,0,0,58);
  ctx.fillStyle='#ff9b24dc';
  ctx.beginPath();
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    const r=i===0?96:i%2?10:28;
    ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);
  }
  ctx.closePath();ctx.fill();
  ctx.scale(2.5,.75);flare(ctx,9,0,24);
  ctx.restore();
}

export function flare(ctx:Context,x:number,y:number,r:number) {
  const light=ctx.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,'#fffffa');light.addColorStop(.17,'#fff2ac');
  light.addColorStop(.45,'#ff8119cb');light.addColorStop(1,'#ff390000');
  ctx.fillStyle=light;ctx.fillRect(x-r,y-r,2*r,2*r);
}

export function explosion(ctx:Context,x:number,y:number,t:number) {
  flare(ctx,x,y,50*(1-t));
  for(let i=0;i<15;i++){
    const a=i*2.4, s=(38+i*4)*t;
    ctx.strokeStyle='rgba(255,211,121,'+(1-t)+')';
    ctx.lineWidth=2;
    ctx.beginPath();
    ctx.moveTo(x+Math.cos(a)*s*.8,y+Math.sin(a)*s*.8+44*t*t);
    ctx.lineTo(x+Math.cos(a)*s,y+Math.sin(a)*s+44*t*t);
    ctx.stroke();
  }
}
