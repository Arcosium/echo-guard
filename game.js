'use strict';
const el = id => document.getElementById(id);
const canvas = el('sky'), ctx = canvas.getContext('2d');
const robot = el('hero');
const {hz, duration} = course;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let w, h, unit, line, topY, back;
let flight, state, since, replayAt, target, direction, burst, sound, audio, saved = true, ranks;
const ink = '#091e3b', gold = '#ffbe36', cyan = '#67ffff';
function rect(x,y,a,b,c) {
  ctx.fillStyle=c;
  ctx.fillRect(x,y,a,b);
}
function poly(c,...points) {
  ctx.fillStyle=c;
  ctx.beginPath();
  for(let i=0;i<points.length;i+=2) ctx.lineTo(points[i],points[i+1]);
  ctx.closePath();
  ctx.fill();
}
function circle(x,y,r,c) {
  ctx.beginPath();
  ctx.arc(x,y,r,0,Math.PI*2);
  ctx.fillStyle=c;
  ctx.fill();
}
function label(text,x,y,size,c) {
  ctx.font='900 '+size+'px Arial, sans-serif';
  ctx.textAlign='center';
  ctx.lineWidth=4;
  ctx.strokeStyle=ink;
  ctx.strokeText(text,x,y);
  ctx.fillStyle=c;
  ctx.fillText(text,x,y);
}
function resize() {
  w=canvas.clientWidth; h=canvas.clientHeight;
  const dpr=Math.min(devicePixelRatio,2);
  canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
  if(!canvas.width || !canvas.height) {back=null;return;}
  ctx.setTransform(dpr,0,0,dpr,0,0);
  unit=Math.min(w/5.55,h*.225);
  line=h*(h<520?.71:.755); topY=h*(w<=h?.24:h<520?.235:.175);
  // Cache the painted airfield. Only flight elements move on each frame.
  const sky=ctx.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#0662be'); sky.addColorStop(.51,'#57ceff');
  sky.addColorStop(.8,'#d2f8ff'); sky.addColorStop(1,'#4586c0');
  rect(0,0,w,h,sky);
  const s=Math.min(w,h);
  circle(w*.8,h*.36,s*.255,'#ffffff28');
  circle(w*.8,h*.36,s*.208,'#e4fbff');
  for(let i=0;i<8;i++) {
    const y=h*(.08+.065*i);
    poly('#e2faff99',w*.2,y+h*.19,w,y,w,y+2);
  }
  for(let j=0;j<2;j++) for(let i=-2;i<19;i++) {
    const x=i*w/15, y=h*(.56+.07*j+.085*Math.sin(i*7+j*34));
    const r=s*(.07+.03*Math.cos(i*2+j));
    const c=j?'#f4fcff':'#b5edff';
    circle(x,y,r,c); circle(x+r*.91,y+r*.13,r*.55,c);
    rect(x-r,y,w/12+r*2,h*.15,c);
  }
  for(let j=0;j<3;j++) for(let i=-1;i<26;i++) {
    const x=w*i/24, y=h*(.71+j*.12+.07*Math.sin(41*i+j*7));
    const c=['#82cdec','#438ecd','#245796'][j];
    rect(x,y,w*.052,h,c);
    rect(x+w*.01,y-12,w*.024,14,c);
    rect(x+w*.018,y-28,2,34,c);
    rect(x,y,w*.01,h,'#0c3b7959');
    for(let k=0;k<4;k++) rect(x+w*.015,y+8+k*10,w*.022,3,'#92e8ff');
  }
  back=document.createElement('canvas');
  back.width=canvas.width; back.height=canvas.height;
  back.getContext('2d').drawImage(canvas,0,0);
}
function base() { if(back) ctx.drawImage(back,0,0,w,h); }
function crate(x,y,r) {
  ctx.save(); ctx.translate(x,y); ctx.scale(r,r);
  rect(-1,-1,2,2,ink);rect(-.87,-.85,1.74,1.7,'#eb7711');
  rect(-.87,-.85,1.74,1.39,gold);rect(-.86,-.85,1.72,.23,'#fff3ac');
  rect(-.26,-.85,.52,1.7,'#ffea94');
  poly(ink,0,-.48,.46,.03,.17,.03,.17,.4,-.17,.4,-.17,.03,-.46,.03);
  ctx.restore();
}
function race(t) {
  if(!back) return;
  const guard=state==='guard', rev=state==='rewind';
  const x=lane=>w/2+lane*unit;
  const y=dt=>line-(line-topY)*dt/104;
  const size=Math.min(unit*.86,h*.137);
  base();
  rect(x(-2.63),topY-12,5.26*unit,h,'#153f70');
  for(let i=-2;i<=2;i++) {
    rect(x(i-.49),topY,unit*.98,h,i%2?'#193259':'#203f67');
    for(let k=-1;k<8;k++) {
      const row=y(k*20-t%20);
      if(row>=topY) {
        rect(x(i-.48),row,.96*unit,2,'#31527a');
        rect(x(i)-2,row,4,10,'#467197');
      }
    }
  }
  for(const side of [-1,1]) {
    rect(x(side*2.55)-2,topY,4,h,cyan);
    for(let k=0;k<12;k++) rect(x(side*2.6)-2,topY+(k+t%12/12)*(line-topY)/8,4,14,'white');
  }
  // Exact impact line, same for all five lanes.
  rect(x(-2.5),line,unit*5,2,'#c4f8ff80');
  if(guard || rev) {
    ctx.beginPath();
    for(let d=0;d<=Math.min(104,duration-t);d++) ctx.lineTo(x(flight.route[t+d]),y(d));
    ctx.strokeStyle='#80f8ff90';ctx.lineWidth=5;ctx.stroke();
    if(rev) for(const hit of flight.hits) {
      if(hit>=t && hit-t<=104) circle(x(flight.route[hit]),y(hit-t),size*.24,gold);
    }
  }
  for(const [at,lane] of course.fire) {
    const dt=at-t;
    if(dt>80 || dt< -8) continue;
    const px=x(lane), r=unit*.48;
    rect(px-r,topY,r*2,line-topY+size*.4,dt>0?'#ff29422d':'#ff625c77');
    rect(px-r,topY,3,line-topY,'#ff797b');
    rect(px+r-3,topY,3,line-topY,'#ff797b');
    if(dt>=0) {
      const py=line-(line-topY)*dt/80;
      poly('#ff4646',px-r,py-14,px,py,px+r,py-14,px+r,py-4,px,py+11,px-r,py-4);
      rect(px-r,py-19,r*2,4,'#fff1d5');
    }
    const b=Math.min(unit*.27,32);
    circle(px,topY,b,ink); circle(px,topY,b*.78,'#e13640');
    label('!',px,topY+b*.38,b*1.25,'white');
  }
  for(const [at,lane] of course.cargo) {
    if(at>=t && at-t<=104) crate(x(lane),y(at-t),size*.245);
  }
  const px=x(flight.route[t]), shield=guard&&flight.shieldUntil>t;
  poly('#61ebffa8',px-size*.14,line+size*.2,px,line+size*.66,px+size*.14,line+size*.2);
  ctx.drawImage(robot,px-size*.5,line-size*.38,size,size*.74);
  if(shield) {
    circle(px,line,size*.57,'#30faff66');
    ctx.strokeStyle=cyan;ctx.lineWidth=5;ctx.stroke();
  }
  if(guard && flight.charges && !shield) {
    const hit=flight.hits.find(a=>a>t && a-t<=51);
    if(hit) label('SHIELD!',px,line-size*.61,Math.max(16,size*.21),gold);
  }
  if(burst && t>=burst.at && t-burst.at<26) {
    const age=(t-burst.at)/26;
    ctx.globalAlpha=1-age;
    const c={hit:'#ff797b',pickup:gold,block:cyan}[burst.name];
    if(!reduce) for(let n=0;n<11;n++) {
      const a=n*2.4, r=size*(.42+age*.4);
      rect(px+r*Math.sin(a),line+r*Math.cos(a),6,6,c);
    }
    label({hit:'HIT',pickup:'+1',block:'BLOCK'}[burst.name],px,line-size*(.4+age*.35),Math.max(16,size*.27),c);
    ctx.globalAlpha=1;
  }
}
function beep(name) {
  if(!sound || !audio) return;
  const o=audio.createOscillator(), g=audio.createGain(), at=audio.currentTime;
  o.type=name==='hit'?'triangle':'sine';
  o.frequency.value={pickup:780,hit:135,block:440,shield:300}[name];
  o.frequency.exponentialRampToValueAtTime(o.frequency.value*(name==='hit'?.4:1.65),at+.1);
  g.gain.setValueAtTime(.07,at);
  g.gain.exponentialRampToValueAtTime(.001,at+.16);
  o.connect(g).connect(audio.destination);o.start();o.stop(at+.17);
}
function signal(name,at) {burst={name,at};beep(name);}
function show(which,text) {
  state=which;
  el('game').dataset.state=which;
  for(const id of ['home','hud','rewind','result']) {
    el(id).hidden=id==='hud'?!['fly','guard'].includes(which):id!==which;
  }
  const home=which==='home';
  el('brand').hidden=!home;
  el('reset').hidden=home;
  el('announcement').textContent=text;
  burst=null;
}
function home() {
  flight=null;direction=target=0;
  show('home','Ready to fly');
  for (const id of ['score','difference','ranking','charges','cargo']) el(id).textContent='';
  if(audio) { audio.close(); audio=null; }
  el('board').innerHTML='<b>BOOTH TOP 3</b> &nbsp; '+(ranks.length?ranks.slice(0,3).join(' &nbsp; / &nbsp; '):'Set the first score');
  base();
}
function start() {
  since=performance.now(); target=direction=0;
  if(sound) { audio??=new AudioContext(); audio.resume(); }
  flight=new Flight();
  show('fly','Move left or right to collect cargo');
  el('phase').textContent='01  FLY';
  el('hint').textContent='Move or drag for gold. Dodge red lanes.';
  el('charges').hidden=true;
  draw();
}
function finish() {
  const {first,cargo,blocks}=flight;
  ranks.push(cargo);ranks.sort((a,b)=>b-a);ranks.length=Math.min(10,ranks.length);
  try {localStorage.setItem('echoGuard.v1',JSON.stringify(ranks));} catch {saved=false;}
  show('result',cargo+' delivered. '+blocks+' blocked.');
  el('score').textContent=first+' → '+cargo;
  el('difference').textContent=blocks+' blocked  /  '+(cargo-first)+' extra delivered';
  el('ranking').textContent='Booth best  '+ranks[0]+(saved?'':'  (session)');
  el('again').disabled=true;
  replayAt=performance.now()+700;
}
function draw() {
  if(!flight) return;
  const elapsed=performance.now()-since;
  if(elapsed>=50000) return home();
  if(state==='fly' && elapsed>=20000) {
    flight.advance(duration,target,signal);
    show('rewind','Rewind. Tap or press space to shield.');
  }
  if(state==='rewind') {
    if(elapsed<22000) {
      race(reduce?duration:Math.floor((22000-elapsed)*duration/2000));
      return;
    }
    flight.run(true);
    show('guard','Guard your recorded flight. Three shields.');
    el('phase').textContent='02  GUARD';
    el('hint').textContent='Click, tap or Space to shield';
    el('charges').hidden=false;
  }
  if(state==='guard' && elapsed>=42000) {
    flight.advance(duration,0,signal);
    race(duration);
    finish();
  }
  if(state==='result') {
    const again=el('again');
    if(again.disabled && performance.now()>=replayAt) {
      again.disabled=false;
      if(document.activeElement===document.body) again.focus({preventScroll:true});
    }
    el('timeout').textContent='Reset in '+Math.ceil((50000-elapsed)/1000)+'s';
    return;
  }
  const t=Math.floor((elapsed-(flight.guard?22000:0))*hz/1000);
  if(direction) target+=direction*(t-flight.tick)*.08;
  target=Math.min(2,Math.max(-2,target));
  flight.advance(t,target,signal);
  race(t);
  el('timer').textContent=((duration-t)/hz).toFixed(1)+'s';
  el('progress').style.width=t*100/duration+'%';
  el('cargo').textContent='▣ '+flight.cargo;
  if(flight.guard) {
    el('charges').textContent=t<flight.shieldUntil?'SHIELD ACTIVE':flight.charges+(flight.charges===1?' shield left':' shields left');
    if(!flight.charges) el('hint').textContent='Watch the delivery';
  }
}
function frame(){requestAnimationFrame(frame);draw();}
function defend(){
  draw();
  if(state==='guard' && flight.shield()) beep('shield');
}
function steer(e){
  if(state==='fly' && back) {direction=0;target=(e.clientX-w/2)/unit;}
}
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointermove',steer);
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0) return;
  if(state==='guard') defend();
  else steer(e);
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape') return home();
  if(e.key===' ' && flight && (state!=='result' || e.repeat || el('again').disabled)){
    e.preventDefault();
    if(!e.repeat && state==='guard') defend();
  }
  if(state==='fly' && ['ArrowLeft','ArrowRight'].includes(e.key)) {
    e.preventDefault();direction=e.key==='ArrowLeft'?-1:1;
  }
});
document.addEventListener('keyup',e=>{if(e.key.startsWith('Arrow')) direction=0;});
addEventListener('blur',()=>{direction=0;});
document.addEventListener('visibilitychange',()=>{if(document.hidden) home();});
el('start').onclick=el('again').onclick=start;
el('reset').onclick=home;
el('sound').onclick=()=>{
  if(!window.AudioContext) return;
  audio??=new AudioContext();
  sound=!sound;
  if(sound) audio.resume();else {audio.close(); audio=null;}
  el('sound').setAttribute('aria-pressed',String(sound));
  el('sound').textContent=sound?'Sound on':'Sound off';
  beep('pickup');
};
try{
  ranks=JSON.parse(localStorage.getItem('echoGuard.v1')||'[]')
    .filter(n=>Number.isInteger(n)&&n>=0&&n<=course.cargo.length)
    .sort((a,b)=>b-a).slice(0,10);
}catch{ranks=[];}
addEventListener('resize',()=>{resize();if(!flight)base();else if(state==='result')race(duration);else draw();});
resize();home();frame();
