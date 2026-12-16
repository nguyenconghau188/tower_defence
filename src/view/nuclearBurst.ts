type Point = {x:number; y:number};
const tau = Math.PI * 2;
const clamp = (x:number) => Math.max(0, Math.min(1,x));
export const burstTicks = 78;

// Use presentation ticks so pause, speed changes and replay keep the same motion.
export function blastShift(age:number, unit:number, reduced:boolean) {
  if (reduced || age < 0 || age >= 23) return '';
  const kick = Math.min(13, unit*.28) * (1-age/23)**2;
  const x = Math.cos(age*2.21) * kick;
  const y = Math.sin(age*1.63-.8) * kick*.75;
  return x+'px '+y+'px';
}

export function drawBurst(c:CanvasRenderingContext2D, age:number, p:Point, a:Point, b:Point,
  radius:number, reduced:boolean) {
  const rise = 1-(1-clamp(age/47))**2;
  const heat = 1-clamp((age-10)/34);
  const fade = 1-clamp((age-29)/(burstTicks-29));
  c.save();
  if (!reduced && age<8) {
    c.fillStyle='rgba(255,222,151,'+(.32*(1-age/8)**2)+')';
    c.fillRect(0,0,c.canvas.width,c.canvas.height);
  }

  // The two projected axes reproduce the exact targeting ellipse.
  c.save();
  c.transform(a.x-p.x,a.y-p.y,b.x-p.x,b.y-p.y,p.x,p.y);
  const ground=c.createRadialGradient(0,0,0,0,0,1);
  ground.addColorStop(0,'#38191b');
  ground.addColorStop(.6,'#a5320e');
  ground.addColorStop(1,'#ff812000');
  c.globalAlpha=fade*.78;
  c.fillStyle=ground;
  c.fillRect(-1,-1,2,2);
  for (const delay of [0,4]) {
    const t=(age-delay)/22;
    if(t<0 || t>=1) continue;
    const r=1-(1-clamp(t*1.45))**3;
    c.beginPath();c.arc(0,0,r,0,tau);
    c.globalAlpha=(1-t)*.55;
    c.lineWidth=.12*(1-t);
    c.strokeStyle='#ff6b0d';c.stroke();
    c.globalAlpha=1-t;
    c.lineWidth=.025;
    c.strokeStyle='#ffffda';c.stroke();
  }
  c.restore();

  c.translate(p.x,p.y);
  c.scale(radius,radius);
  function puff(x:number,y:number,r:number,hot:number,opacity:number) {
    const g=c.createRadialGradient(x-r*.18,y+r*.27,0,x,y,r);
    g.addColorStop(0,hot>.65?'#ffffd6':hot>.25?'#ffad32':'#967a6a');
    g.addColorStop(.48,hot>.65?'#ffcc40':hot>.25?'#ed5211':'#64534e');
    g.addColorStop(.79,hot>.65?'#ff5910':hot>.25?'#852b19':'#362e34');
    g.addColorStop(1,'#42191a00');
    c.globalAlpha=opacity;
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }

  const lift=.12+rise*1.12;
  const spread=.12+.53*(1-(1-clamp(age/29))**2);
  c.save();
  c.globalCompositeOperation='lighter';
  puff(0,-.09,.36+.74*clamp(age/8),1,heat**2);
  c.restore();
  // Rising stem and rolling cap. Fixed phases keep the smoke coherent between frames.
  for(let i=0;i<10;i++){
    const t=i/10;
    puff(.035*Math.sin(i*4+age*.14),-lift*t,.13+.15*(2*t-1)**2+.07*rise,heat+t*.14,fade*.85);
  }
  for(let i=0;i<17;i++){
    const angle=i*2.4;
    const x=Math.cos(angle)*spread*.68;
    const y=Math.sin(angle)*spread*.24;
    const roll=Math.sin(i*13+age*.12);
    puff(x,-lift+y+roll*.032,spread*(.51+.09*roll),heat-.18*roll,fade*.9);
  }
  c.globalCompositeOperation='lighter';
  puff(0,-lift+.12,spread*.85,1,heat*.8);
  // Arcing embers around the column.
  c.lineCap='round';
  for(let i=0;i<46;i++){
    const t=age/(22+i%19);
    if(t>=1) continue;
    const dx=Math.cos(i*2.4)*(.5+(i%7)*.085);
    const dy=-.35-(i%9)*.21;
    c.globalAlpha=1-t;
    c.strokeStyle=i%2?'#ffc14a':'#fffade';
    c.lineWidth=.008+i%3*.003;
    c.beginPath();c.moveTo(t*dx,t*(dy+1.4*t));
    const tail=Math.max(0,t-.055);
    c.lineTo(tail*dx,tail*(dy+1.4*tail));c.stroke();
  }
  c.restore();
}
