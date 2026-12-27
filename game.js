'use strict';
const el = id => document.getElementById(id);
const canvas=el('sky');
const {hz,duration}=course;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let w,h,back,trigger,movePointer;
const aim={x:0,y:0};
function clearInputs(){
  direction=0;trigger=movePointer=null;
  aim.x=aim.y=0;
}
let flight,state,since,replayAt,target,direction,burst,sound,audio,saved=true,ranks;
const gl=canvas.getContext('webgl2',{antialias:true});
const world=gl?Hangar.makeRange(canvas):null;
if(!gl){
  el('start').disabled=true;
  el('start').textContent='WebGL 2 required';
  document.querySelector('.copy p').textContent='Enable hardware graphics or try another browser.';
}
function resize(){
  w=canvas.clientWidth;h=canvas.clientHeight;
  back=!!(w&&h&&world&&!gl.isContextLost());

  if(back) world.resize(w,h);
}
const launchText=el('start').innerHTML;
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();
  back=false;
  home();
  el('start').disabled=true;
  el('start').textContent='Restoring graphics…';
});
canvas.addEventListener('webglcontextrestored',()=>{
  resize();base();
  el('start').innerHTML=launchText;
  el('start').disabled=false;
});
function base(){if(back)world.draw(0,null,'home',reduce,performance.now())}
function race(t){
  if(!back)return;
  world.draw(t,flight,state,reduce,performance.now(),burst,aim);
  const sight=el('reticle');
  sight.style.left=(aim.x+1)*50+'%';
  sight.style.top=(1-aim.y)*50+'%';
  sight.classList.toggle('hit',!!flight.impact&&t-flight.impact.at<9);
  el('weapon').textContent=(flight.guard?'Ion cannon':'Pulse rifle')+'   /   '+flight.down.size+' KOs';
  const cue=el('cue');
  const hit=state==='guard'&&flight.charges&&flight.shieldUntil<=t&&flight.hits.find(a=>a>t&&a-t<=51&&!flight.stopped.has(a));
  const fx=burst&&t>=burst.at&&t-burst.at<22?burst.name:null;
  const impact=flight.impact;
  const combat=impact&&t-impact.at<21&&(impact.kill?'DRONE +1':impact.intercept?'INTERCEPT':'');
  cue.textContent=hit?'SHIELD!':combat||({hit:'HIT',pickup:'+1',block:'BLOCK'})[fx]||'';
  cue.dataset.fx=hit?'shield':fx||'';
}
function beep(name) {
  if(!sound || !audio) return;
  const o=audio.createOscillator(), g=audio.createGain(), at=audio.currentTime;
  o.type=name==='rifle'?'sawtooth':name==='cannon'?'square':name==='hit'?'triangle':'sine';
  o.frequency.value={rifle:490,cannon:152,kill:970,pickup:780,hit:135,block:440,shield:300}[name];
  o.frequency.exponentialRampToValueAtTime(o.frequency.value*(['hit','cannon','rifle'].includes(name)?.17:1.65),at+.1);
  g.gain.setValueAtTime(name==='rifle'?.024:.06,at);
  g.gain.exponentialRampToValueAtTime(.001,at+.16);
  o.connect(g).connect(audio.destination);o.start();o.stop(at+.17);
}
function signal(name,at) {burst={name,at};beep(name);}
function show(which,text) {
  clearInputs();state=which;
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
  world?.setView(false);el('view').setAttribute('aria-pressed','false');el('view').textContent='1st person';
  show('home','Ready to deploy');
  for (const id of ['score','difference','ranking','charges','cargo']) el(id).textContent='';
  if(audio) { audio.close(); audio=null; }
  el('board').innerHTML='<b>BOOTH TOP 3</b> &nbsp; '+(ranks.length?ranks.slice(0,3).join(' &nbsp; / &nbsp; '):'Set the first score');
  base();
}
function start() {
  since=performance.now(); target=direction=0;
  if(sound) { audio??=new AudioContext(); audio.resume(); }
  flight=new Flight();
  show('fly','Strafe to collect cargo and fire at red drones');
  el('phase').textContent='RIFT / DPS';
  el('hint').textContent='Strafe for gold. Hold to shoot red drones.';
  el('charges').hidden=true;
  draw();
}
function finish() {
  const {first,cargo,blocks}=flight;
  const kills=flight.firstKills+flight.down.size;
  const score=cargo+kills;
  ranks.push(score);ranks.sort((a,b)=>b-a);ranks.length=Math.min(10,ranks.length);
  try {localStorage.setItem('echoGuard.strike.v1',JSON.stringify(ranks));} catch {saved=false;}
  show('result',cargo+' delivered. '+blocks+' blocked.');
  el('score').textContent=score+' PTS';
  el('tally').textContent=first+' → '+cargo+' cargo   /   '+kills+' drones';
  el('difference').textContent=blocks+' blocked   ·   '+flight.firstKills+' DPS + '+flight.down.size+' tank KOs';
  el('ranking').textContent='Booth best  '+ranks[0]+(saved?'':'  (session)');
  el('again').disabled=true;
  replayAt=performance.now()+700;
}
function draw() {
  if(!flight) return;
  const elapsed=performance.now()-since;
  if(elapsed>=50000) return home();
  if(state==='fly' && elapsed>=20000) {
    if(direction)target=Math.min(2,Math.max(-2,target+direction*(duration-flight.tick)*.08));
    flight.advance(duration,target,signal,trigger!==null?fire:null);
    show('rewind','Rewind. Deploy shields with Space or the shield button.');
  }
  if(state==='rewind') {
    if(elapsed<22000) {
      race(reduce?duration:Math.floor((22000-elapsed)*duration/2000));
      return;
    }
    flight.run(true);
    show('guard','Guard your recorded flight. Three shields.');
    el('phase').textContent='ATLAS / TANK';
    el('hint').textContent='Shoot red bolts or shield on warning';
    el('charges').hidden=false;
  }
  if(state==='guard' && elapsed>=42000) {
    flight.advance(duration,0,signal,trigger!==null?fire:null);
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
  flight.advance(t,target,signal,trigger!==null?fire:null);
  race(t);
  el('timer').textContent=((duration-t)/hz).toFixed(1)+'s';
  el('progress').style.width=t*100/duration+'%';
  el('cargo').textContent='▣ '+flight.cargo;
  if(flight.guard) {
    el('charges').textContent=t<flight.shieldUntil?'ACTIVE':'Shield × '+flight.charges;
    el('charges').disabled=!flight.charges||t<flight.shieldUntil;
    if(!flight.charges) el('hint').textContent='Shoot red bolts to block';
  }
}
let lastFrame=-1;
function frame(now){
  requestAnimationFrame(frame);
  if(flight)draw();
  else if(!reduce&&now-lastFrame>=33){base();lastFrame=now;}
}
function defend(){
  draw();
  if(state==='guard' && flight.shield()) beep('shield');
}
function fire(){
  const shot=flight.fire(f=>world.shoot(f,aim));
  if(shot)beep(shot.kill?'kill':flight.guard?'cannon':'rifle');
}
function point(e){
  if(trigger!==null&&e.pointerId!==trigger)return;
  aim.x=2*e.clientX/w-1;aim.y=1-2*e.clientY/h;
}
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointermove',point);
canvas.addEventListener('pointerdown',e=>{
  if(state!=='fly'&&state!=='guard')return;
  if(e.button===2&&state==='guard')return defend();
  if(e.button!==0||trigger!==null)return;
  draw();
  if(state!=='fly'&&state!=='guard')return;
  trigger=e.pointerId;canvas.setPointerCapture(trigger);point(e);fire();
});
for(const [id,dir] of [['left',-1],['right',1]]){
  const button=el(id);
  button.onpointerdown=e=>{
    button.setPointerCapture(e.pointerId);movePointer=e.pointerId;direction=dir;
  };
}
function changeView(){
  if(state!=='fly'&&state!=='guard')return;
  const button=el('view'),fps=button.getAttribute('aria-pressed')==='false';
  world.setView(fps);
  button.setAttribute('aria-pressed',String(fps));
  button.textContent=fps?'3rd person':'1st person';
}
el('view').onclick=changeView;
el('charges').onclick=defend;
for(const event of ['pointerup','pointercancel','lostpointercapture']){
  document.addEventListener(event,e=>{
    if(trigger===e.pointerId)trigger=null;
    if(movePointer===e.pointerId){movePointer=null;direction=0;}
  });
}
const strafe={ArrowLeft:-1,ArrowRight:1,KeyA:-1,KeyD:1};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')return home();
  if(e.code==='KeyV'&&!e.repeat)changeView();
  if(e.key===' ' && flight && (state!=='result'||e.repeat||el('again').disabled)){
    e.preventDefault();
    if(!e.repeat&&state==='guard')defend();
  }
  if(state==='fly'&&strafe[e.code]){
    e.preventDefault();direction=strafe[e.code];
  }
});
document.addEventListener('keyup',e=>{if(strafe[e.code]===direction)direction=0;});
addEventListener('blur',clearInputs);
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
  ranks=JSON.parse(localStorage.getItem('echoGuard.strike.v1')||'[]')
    .filter(n=>Number.isInteger(n)&&n>=0&&n<=course.cargo.length+30)
    .sort((a,b)=>b-a).slice(0,10);
}catch{ranks=[];}
addEventListener('resize',()=>{resize();if(!flight)base();else if(state==='result')race(duration);else draw();});
resize();home();frame();
