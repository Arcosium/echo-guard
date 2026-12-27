import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function makeRange(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(57,1,.1,300);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  // Compare depths on opposing sides so a sloping surface does not shade itself.
  const target=new T.WebGLRenderTarget(1,1,{samples:Math.min(4,renderer.capabilities.maxSamples),
    depthTexture:new T.DepthTexture(1,1),colorSpace:T.SRGBColorSpace});
  // Detach framebuffer disposal hooks while they still belong to the old context.
  canvas.addEventListener("webglcontextlost",()=>target.dispose());
  const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const resolve=new T.ShaderMaterial({
    uniforms:{beauty:{value:target.texture},depthMap:{value:target.depthTexture},pixel:{value:new T.Vector2()}},
    depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 st;
    uniform sampler2D beauty,depthMap;
    uniform vec2 pixel;
    float depth(vec2 p){return .1/(1.-texture2D(depthMap,p).x*(1.-.1/300.));}
    void main(){
      vec3 c=texture2D(beauty,st).rgb;
      float z=depth(st),occlusion=0.;
      vec2 axis=vec2(.87,.49);
      vec3 bloom=vec3(0.);
      for(int i=0;i<8;i++){
        float r=(1.+float(i)*1.7)*clamp(.001/pixel.y,.7,1.6);
        vec2 off=pixel*axis*r;
        float a=1.-depth(st+off)/z,b=1.-depth(st-off)/z;
        float bias=.0006+r*pixel.y*.24;
        float groove=smoothstep(bias,6.*bias,a+b);
        occlusion+=groove*(max(a,0.)/(bias+max(a,0.))*exp(-abs(a)*12.)+
                           max(b,0.)/(bias+max(b,0.))*exp(-abs(b)*12.));
        vec3 l=texture2D(beauty,st+off*1.35).rgb;
        bloom+=l*smoothstep(.77,1.,max(l.r,max(l.g,l.b)));
        axis=mat2(-.737,.676,-.676,-.737)*axis;
      }
      c*=1.-min(.56,occlusion*.056);
      c+=bloom*.023;
      vec2 p=st*2.-1.;
      c*=1.055-.135*dot(p,p);
      c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.06);
      gl_FragColor=vec4(pow(max(c,0.),vec3(1.045)),1.);
      #include <colorspace_fragment>
    }`
  });
  screen.add(new T.Mesh(new T.PlaneGeometry(2,2),resolve));
  scene.fog=new T.FogExp2(0xb4cce1,.0135);
  scene.background=new T.Color(0x8fcdfb);
  const sun=new T.DirectionalLight(0xffdfb8,3.48);
  sun.position.set(18,18,-24);sun.target.position.set(0,0,-13);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-21,right:21,bottom:-22,top:22,near:.5,far:65});
  sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.024;sun.shadow.bias=-.00022;
  scene.add(sun,sun.target,new T.HemisphereLight(0xd1eaff,0x8195bb,1.25));
  const V=T.Vector3, pi=Math.PI;
  let seed=334;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const paint=(color,shine=15)=>new T.MeshPhongMaterial({color,shininess:shine,specular:0x383e44});
  const lit=color=>new T.MeshBasicMaterial({color});
  const white=paint(0xe4ecf2),pale=paint(0xb4c2d1),steel=paint(0x51667c),iron=paint(0x243347),
        rubber=paint(0x101c2b),orange=paint(0xff5c12),gold=paint(0xffb408),glass=paint(0x135076,90),
        light=lit(0xf5ffff),ice=lit(0x48faff),red=lit(0xff2336),hot=lit(0xffdf39);
  function group(parent){
    const obj=new T.Group();parent.add(obj);return obj;
  }
  function mesh(p,geo,mat,x,y,z) {
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);p.add(m);
    m.castShadow=m.receiveShadow=!!(mat.isMeshPhongMaterial||mat.isMeshStandardMaterial);return m;
  }
  const cube=new T.BoxGeometry();
  function box(p,m,x,y,z,w,h,d,r=0) {
    const obj=mesh(p,r?new RoundedBoxGeometry(w,h,d,1,r):cube,m,x,y,z);
    if(!r)obj.scale.set(w,h,d);return obj;
  }
  function tube(p,m,x,y,z,r,d,axis='y',end=r) {
    const obj=mesh(p,new T.CylinderGeometry(end,r,d,20),m,x,y,z);
    if(axis==='z')obj.rotation.x=pi/2;
    if(axis==='x')obj.rotation.z=-pi/2;
    return obj;
  }
  function ball(p,m,x,y,z,a,b,c) {
    const obj=mesh(p,new T.SphereGeometry(1,32,20),m,x,y,z);obj.scale.set(a,b,c);return obj;
  }
  // Batch rigid parts together once. Each repeated bay shares the same geometry.
  function weld(p){
    const batches=new Map();
    for(const part of p.children){
      part.updateMatrix();
      const geo=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone();
      geo.applyMatrix4(part.matrix);
      if(!batches.has(part.material))batches.set(part.material,[]);
      batches.get(part.material).push(geo);
    }
    p.clear();
    for(const [mat,list] of batches)mesh(p,mergeGeometries(list),mat,0,0,0);
  }
  function texture(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    draw(c.getContext('2d'),w,h);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
  }
  function sign(label,bg,fg){
    const map=texture(1024,256,(c,w,h)=>{
      c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle=fg;
      c.font='italic 900 174px "Arial Black",Arial';c.textAlign='center';
      c.fillText(label,w/2,193,930);
    });
    return new T.MeshPhongMaterial({map});
  }
  const range=sign('LAUNCH','#1a3045','#ffffff'),sector=sign('08   ///','#ee5214','#ffffff');
  // Layered alpine horizon, with a separate sun disk and altitude haze.
  mesh(scene,new T.SphereGeometry(235,48,28),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;
    float hash(vec2 p){return fract(sin(dot(p,vec2(71.71,13.43)))*43758.5);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    void main(){
      vec3 d=normalize(v);float y=max(d.y,.001);
      vec3 sky=mix(vec3(1.,.81,.66),vec3(.027,.218,.55),smoothstep(.03,.49,y));
      vec2 u=d.xz/(y+.08)*1.65;
      float n=noise(u)+.45*noise(2.2*u)+.23*noise(4.8*u)+.09*noise(11.*u);
      sky=mix(sky,vec3(1.),.85*smoothstep(.94,1.27,n));
      float s=max(0.,dot(d,normalize(vec3(.272,.294,-1.))));
      gl_FragColor=vec4(sky+vec3(1.,.72,.42)*(pow(s,32.)*.66+pow(s,660.)*1.18+pow(s,3200.)*3.),1.);
      #include <colorspace_fragment>
    }`
  }),0,0,0);
  // Distant ridges use narrow gullies and snow that stays on shallow slopes.
  const stone=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`varying vec3 w;
      void main(){ w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec3 w;
      float hash(vec2 x){return fract(sin(dot(x,vec2(137.81,18.25)))*35365.93);}
      float rock(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 n=normalize(cross(dFdx(w),dFdy(w)));
        vec2 p=vec2(atan(w.x,-w.z)*126.+.33*w.y,w.y);
        float ledge=rock(p*vec2(.8,2.2))+.46*rock(p*5.)+.25*rock(p*11.);
        float snowy=smoothstep(.41,.65,n.y+w.y*.014+(ledge-.87)*.65);
        float sun=smoothstep(-.45,.64,dot(n,normalize(vec3(.84,.52,.11))));
        vec3 rockCol=mix(vec3(.044,.075,.146),vec3(.35,.31,.31),sun)*(.53+ledge*.37);
        vec3 snowCol=mix(vec3(.22,.41,.69),vec3(1.,.89,.76),sun)*(.88+ledge*.12);
        float haze=clamp(.79-w.y*.013+(length(w.xz)-140.)*.004,.08,.84);
        gl_FragColor=vec4(mix(mix(rockCol,snowCol,snowy),vec3(.49,.68,.9),haze),1.);
        #include <colorspace_fragment>
      }`
  });
  for(let layer=0;layer<2;layer++){
    const cols=520,rows=34;
    const mountain=new T.PlaneGeometry(1,1,cols,rows);
    const points=mountain.attributes.position;
    for(let i=0;i<=cols;i++){
      const a=(i/cols-.5)*3.65,phi=a+layer*.61;
      const high=18-10*Math.exp(-a*a*39)+9*Math.sin(phi*6)+5*Math.sin(phi*14)+2*Math.cos(phi*33)+.98*Math.sin(phi*65)+rand()*.84+layer*9;
      const ridge=Math.sin(phi*23)*2+Math.sin(phi*71)*.62+rand()*.47;
      for(let j=0;j<=rows;j++){
        const v=1-j/rows;
        const r=79+layer*43+v*38+ridge+Math.sin(phi*28+v*5)*1.6+rand()*1.3;
        points.setXYZ(i+j*(cols+1),r*Math.sin(a+.065*(1-v)),-10+(high+10)*v+rand()*1.12,-r*Math.cos(a+.065*(1-v)));
      }
    }
    mesh(scene,mountain,stone,0,0,0);
  }
  // Far infrastructure moves more slowly than the guide rails.
  const towers=group(scene);
  for(let i=0;i<30;i++){
    const side=i%2?1:-1,x=side*(18+rand()*24),z=15-rand()*85,h=6+rand()*19;
    box(towers,steel,x,h/2-6,z,5,h+12,5);
    box(towers,pale,x,h-1,z,5.35,2,5.3);
    box(towers,glass,x,h-3,z,5.2,1.7,5.21);
    box(towers,orange,x,h-1.94,z,5.4,.21,5.4);
    box(towers,white,x,h+1,z,3,2,3);
    box(towers,steel,x,h+3,z,.15,5,.15);
    box(towers,red,x,h+5.6,z,.19,.2,.19);
  }
  weld(towers);
  for(const m of towers.children)m.castShadow=false;
  const lane=2.5, step=.36;
  const panels=texture(512,1024,(c,w,h)=>{
    c.fillStyle='#273341';c.fillRect(0,0,w,h);
    for(let j=0;j<2;j++){
      const y=j*512;
      const gradient=c.createLinearGradient(0,y,512,y+512);
      gradient.addColorStop(0,'#8094a4');gradient.addColorStop(.9,'#657786');
      c.fillStyle=gradient;c.fillRect(3,y+3,506,506);
      c.fillStyle='#b7c9d3';c.fillRect(4,y+4,504,2);
      c.fillStyle='#425565';
      for(const x of [20,492])for(const v of [20,492]){c.beginPath();c.arc(x,y+v,5,0,2*pi);c.fill()}
      for(let i=0;i<8;i++)c.fillRect(36+i*10,y+470,5,18);
      c.strokeStyle='#394c5e';c.lineWidth=2;c.strokeRect(32,y+440,92,15);
    }
    for(let j=0;j<2;j++){
      const y=j*512;
      c.fillStyle='#10233894';
      for(let i=0;i<16;i++)c.fillRect(341+i*8,y+28,5,17);
      c.beginPath();c.moveTo(21,y+82);c.lineTo(61,y+42);c.lineTo(154,y+42);
      c.strokeStyle='#29374996';c.lineWidth=3;c.stroke();
      c.fillStyle='#c2dbe960';c.fillRect(35,y+123,4,254);
      c.fillStyle='#25374894';c.fillRect(459,y+115,12,249);
      for(let i=0;i<7;i++)c.fillRect(422,y+405+i*6,46-i*4,3);
      c.fillStyle='#9ddaea';c.fillRect(460,y+145,7,95);
      c.fillStyle='#ffffff85';c.font='bold 18px Arial';c.fillText('EG   //   08',64,y+75);
    }
    for(let i=0;i<26000;i++){
      c.fillStyle=rand()<.5?'#ffffff0d':'#0000000d';c.fillRect(rand()*w,rand()*h,1+rand()*3,1+rand()*3);
    }
    c.fillStyle='#d0e1e7';c.fillRect(5,24,7,455);
    c.fillStyle='#394f62';c.fillRect(494,0,12,h);
    c.fillStyle='#dde9eb';c.beginPath();c.moveTo(190,570);c.lineTo(256,540);c.lineTo(322,570);c.lineTo(322,586);c.lineTo(256,556);c.lineTo(190,586);c.fill();
  });
  panels.wrapS=panels.wrapT=T.RepeatWrapping;panels.repeat.set(5,6);
  const paving=new T.MeshPhongMaterial({map:panels,shininess:38,specular:0x54697c,bumpMap:panels,bumpScale:.009});
  const sides=[-1,1], bays=[];
  // Each 30 m span has its own deep structure and a shared road deck.
  const deck=group(scene);
  mesh(deck,new T.PlaneGeometry(12.5,30),paving,0,0,0).rotation.x=-pi/2;
  for(const s of sides){
    box(deck,iron,s*8,-.33,0,3.5,.65,30);
    box(deck,orange,s*6.37,.005,0,.2,.016,30);
    box(deck,steel,s*7.68,.1,0,2.15,.28,30);
    box(deck,white,s*6.78,.25,0,.13,.05,30);
    for(let z=-14;z<15;z+=3){
      box(deck,ice,s*6.54,.035,z,.065,.05,2.52);
      box(deck,rubber,s*7.26,.25,z,.43,.04,2.72);
      for(let k=-1;k<=1;k++)box(deck,pale,s*7.26,.29,z+k*.68,.4,.05,.09);
      box(deck,iron,s*8.6,.78,z,.13,1.13,.16);
      box(deck,orange,s*8.6,1.37,z,.11,.1,3.01);
      box(deck,pale,s*8.6,.83,z,.08,.08,3.01);
    }
  }
  weld(deck);
  const bay=new T.Group();
  for(const s of sides){
    const z=s===1?-6:6;
    // Cantilevered observation rooms, service doors and roof antennae.
    box(bay,pale,s*12,2.4,z,5.4,6,12,.32);
    box(bay,iron,s*11.5,5.72,z,5.1,1.45,12.5,.24);
    box(bay,white,s*11.5,7.3,z,5.6,1.28,13,.27);
    box(bay,orange,s*11.5,6.61,z,5.5,.22,12.8);
    box(bay,steel,s*12,8,z,4,.45,11);
    box(bay,white,s*12,8.6,z+2,3,.93,3.2,.15);
    box(bay,steel,s*12,9.2,z-3,.36,3,.36);
    tube(bay,iron,s*12,11.7,z-3,.067,3.8);
    ball(bay,red,s*12,13.6,z-3,.12,.12,.12);
    for(let k=-2;k<=2;k++){
      box(bay,glass,s*8.93,5.74,z+k*2.4,.15,1.14,2.26);
      box(bay,ice,s*8.83,6.2,z+k*2.4,.04,.043,2.1);
    }
    box(bay,rubber,s*9.28,2,z,.2,3.68,5.5);
    for(let j=0;j<8;j++)box(bay,steel,s*9.15,.52+j*.4,z,.13,.37,5);
    box(bay,light,s*9.09,4.12,z,.16,.13,4.3);
    for(const k of sides){
      box(bay,steel,s*9.23,2.45,z+5.42*k,.4,4.85,.44);
      box(bay,orange,s*9.22,2.55,z+k*3.95,.37,4.96,1.28);
      box(bay,rubber,s*9.01,1.3,z+k*3.95,.11,1.68,.68);
      box(bay,ice,s*8.94,1.6,z+k*3.95,.04,.24,.37);
    }
    mesh(bay,new T.PlaneGeometry(4.3,1.08),sector,s*11.95,7.22,z+6.51);
    for(let k=0;k<3;k++)tube(bay,steel,s*(10.4+k*.47),1.2,0,.21,30,'z');
    // Insulated conduit, service recesses and inset panels on the end walls.
    for(const k of sides){
      const end=z+k*6.04;
      box(bay,steel,s*11.95,2.85,end,4.39,3.65,.18);
      box(bay,pale,s*11.95,2.85,end+k*.1,4.12,3.37,.12);
      for(let j=0;j<5;j++)box(bay,iron,s*11.95,3.38+j*.16,end+k*.18,3.46,.087,.1);
      box(bay,orange,s*11.95,1.59,end+k*.2,4.14,.31,.084);
      for(const t of sides)tube(bay,steel,s*(12+2.38*t),2.57,end+k*.24,.11,4.88);
    }
    for(let j=0;j<8;j++){
      box(bay,steel,s*9.28,2.78,z-4.9+j*1.4,.063,4.29,.033);
      box(bay,iron,s*9.27,.62,z-4.9+j*1.4,.19,.24,1.26);
    }
    for(let k=0;k<7;k++){
      box(bay,orange,s*8.02,.98+k*.21,-13.172,1.11,.102,.04).rotation.z=.28;
    }
  }
  weld(bay);
  const gate=new T.Group();
  for(const s of sides){
    // Reinforced truss supports with hanging position lights.
    box(gate,iron,s*8.04,4.7,-14,1.1,9.6,1.14);
    box(gate,white,s*8.04,3.2,-14,1.44,6.32,1.62,.16);
    box(gate,orange,s*8.04,5.5,-14,1.48,1.08,1.66);
    box(gate,iron,s*8.04,3.15,-13.17,.82,2.96,.05);
    box(gate,ice,s*8.04,3.15,-13.13,.21,2.46,.06);
    box(gate,pale,s*6.68,8.58,-14,.76,4.65,1.07).rotation.z=s*.76;
    box(gate,light,s*6.68,8.58,-13.45,.12,3.64,.04).rotation.z=s*.76;
    for(let k=0;k<4;k++)box(gate,orange,s*(4.3+k*.4),10,-13.29,.21,.65,.08).rotation.z=-.41;
  }
  box(gate,iron,0,10,-14,17,.94,1.33);
  box(gate,pale,0,10.55,-14,17.5,.23,1.51);
  box(gate,ice,0,9.49,-14,11,.09,1.18);
  box(gate,steel,0,9.96,-13.14,6,1.68,.51,.14);
  mesh(gate,new T.PlaneGeometry(5.73,1.43),range,0,9.96,-12.87);
  weld(gate);
  const bridge=new T.Group(),core=new T.Group(),terminal=new T.Group();
  const plasma=lit(0x5bfaff);
  const arch=(p,m,x,y,z,r,thick)=>mesh(p,new T.TorusGeometry(r,thick,8,64),m,x,y,z);
  for(const s of sides){
    const x=10*s;
    for(let k=-1;k<=1;k++){
      box(bridge,iron,x,-4,k*10,2,8,1.5).rotation.x=.75;
      box(bridge,white,x,4,k*10,.19,10,.23).rotation.z=-s*.23;
    }
    box(bridge,iron,x*1.1,11,0,1.55,27,2.8);
    box(bridge,white,x*1.1,17,0,1.9,13,3);
    box(bridge,orange,x*1.1,20,0,2.03,1.6,3.15);
    box(bridge,ice,x*1.1,10,1.55,.28,16,.07);
    for(let j=0;j<4;j++)for(const k of sides){
      const dz=6+j*2.9,dy=17+j*1.4;
      box(bridge,steel,x*1.1,dy/2,k*dz/2,.13,Math.hypot(dy,dz),.13).rotation.x=-k*Math.atan2(dz,dy);
    }
    for(let i=-1;i<=1;i++){
      const z=i*10;
      tube(core,iron,14*s,5,z,4.5,18);
      tube(core,glass,14*s,9,z,4.72,12);
      for(let j=0;j<5;j++){
        tube(core,j===3?plasma:steel,14*s,2+j*3,z,4.91,.35);
        box(core,ice,9.27*s,8,z+j*.18,.05,9,.065);
      }
      tube(core,pale,14*s,15,z,5,1.9);
      tube(core,orange,14*s,14,z,5,.3);
      tube(core,rubber,14*s,17,z,3,3);
    }
    for(let j=0;j<2;j++)tube(core,steel,9*s,2+j*.7,0,.28,30,'z');
    box(terminal,iron,14*s,5,0,10,12,30);
    box(terminal,pale,14*s,4,0,10.2,8,30);
    for(let j=0;j<5;j++){
      box(terminal,glass,8.87*s,7,j*6-12,.33,4,5.8);
      box(terminal,light,8.6*s,8.7,j*6-12,.18,.12,5.5);
      box(terminal,orange,8.7*s,3,j*6-12,.5,6,.53);
    }
  }
  for(const p of [bridge,core,terminal])weld(p);
  const loop=new T.Group();
  for(const [r,mat,size] of [[8.8,steel,.84],[8.1,ice,.13],[9.6,orange,.24]])arch(loop,mat,0,3,0,r,size);
  for(let i=0;i<36;i++){
    const a=i*pi/18;
    box(loop,i%3?white:iron,8.92*Math.cos(a),3+8.92*Math.sin(a),0,1.4,1.36,1.98,.09).rotation.z=a;
  }
  weld(loop);
  const signs=[range,sign('SKYBRIDGE','#124c79','#ffffff'),sign('CORE    03','#007675','#ffffff'),sign('EXTRACT','#cd4211','#ffffff')];
  for(let i=-1;i<=18;i++){
    const zone=i<3?0:i<8?1:i<12?2:3;
    const span=deck.clone();span.userData.z=-30*i;
    span.add([bay,bridge,core,terminal][zone].clone());
    if(zone===2||i===15)span.add(loop.clone());
    if([0,3,8,12,14].includes(i)){
      const frame=gate.clone();
      for(const m of frame.children)if(m.material===range)m.material=signs[zone];
      span.add(frame);
    }
    scene.add(span);bays.push(span);
  }
  scene.remove(deck);
  // An orbital accelerator and a descending shuttle establish scale over the canyon.
  const orbit=group(scene);
  for(const r of [28,30,34])arch(orbit,steel,0,12,-95,r,1.1);
  arch(orbit,ice,0,12,-94,29,.36);
  for(let i=0;i<52;i++){
    const a=pi*i/26;
    box(orbit,i%4?white:orange,32*Math.cos(a),12+32*Math.sin(a),-95,6,3.2,4).rotation.z=a;
  }
  weld(orbit);
  // A distant comms array beyond the elevated roadway.
  const relay=group(scene);
  for(const s of sides){
    const x=s*17;
    box(relay,iron,x,3,-78,6,30,8);
    for(let i=0;i<4;i++){
      box(relay,pale,x,2+i*4,-78,6.9,2.8,9);
      box(relay,ice,x,3.42+i*4,-73.45,6.94,.12,.07);
    }
    box(relay,orange,x,17,-78,6.7,1.1,8.3);
    tube(relay,steel,x,21,-78,1.25,9);
    tube(relay,iron,x,26,-78,.31,10);
    tube(relay,red,x,31,-78,.34,.52);
    for(let j=0;j<3;j++)box(relay,white,x+2*s,22+j*2.46,-78,5,.46,.62);
    for(let j=0;j<2;j++){
      const cable=new T.QuadraticBezierCurve3(new V(-17,20+j*2,-78),new V(0,11+j*2,-78),new V(17,20+j*2,-78));
      if(s===1)mesh(relay,new T.TubeGeometry(cable,22,.081,5),iron,0,0,0);
    }
  }
  weld(relay);
  const shuttle=group(scene);
  box(shuttle,pale,0,0,0,5,3,14,1.2);
  box(shuttle,glass,0,.4,-6,4.75,2,3,.9);
  for(const s of sides){
    box(shuttle,iron,4*s,0,2,7,.8,5,.32).rotation.z=.15*s;
    tube(shuttle,white,7*s,.36,2,1.2,7,'z');
    tube(shuttle,orange,7*s,.36,4,1.26,1,'z');
    tube(shuttle,ice,7*s,.36,5.6,.9,.34,'z');
  }
  weld(shuttle);
  // Reflected sky, hangar windows and strip lights on brushed armor.
  const studio=texture(512,256,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    for(const [y,v] of [[0,'#538be3'],[.35,'#e8f4ff'],[.49,'#ffd6ab'],[.50,'#101728'],[.69,'#34455d'],[1,'#8894a0']])g.addColorStop(y,v);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=16){
      const y=75+rand()*52;c.fillStyle='#13233d';c.fillRect(x,y,15,156-y);
      c.fillStyle='#8befff';c.fillRect(x,y+5,13,1);
    }
    for(let x=0;x<w;x+=102){
      c.fillStyle='white';c.fillRect(x,54,62,12);c.fillRect(x,71,62,3);
      c.fillRect(x+42,144,7,48);
    }
  });
  studio.mapping=T.EquirectangularReflectionMapping;
  glass.envMap=studio;glass.combine=T.MixOperation;glass.reflectivity=.43;
  const brushed=texture(512,512,(c,w,h)=>{
    c.fillStyle='#eee';c.fillRect(0,0,w,h);
    for(let i=0;i<15500;i++){
      c.fillStyle=rand()<.45?'#ffffff71':'#4b50621a';
      c.fillRect(rand()*w,rand()*h,1+rand()*14,1);
    }
    for(let i=0;i<350;i++){
      c.strokeStyle='#65687958';c.beginPath();
      const x=rand()*w,y=rand()*h;
      c.moveTo(x,y);c.lineTo(x+rand()*13,y-rand()*4);c.stroke();
    }
  });
  brushed.wrapS=brushed.wrapT=T.RepeatWrapping;
  const alloy=(color,metalness,roughness)=>new T.MeshStandardMaterial({
    color,metalness,roughness,map:brushed,envMap:studio,envMapIntensity:1.32
  });
  const hull=alloy(0xd8e1f0,.43,.36),visor=alloy(0x172944,.82,.105),
    chrome=alloy(0xc9d8e8,.88,.23),graphite=alloy(0x374254,.73,.31),
    teal=alloy(0x037c9c,.46,.3),amber=alloy(0xff510a,.37,.27),carbon=alloy(0x202739,.42,.45);
  const halo=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#fff');g.addColorStop(.27,'#ffffff85');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  function glow(p,color,x,y,z,w,h){
    const sprite=new T.Sprite(new T.SpriteMaterial({color,map:halo,blending:T.AdditiveBlending,depthWrite:false}));
    sprite.scale.set(w,h,1);sprite.position.set(x,y,z);p.add(sprite);return sprite;
  }
  const shade=new T.MeshBasicMaterial({map:halo,color:0x09162c,transparent:true,depthWrite:false,opacity:.78});
  function shadow(p,w,d){
    const obj=mesh(p,new T.PlaneGeometry(w,d),shade,0,.032,0);
    obj.rotation.x=-pi/2;return obj;
  }
  const shield=ball(scene,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec3 cell; varying vec3 n; varying vec3 eye;void main(){cell=position;
      vec4 p=modelViewMatrix*vec4(position,1.);eye=-p.xyz;n=normalMatrix*normal;
      gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec3 cell; varying vec3 n;varying vec3 eye;void main(){
      float f=1.-abs(dot(normalize(n),normalize(eye)));
      vec2 p=vec2(atan(cell.z,cell.x)*3.82,cell.y*4.4);
      vec2 span=vec2(1.,1.73205);
      vec2 a=mod(p,span)-span*.5,b=mod(p-span*.5,span)-span*.5;
      vec2 q=abs(dot(a,a)<dot(b,b)?a:b);
      float d=max(q.x,dot(q,vec2(.5,.866025)));
      float line=smoothstep(.47-max(fwidth(d),.01),.498,d);
      gl_FragColor=vec4(.025,.75,1.,.021+.83*pow(f,3.)+line*(.048+.28*f));}`
  }),0,0,0,1.67,1.36,1.5);
  const shieldRing=mesh(scene,new T.TorusGeometry(1.57,.021,6,64),ice,0,0,0);
  shieldRing.rotation.x=1.34;
  shield.material.side=T.DoubleSide;
  const crate=group(scene);
  box(crate,gold,0,1.18,0,1.13,1.13,1.13,.103);
  for(const s of sides){
    box(crate,iron,s*.38,1.18,0,.123,1.18,1.18,.035);
    box(crate,hot,0,1.18+s*.401,.573,1,.096,.06);
    box(crate,light,s*.108,1.23,.59,.099,.365,.063,.021).rotation.z=s*.73;
  }
  box(crate,light,0,1.052,.59,.106,.272,.063);
  weld(crate);shadow(crate,2.6,2.1);glow(crate,0xff9112,0,1.15,-.45,3.15,3.15);
  const crates=[crate];
  for(let i=1;i<6;i++){const obj=crate.clone();scene.add(obj);crates.push(obj)}
  // Projectiles and warning strips share an impact point with the simulation.
  const bolt=group(scene);
  box(bolt,red,0,1.21,0,2.27,.28,.23,.1);
  for(const s of sides){
    box(bolt,light,0,1.21,s*.122,2.15,.075,.032);
    tube(bolt,rubber,s*1.07,1.21,0,.24,.58,'z');
    tube(bolt,red,s*1.07,1.21,.29,.17,.04,'z');
  }
  weld(bolt);glow(bolt,0xff1935,0,1.21,.18,4,1.23);
  const warnings=[];
  for(let i=0;i<4;i++){
    const beam=bolt.clone();scene.add(beam);
    const warning=group(scene);
    box(warning,new T.MeshBasicMaterial({color:0xff1233,transparent:true,opacity:.48,depthWrite:false}),0,.048,-10,2.38,.013,22);
    for(const s of sides)box(warning,red,s*1.17,.07,-10,.06,.04,22);
    for(let j=0;j<5;j++)for(const s of sides)
      box(warning,red,s*.38,.082,-3-j*3.6,.87,.04,.157).rotation.y=s*.48;
    weld(warning);warnings.push({beam,warning});
  }
  scene.remove(bolt);
  const beacon=group(scene);
  box(beacon,rubber,0,0,0,2.05,1.03,1,.26);
  box(beacon,white,0,.49,0,1.87,.23,1,.093);
  box(beacon,orange,0,-.49,0,1.8,.21,.9,.085);
  for(const s of sides){
    box(beacon,steel,s*1.17,.13,0,.37,.89,.81,.13);
    box(beacon,red,s*1.17,.13,.415,.12,.54,.03);
    box(beacon,iron,s*1.15,-.45,0,.26,.37,.38);
    box(beacon,ice,s*1.15,-.66,0,.23,.05,.28);
  }
  tube(beacon,steel,0,0,.52,.42,.39,'z');
  tube(beacon,rubber,0,0,.72,.34,.12,'z');
  tube(beacon,red,0,0,.79,.26,.061,'z');
  tube(beacon,light,0,0,.83,.122,.022,'z');
  weld(beacon);glow(beacon,0xff1534,0,0,.97,2.28,1.5);
  for(const s of sides){
    const fin=box(beacon,iron,s*.88,.013,.492,.136,.561,.106,.014);
    fin.rotation.z=-s*.24;
  }
  const rim=new T.DirectionalLight(0xaddbff,1.92);
  rim.position.set(-5,4,3);scene.add(rim);
  // Tapered octagonal shells with separate bevels, cuffs and flexible joints.
  function plate(p,m,x,y,z,w,h,d,taper=1){
    const points=[];
    for(const [v,k] of [[-.5,.77*taper],[-.37,taper],[.36,1],[.5,.81]])
      for(let i=0;i<8;i++){
        const a=(i+.5)*pi/4;
        points.push(.54*w*k*Math.sin(a),h*v,.54*d*k*Math.cos(a));
      }
    const idx=[];
    for(let i=0;i<24;i++){
      const j=i-i%8+(i+1)%8;
      idx.push(i,j,j+8,j+8,i+8,i);
    }
    for(let i=1;i<7;i++)idx.push(0,i+1,i,24,24+i,25+i);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    const uv=[];
    for(let i=0;i<points.length;i+=3)uv.push(points[i]+points[i+2],points[i+1]);
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(idx);
    const flat=geo.toNonIndexed();flat.computeVertexNormals();
    return mesh(p,flat,m,x,y,z);
  }
  // Layered, chamfered panels keep the outer silhouette sharp at close range.
  function panel(p,mat,points,z,thick,bevel=.008){
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
    const geo=new T.ExtrudeGeometry(shape,{depth:thick,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1});
    return mesh(p,geo,mat,0,0,z);
  }
  function boltHead(p,x,y,z,r=.019){
    tube(p,graphite,x,y,z,r,.014,'z');
    box(p,chrome,x,y,z-.008,r*1.26,r*.25,.003).rotation.z=.68;
  }
  const cloth=paint(0xe92f13,4);
  function pennant(parent,side){
    const geo=new T.PlaneGeometry(1,1,1,14);
    const mat=cloth.clone();mat.side=T.DoubleSide;
    const tail=mesh(parent,geo,mat,-.18,.827,.19);
    tail.frustumCulled=false;
    return (t,home)=>{
      const pos=geo.attributes.position;
      for(let i=0;i<=14;i++){
        const u=i/14,w=.079*(1-.44*u);
        const wave=Math.sin(t*5-u*6+side*.5);
        const x=-(home?.99:.54)*u+u*wave*.125+side*.11*u;
        const y=-.385*u*u+u*.095*wave+side*.117*u;
        const z=(home?.46:1.18)*u;
        pos.setXYZ(2*i,x,y+w,z);pos.setXYZ(2*i+1,x+.054*u,y-w,z-.05);
      }
      pos.needsUpdate=true;geo.computeVertexNormals();
    };
  }
  function badge(p,label,x,y,z,w,h,reverse=false){
    const map=texture(256,96,(c)=>{
      c.fillStyle='#112131';c.fillRect(0,0,256,96);
      c.fillStyle='#f9fcff';c.font='italic 900 69px "Arial Black", Arial';
      c.fillText(label,14,73,183);c.fillStyle='#ffa518';
      c.fillRect(215,15,20,64);
    });
    const m=mesh(p,new T.PlaneGeometry(w,h),new T.MeshPhongMaterial({map}),x,y,z);
    if(!reverse)m.rotation.y=pi;
    return m;
  }
  function operator(tank){
    const rig=group(scene),body=group(rig),head=group(body),chest=group(body);
    const suit=tank?teal:amber,trim=tank?ice:hot,k=tank?1.39:1;
    const legs=[],jets=[];
    body.position.y=1.08;
    head.position.set(0,1.05,-.055);
    head.scale.setScalar(tank?1.14:1);
    const tails=tank?[]:[pennant(body,-1),pennant(body,1)];
    plate(head,carbon,0,0,0,.438,.462,.441,.76);
    ball(head,visor,0,.024,-.089,.244,.202,.211);
    plate(head,tank?hull:suit,0,.165,.01,.467,.218,.484,.97);
    panel(head,graphite,[[-.135,-.09],[0,-.025],[.135,-.09],[.084,-.208],[0,-.248],[-.084,-.208]],-.29,.156);
    for(const s of sides){
      const mirror=pts=>pts.map(([x,y])=>[s*x,y]);
      // Wrap-around optical strip below an overlapping brow.
      panel(head,carbon,mirror([[.004,.061],[.201,.134],[.232,.076],[.155,-.015],[.038,-.021]]),-.317,.143);
      panel(head,trim,mirror([[.012,.033],[.202,.086],[.147,.027],[.033,.007]]),-.33,.017,.002);
      panel(head,light,mirror([[.033,.028],[.156,.063],[.12,.044],[.036,.022]]),-.334,.003,.001);
      panel(head,tank?hull:suit,mirror([[.008,.091],[.084,.239],[.209,.202],[.238,.114],[.171,.135]]),-.284,.199);
      panel(head,suit,mirror([[.203,.052],[.228,-.046],[.126,-.204],[.088,-.153],[.144,-.035]]),-.278,.184);
      panel(head,hull,mirror([[.199,.021],[.195,-.047],[.106,-.179],[.13,-.059]]),-.297,.081);
      tube(head,graphite,s*.223,.01,.017,.129,.077,'x');
      tube(head,chrome,s*.258,.01,.017,.091,.031,'x');
      tube(head,carbon,s*.276,.01,.017,.066,.018,'x');
      tube(head,trim,s*.289,.01,.017,.028,.011,'x');
      if(tank){
        box(head,graphite,s*.264,.075,0,.086,.317,.197,.023).rotation.x=-.14;
        box(head,trim,s*.268,.123,-.119,.026,.091,.027);
        plate(head,teal,s*.141,.259,.017,.106,.094,.356);
      }else{
        panel(head,amber,mirror([[.189,.064],[.361,.331],[.307,.154],[.226,-.03]]),-.072,.105);
        box(head,hot,s*.271,.162,-.084,.013,.146,.013).rotation.z=-s*.58;
      }
      box(head,graphite,s*.123,.112,.218,.096,.183,.048,.015);
      for(let j=0;j<3;j++)box(head,steel,s*.129,.059+j*.043,.244,.077,.019,.018);
    }
    panel(head,tank?teal:chrome,[[0,.053],[-.073,.18],[-.04,.272],[.04,.272],[.073,.18]],-.302,.225);
    for(let j=0;j<4;j++){
      box(head,rubber,0,-.093-j*.033,-.302,.167-j*.018,.021,.021,.005);
      box(head,chrome,0,-.086-j*.033,-.315,.139-j*.018,.005,.008);
    }
    box(head,trim,0,.064,.252,.143,.022,.017);
    box(head,graphite,0,.26,.017,.079,.041,.39,.015);
    weld(head);
    glow(head,tank?0x3beaff:0xff6f00,0,.048,-.351,.66,.22);
    plate(chest,carbon,0,.44,0,.65*k,.81,.43*k,.66);
    plate(chest,hull,0,.637,-.03,.8*k,.411,.52*k,.68);
    plate(chest,suit,0,.775,0,.75*k,.151,.46*k);
    plate(chest,rubber,0,.861,0,.396,.178,.392);
    plate(chest,tank?steel:suit,0,.867,0,.496,.128,.5);
    for(let j=0;j<3;j++)plate(chest,j===1?iron:rubber,0,.172+j*.103,-.035,.451*k,.126,.41*k,.91);
    plate(chest,iron,0,.035,0,.595*k,.194,.481*k);
    plate(chest,suit,0,.042,-.238*k,.208,.147,.071);
    for(const s of sides){
      box(chest,suit,s*.157*k,.626,-.288*k,.321*k,.148,.097,.032).rotation.z=s*.37;
      box(chest,trim,s*.138*k,.612,-.34*k,.249*k,.032,.021,.01).rotation.z=s*.37;
      plate(chest,tank?teal:hull,s*.325*k,.031,0,.178*k,.294,.34,.88).rotation.z=s*.16;
      box(chest,carbon,s*.218*k,.576,.286*k,.248,.598,.28,.066).rotation.z=-s*.137;
      for(let j=0;j<4;j++)box(chest,steel,s*(.202+j*.012)*k,.465+j*.07,.436*k,.179,.035,.045).rotation.z=-s*.137;
      plate(chest,suit,s*.236*k,.877,.3*k,.26,.21,.311);
      tube(chest,iron,s*.194*k,.277,.323*k,.125,.185);
      tube(chest,trim,s*.194*k,.18,.323*k,.092,.028);
      if(tank){
        box(chest,carbon,s*.51,.885,.285,.28,.46,.41,.061).rotation.x=.237;
        for(let j=0;j<3;j++)box(chest,ice,s*.51,.81+j*.08,.512,.181,.027,.037);
      }else{
        box(chest,suit,s*.314,.813,.268,.099,.58,.19,.027).rotation.z=-s*.52;
        box(chest,hot,s*.398,.986,.377,.058,.145,.023).rotation.z=-s*.52;
      }
    }
    for(const z of [-.349,.455]){
      tube(chest,carbon,0,.568,z*k,.151,.073,'z');
      tube(chest,steel,0,.568,z*k,.13,.081,'z');
      tube(chest,trim,0,.568,z*k,.093,.088,'z');
      tube(chest,light,0,.568,z*k,.055,.095,'z');
    }
    for(const s of sides){
      for(let j=0;j<3;j++){
        box(chest,s===1?trim:steel,s*.316*k,.525+j*.057,-.247*k,.077,.017,.028);
        box(chest,carbon,s*.325*k,.124-j*.055,.168*k,.124,.028,.082);
      }
      box(chest,steel,s*.269*k,.243,.401*k,.042,.084,.022);
      box(chest,trim,s*.229*k,.846,.462*k,.117,.022,.023);
    }
    arch(chest,carbon,0,.568,.494*k,.114,.014);
    if(!tank){
      for(let j=0;j<3;j++)plate(chest,cloth,0,.866+j*.044,0,.746-j*.075,.102,.628-j*.037).rotation.z=j%2?.107:-.092;
    }else{
      plate(chest,graphite,0,.88,0,1.067,.251,.68,.87);
      for(const s of sides){
        box(chest,teal,s*.413,.99,.18,.259,.264,.62,.056).rotation.z=s*.15;
        tube(chest,chrome,s*.417,1.095,.372,.069,.336,'z');
      }
    }
    for(const s of sides){
      for(let j=0;j<3;j++){
        const y=.188+j*.092;
        box(chest,graphite,s*(.163+j*.009)*k,y,-.213*k,.18*k,.075,.048,.012).rotation.z=-s*.21;
        box(chest,steel,s*.182*k,y,-.239*k,.095*k,.012,.012).rotation.z=-s*.21;
      }
      box(chest,carbon,s*.239*k,.045,-.21*k,.157,.154,.111,.017);
      box(chest,graphite,s*.239*k,.078,-.264*k,.15,.073,.024,.009);
      boltHead(chest,s*.239*k,.074,-.282*k,.012);
      box(chest,chrome,s*.289*k,.547,-.286*k,.038,.113,.021).rotation.z=-s*.4;
      for(let j=0;j<3;j++)box(chest,trim,s*(.253+j*.036)*k,.735,-.29*k,.012,.037,.018).rotation.z=-.41;
      for(const z of [-.386,.497]){
        for(let j=0;j<5;j++){
          const a=(j+.5)*pi/5;
          box(chest,chrome,s*Math.sin(a)*.123,.568+Math.cos(a)*.123,z*k,.042,.019,.023).rotation.z=-s*a;
        }
      }
      tube(chest,graphite,s*.19*k,.352,.395*k,.083,.17,'z');
      tube(chest,trim,s*.19*k,.352,.487*k,.052,.024,'z');
    }
    box(chest,carbon,0,.041,-.28*k,.132,.098,.031,.009);
    for(let j=-1;j<=1;j++)box(chest,chrome,j*.033,.041,-.298*k,.016,.051,.012).rotation.z=-.27;
    weld(chest);
    for(const z of [-.417,.534])glow(chest,tank?0x23faff:0xff8526,0,.568,z*k,.51,.51);
    for(const s of sides){
      const leg=group(rig);legs.push(leg);
      leg.position.set(s*.195*k,1.054,0);
      leg.scale.set(k,1,k);
      plate(leg,rubber,0,-.254,0,.272,.498,.314,.78);
      plate(leg,hull,s*.032,-.233,-.018,.274,.356,.322,.79);
      box(leg,suit,s*.148,-.221,0,.083,.252,.18,.03);
      tube(leg,carbon,0,-.507,0,.144,.284,'x');
      tube(leg,steel,s*.14,-.507,0,.089,.03,'x');
      plate(leg,suit,0,-.501,-.131,.218,.24,.142,.73);
      plate(leg,carbon,0,-.736,.025,.25,.388,.285,.75);
      plate(leg,hull,0,-.725,-.022,.285,.35,.327,.674);
      plate(leg,suit,0,-.705,.153,.242,.28,.188,.704);
      box(leg,trim,0,-.653,.246,.135,.036,.021);
      box(leg,carbon,0,-.936,-.04,.277,.205,.476,.064);
      box(leg,suit,0,-.931,-.205,.286,.12,.229,.04);
      box(leg,steel,0,-1.012,-.048,.285,.062,.48,.025);
      plate(leg,graphite,0,-.369,0,.278,.071,.317);
      plate(leg,graphite,0,-.85,.004,.256,.08,.351);
      panel(leg,graphite,[[-.115,-.441],[0,-.402],[.114,-.441],[.083,-.558],[0,-.616],[-.08,-.558]],-.221,.101);
      panel(leg,suit,[[-.078,-.46],[0,-.43],[.078,-.46],[.061,-.532],[0,-.565],[-.061,-.532]],-.235,.051);
      box(leg,light,0,-.49,-.249,.089,.015,.018);
      for(let j=0;j<3;j++)box(leg,graphite,0,-.638-j*.049,-.18,.141,.022,.041).rotation.z=s*.16;
      for(let j=0;j<4;j++)box(leg,rubber,0,-1.044,-.237+j*.114,.279,.032,.063);
      tube(leg,chrome,s*.173,-.507,0,.061,.026,'x');
      tube(leg,carbon,s*.192,-.507,0,.043,.018,'x');
      weld(leg);
      jets.push(glow(leg,tank?0x21eaff:0xff6d1b,0,-.843,.238,.45,1.02));
      const arm=group(body);arm.position.set(s*.473*k,.682,0);
      arm.scale.setScalar(tank?1.43:1);
      tube(arm,rubber,0,-.143,0,.129,.383);
      plate(arm,suit,s*.035,.037,0,.387,.36,.493,1.11).rotation.z=s*.18;
      plate(arm,hull,s*.035,.141,.007,.399,.188,.513,1.06).rotation.z=s*.16;
      box(arm,carbon,s*.234,.01,0,.04,.185,.274,.014);
      for(let j=0;j<3;j++)box(arm,trim,s*.258,.012,-.062+j*.062,.018,.11,.029).rotation.x=.36;
      tube(arm,iron,0,-.347,0,.137,.251,'x');
      plate(arm,hull,0,-.379,-.18,.284,.351,.276,.83).rotation.x=1.21;
      box(arm,carbon,0,-.449,-.389,.19,.192,.188,.039);
      if(tank&&s<0){
        plate(arm,teal,-.154,-.341,-.232,.166,.572,.484);
        for(const j of sides)box(arm,ice,-.246,-.337,-.23+j*.149,.041,.373,.036);
      }
      const mirrored=pts=>pts.map(([x,y])=>[s*x,y]);
      // Armored shoulders and knuckles with inset fasteners and clearance gaps.
      panel(arm,carbon,mirrored([[-.109,.087],[.14,.165],[.241,.063],[.212,-.106],[.067,-.145],[-.095,-.083]]),-.249,.089);
      panel(arm,suit,mirrored([[-.08,.069],[.133,.13],[.209,.051],[.186,-.069],[.05,-.108],[-.071,-.051]]),-.264,.051);
      for(let j=0;j<3;j++)box(arm,trim,s*(.033+j*.048),.002,-.279,.023,.075,.014).rotation.z=-.373;
      boltHead(arm,-s*.035,-.01,-.281,.015);
      if(tank){
        panel(arm,graphite,mirrored([[-.149,.169],[-.083,.31],[.175,.32],[.329,.195],[.31,-.061],[.224,-.164],[.241,.097]]),-.205,.472);
        panel(arm,hull,mirrored([[-.175,.145],[-.097,.267],[.147,.279],[.299,.178],[.294,.011],[.238,.079],[.152,.16]]),-.271,.427);
        for(let j=0;j<3;j++)box(arm,carbon,s*.069,.315,.114-j*.112,.19,.037,.071,.009);
        for(let j=0;j<2;j++)box(arm,teal,s*.273,-.098-j*.074,-.006,.129,.074,.386,.018).rotation.z=-s*.38;
        badge(arm,'08',s*.066,.221,-.284,.132,.05);
        box(arm,teal,s*.061,.115,.253,.358,.317,.107,.042);
        for(let j=0;j<3;j++)box(arm,graphite,s*.06,.07+j*.067,.308,.24,.035,.029);
      }else{
        panel(arm,suit,mirrored([[-.103,.159],[-.023,.248],[.159,.267],[.286,.211],[.237,.142]]),-.155,.402);
        box(arm,graphite,s*.049,.088,.227,.255,.223,.106,.021);
        badge(arm,'RFT',s*.048,.094,.283,.213,.08,true);
      }
      for(let j=0;j<4;j++){
        box(arm,graphite,(j-1.5)*.046,-.454,-.485,.043,.12,.055,.009);
        box(arm,steel,(j-1.5)*.046,-.425,-.513,.031,.031,.014,.004);
      }
      box(arm,graphite,-s*.1,-.403,-.449,.067,.089,.124,.016).rotation.z=-s*.52;
      weld(arm);
      arm.rotation.x=s>0?.18:-.42;
    }
    const weapon=group(body),gun=group(weapon);
    weapon.position.set(.475*k,tank?.325:.443,-.341);
    const length=tank?1.9:1.586;
    if(tank){
      tube(gun,iron,0,0,-.547,.289,1.38,'z');
      for(let j=0;j<6;j++){
        const a=j*pi/3;
        box(gun,j%2?hull:suit,.274*Math.cos(a),.274*Math.sin(a),-.487,.097,.251,1.14,.042).rotation.z=a;
        tube(gun,steel,.179*Math.cos(a),.179*Math.sin(a),-1.416,.057,.681,'z');
      }
      for(const z of [-1.118,-1.664,-1.806])tube(gun,z===-1.664?ice:carbon,0,0,z,.295,.115,'z');
      tube(gun,ice,0,0,-1.87,.143,.05,'z');
      tube(gun,light,0,0,-1.897,.083,.009,'z');
    }else{
      box(gun,rubber,0,.015,-.412,.203,.252,1.23,.024);
      box(gun,hull,0,.077,-.614,.237,.19,.834,.027);
      box(gun,suit,0,.113,-.73,.244,.089,.627,.014);
      box(gun,iron,0,-.16,-.28,.134,.377,.193,.015).rotation.x=-.23;
      for(const s of sides)box(gun,hot,s*.118,.036,-.672,.022,.039,.516);
      box(gun,carbon,0,.218,-.379,.094,.138,.12);
      tube(gun,iron,0,.303,-.383,.094,.401,'z');
      tube(gun,hot,0,.303,-.178,.065,.024,'z');
      tube(gun,steel,0,0,-1.254,.067,.564,'z');
      tube(gun,carbon,0,0,-1.44,.114,.269,'z');
      tube(gun,hot,0,0,-1.576,.067,.023,'z');
    }
    for(const s of sides){
      for(let j=0;j<6;j++){
        box(gun,carbon,s*(tank?.301:.123),tank?.067:.119,-.885+j*.052,.029,.067,.029,.006).rotation.x=.24;
        box(gun,steel,s*.067,tank?.327:.181,-.98+j*.063,.065,.035,.039,.005);
      }
      if(tank){
        box(gun,ice,s*.186,.251,-.504,.043,.044,.682);
        box(gun,steel,s*.12,.298,-.769,.066,.078,.39);
        tube(gun,rubber,s*.267,0,-.926,.041,.12,'x');
      }else{
        tube(gun,rubber,0,.303,-.37+s*.128,.104,.033,'z');
        box(gun,steel,s*.087,.121,-.086,.042,.071,.204);
      }
    }
    if(tank)tube(gun,steel,0,0,-1.393,.228,.142,'z');
    else for(let j=0;j<4;j++)tube(gun,iron,0,0,-1.238-j*.036,.092,.02,'z');
    if(tank){
      for(let j=0;j<12;j++){
        const a=j*pi/6,x=Math.cos(a),y=Math.sin(a);
        box(gun,graphite,.302*x,.302*y,-1.754,.063,.087,.246,.014).rotation.z=a;
        box(gun,chrome,.308*x,.308*y,-1.855,.06,.069,.031,.009).rotation.z=a;
        tube(gun,chrome,.216*x,.216*y,-1.864,.024,.029,'z');
        if(j%2===0)tube(gun,rubber,.216*x,.216*y,-1.882,.013,.022,'z');
        box(gun,teal,.288*x,.288*y,-1.065,.073,.109,.218,.019).rotation.z=a;
      }
      for(const z of [-1.17,-1.5,-1.61])tube(gun,chrome,0,0,z,.256,.041,'z');
      arch(gun,chrome,0,0,-1.878,.164,.016);
      tube(gun,graphite,0,0,-1.36,.128,.483,'z');
      for(let i=0;i<5;i++)tube(gun,ice,0,0,-1.238-i*.067,.134,.032,'z');
      for(const s of sides){
        box(gun,graphite,s*.322,-.036,-.529,.041,.115,.6,.013);
        for(let j=0;j<7;j++)box(gun,steel,s*.352,-.033,-.759+j*.076,.026,.092,.027).rotation.x=.33;
        tube(gun,carbon,s*.208,.241,-.479,.055,.472,'z');
        tube(gun,chrome,s*.208,.241,-.449,.036,.57,'z');
        box(gun,ice,s*.186,.284,-.475,.021,.03,.424);
      }
      badge(gun,'ATLAS',0,.307,-.274,.19,.071,true).rotation.x=-pi/2;
    }else{
      for(const z of [-1.586,-1.489,-1.367,-1.312])tube(gun,chrome,0,0,z,.121,.021,'z');
      for(let i=0;i<8;i++){
        const a=i*pi/4,x=Math.cos(a),y=Math.sin(a);
        box(gun,graphite,x*.112,y*.112,-1.429,.024,.041,.247,.006).rotation.z=a;
        box(gun,chrome,x*.106,.303+y*.106,-.194,.023,.044,.071,.006).rotation.z=a;
      }
      tube(gun,carbon,0,.303,-.161,.094,.063,'z');
      tube(gun,visor,0,.303,-.126,.075,.014,'z');
      arch(gun,hot,0,.303,-.117,.056,.003);
      for(const s of sides){
        tube(gun,graphite,s*.101,.303,-.359,.045,.055,'x');
        tube(gun,chrome,s*.131,.303,-.359,.029,.019,'x');
        box(gun,graphite,s*.123,.049,-.277,.037,.134,.204,.012);
        for(let j=0;j<5;j++)box(gun,chrome,s*.146,.059,-.341+j*.035,.013,.094,.012).rotation.x=.38;
        box(gun,carbon,s*.12,-.035,-.786,.074,.09,.402,.011);
      }
      badge(gun,'RIFT',-.126,.109,-.517,.145,.055,true).rotation.y=-pi/2;
      tube(gun,graphite,0,.41,-.356,.056,.053);
      tube(gun,chrome,0,.438,-.356,.042,.012);
    }
    if(!tank){
      box(gun,graphite,0,.133,.043,.229,.053,.224,.011);
      for(let i=0;i<5;i++)box(gun,chrome,0,.165,.119-i*.036,.184,.017,.015);
      tube(gun,hot,0,0,-1.602,.073,.024,'z');
    }
    weld(gun);
    const muzzle=new T.Object3D();muzzle.name='muzzle';gun.add(muzzle);muzzle.position.z=-length;
    glow(gun,tank?0x0beaff:0xff6b18,0,0,-length-.022,tank?.75:.28,tank?.72:.27);
    const flash=glow(muzzle,tank?0x29faff:0xffb226,0,0,0,1,1);
    const foot=shadow(scene,2.16*k,2.04);
    for(const s of sides){
      const contact=shadow(foot,.44,.49);
      contact.rotation.x=0;contact.position.set(s*.193,0,.001);
    }
    return {rig,body,head,legs,weapon,gun,muzzle,flash,foot,jets,tails};
  }
  const dps=operator(false),tank=operator(true);
  tank.rig.scale.setScalar(1.16);
  const drones=[];
  const enemy=group(scene);
  for(const s of sides){
    box(enemy,red,1.25*s,.29,0,.42,1.48,.61,.085).rotation.z=-s*.45;
    box(enemy,rubber,1.66*s,.74,0,.312,.69,.78,.07).rotation.z=-s*.45;
    box(enemy,red,1.68*s,.71,.405,.19,.45,.046).rotation.z=-s*.45;
  }
  arch(enemy,red,0,0,-.22,1.06,.046);
  for(const s of sides){
    for(let j=0;j<3;j++){
      box(enemy,chrome,s*(.861+j*.06),-.173+j*.157,.525,.098,.12,.083).rotation.z=-s*.35;
      box(enemy,graphite,s*(1.36+j*.07),.345+j*.152,.357,.282,.09,.047).rotation.z=-s*.43;
    }
    tube(enemy,steel,s*1.17,-.645,0,.233,.121);
    tube(enemy,ice,s*1.17,-.714,0,.163,.059);
  }
  arch(enemy,chrome,0,0,.738,.357,.047);
  arch(enemy,red,0,0,.817,.302,.018);
  weld(enemy);beacon.add(enemy);
  const hurt=new T.MeshBasicMaterial({color:0xffcb54});
  for(let i=0;i<3;i++){
    const obj=beacon.clone();scene.add(obj);
    const bar=box(obj,hurt,0,1.39,0,2,.092,.052);
    drones.push({obj,bar});
  }
  scene.remove(beacon);
  const trail=group(scene);
  const paths=Array.from({length:25},()=>box(trail,ice,0,.09,0,.094,.035,.61));
  const rays=[hot,ice].map(mat=>{
    const line=group(scene);
    const shell=new T.MeshBasicMaterial({color:mat.color,transparent:true,opacity:.34,depthWrite:false,blending:T.AdditiveBlending});
    const r=mat===hot?.027:.065;
    tube(line,light,0,0,0,r,1);
    tube(line,shell,0,0,0,r*3,1);
    return line;
  });
  const sparks=Array.from({length:24},()=>box(scene,hot,0,0,0,.053,.058,.288));
  const flare=glow(scene,0xff7622,0,0,0,4,4);
  const bloom=arch(scene,hot,0,0,0,1,.048);
  const flurry=new T.BufferGeometry(),flakes=[];
  for(let i=0;i<520;i++)flakes.push(rand()*44-22,rand()*14,rand()*60-48);
  flurry.setAttribute('position',new T.Float32BufferAttribute(flakes,3));
  const snow=new T.Points(flurry,new T.PointsMaterial({color:0xffffff,size:.045,opacity:.74,transparent:true,depthWrite:false}));
  scene.add(snow);
  let width,height;
  function resize(w,h){
    width=w;height=h;camera.aspect=w/h;
    renderer.setPixelRatio(Math.min(1.6,devicePixelRatio,Math.sqrt(2050000/(w*h))));
    renderer.setSize(w,h,false);
    target.setSize(canvas.width,canvas.height);
    resolve.uniforms.pixel.value.set(1/canvas.width,1/canvas.height);
  }
  let fps=false;
  const handsets=[dps,tank].map((op,i)=>{
    const hold=group(scene),weapon=op.gun.clone();
    hold.add(weapon);
    const glove=group(hold);
    box(glove,carbon,-.18,-.22,-.65,.24,.26,.27,.069);
    for(let j=0;j<4;j++)box(glove,steel,-.24,-.19,-.79+j*.083,.115,.186,.068,.021);
    plate(glove,i?teal:amber,-.339,-.329,-.44,.34,.58,.344,.82).rotation.x=-1.14;
    plate(glove,carbon,-.389,-.545,-.119,.338,.62,.32,.87).rotation.x=-1.02;
    plate(glove,hull,-.435,-.703,.12,.413,.48,.412,.83).rotation.x=-1.02;
    for(let j=0;j<3;j++)box(glove,i?ice:hot,-.354,-.274-j*.033,-.332+j*.063,.13,.041,.031,.007).rotation.x=-1.02;
    const cuff=plate(glove,graphite,-.362,-.419,-.282,.374,.132,.364,.94);
    cuff.rotation.x=-1.087;
    for(let j=0;j<3;j++){
      box(glove,graphite,-.341,-.185-j*.032,-.519+j*.068,.214,.054,.051,.013).rotation.x=-1.14;
      box(glove,i?ice:hot,-.349,-.16-j*.032,-.504+j*.068,.113,.014,.025).rotation.x=-1.14;
    }
    weld(glove);
    box(weapon,rubber,0,.1,.208,.234,.27,.079,.034);
    for(let j=0;j<3;j++)box(weapon,i?ice:hot,0,.035+j*.06,.253,.136,.021,.019);
    const muzzle=weapon.getObjectByName('muzzle');
    return {hold,weapon,muzzle};
  });
  function chase(x,guard){
    camera.clearViewOffset();
    const a=camera.aspect,vertical=a<1;
    camera.fov=vertical?69:57;
    const d=Math.max(5.68,vertical?4.93/a:7.6/a)+(guard?.98:0);
    camera.position.set(x*(vertical?.93:.78)+(guard?(vertical?-.82:-1.11):(vertical?.84:1.534)),3.37+(d-5.68)*.276,d);
    camera.rotation.set(-Math.atan2(camera.position.y-1.48,d)+.182,0,0);
    if(fps){
      camera.fov=vertical?84:73;
      camera.position.set(x+(guard?1.13:0),2.36,vertical?1.36:.28);
      camera.rotation.x=vertical?-.18:-.155;
    }
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  const ray=new T.Raycaster();
  function enemies(t,guard,visit){
    for(let i=0;i<15;i++){
      const dt=105+76*i-t;
      if(dt<0||dt>152)continue;
      const pos=new V((guard?-1:1)*(Math.sin(i*4.6+.55)*3.86+Math.sin(t*.032+i)*.84),3.32+.71*Math.sin(i*2.73+t*.039),-6.8-dt*.187);
      visit(i,pos);
    }
  }
  function boltPos(at,l,t){return new V(l*lane,1.21,(t-at)*.32)}
  function shoot(f,aim){
    const t=f.tick;
    chase(f.x*lane,f.guard);
    ray.setFromCamera(aim,camera);
    let end=ray.ray.at(68,new V()),id,intercept;
    const sphere=new T.Sphere();
    function check(p,i,at){
      if(p&&p.distanceToSquared(camera.position)<end.distanceToSquared(camera.position)){
        end=p;id=i;intercept=at;
      }
    }
    enemies(t,f.guard,(i,p)=>{if(!f.down.has(i))check(ray.ray.intersectSphere(sphere.set(p,1.26),new V()),i)});
    if(f.guard)for(const [at,l] of course.fire){
      if(at<t||at-t>80||f.stopped.has(at))continue;
      const bounds=new T.Box3().setFromCenterAndSize(boltPos(at,l,t),new V(2.58,.77,.78));
      check(ray.ray.intersectBox(bounds,new V()),undefined,at);
    }
    return {at:t,end,id,intercept};
  }
  function pose(op,x,z,bob,bank,home,tankMode,aim,t,shot){
    const {rig,body,head,legs,weapon,gun,muzzle,flash,foot,jets}=op;
    const view=handsets[+tankMode];
    const local=fps&&!home&&(!tank.rig.visible||tankMode);
    rig.visible=foot.visible=!local;
    view.hold.visible=local;
    rig.position.set(x,home?.014:.21+.048*bob,z);
    rig.rotation.y=home?(tankMode?pi+.44:pi-.47):0;
    body.rotation.set(home?-.065:-.167,home?0:-.13*bank,home?0:-.22*bank);
    head.rotation.set(home?.01:.14,home?(tankMode?-.4:.38):-.24*aim.x,0);
    foot.position.set(x,.027,z);
    for(let i=0;i<2;i++){
      legs[i].rotation.set(home?(i?.09:-.09):(i?-.56:-.18)+.065*bob,0,(i?1:-1)*(home?.225:.14));
      jets[i].visible=!home;
    }
    const age=shot?t-shot.at:99;
    const kick=age<7?(1-age/7):0;
    weapon.position.x=(tankMode?.66:.475)+(home?0:tankMode?.343:.226);
    weapon.position.y=home?(tankMode?.325:.443):.624;
    weapon.rotation.set(home?(tankMode?-.444:-.652):.22+.49*aim.y+kick*.12,home?(tankMode?.055:.13):-.53*aim.x,0);
    gun.position.z=kick*(tankMode?.26:.115);
    flash.visible=age<5;
    flash.scale.setScalar((tankMode?2.1:1.33)*kick);
    if(local){
      const {hold,weapon,muzzle}=view;
      const offset=camera.aspect<1?.218:.31;
      hold.position.set(offset,-.285,-.55).applyMatrix4(camera.matrixWorld);
      ray.setFromCamera(aim,camera);
      const dir=ray.ray.direction.clone();
      dir.x=dir.x*.77-offset*.33;
      dir.y=dir.y*.67+.053+kick*.082;
      hold.quaternion.setFromUnitVectors(new V(0,0,-1),dir.normalize());
      hold.scale.setScalar(tankMode?.44:.51);
      weapon.position.z=gun.position.z;
      muzzle.children[0].visible=flash.visible;
      muzzle.children[0].scale.copy(flash.scale);
    }
    const beam=rays[+tankMode];
    beam.visible=age<(tankMode?9:5);
    if(beam.visible){
      const from=(local?view.muzzle:muzzle).getWorldPosition(new V());
      const delta=shot.end.clone().sub(from);
      beam.position.copy(from).addScaledVector(delta,.5);
      beam.scale.y=delta.length();
      beam.quaternion.setFromUnitVectors(new V(0,1,0),delta.normalize());
    }
  }
  function draw(t,f,phase,reduced,time,event,aim={x:0,y:0}){
    const home=!f,guard=phase==='guard',vertical=camera.aspect<1;
    const x=home?0:f.route[t]*lane,bob=reduced?0:Math.sin(time*.0037);
    const dist=t*step;
    for(const update of dps.tails)update(reduced?0:time*.001,home);
    for(const span of bays){
      const z=span.position.z=span.userData.z+dist;
      span.visible=z<32&&z>-123;
    }
    towers.position.set(-x*.11,0,(dist%60)*.12);
    orbit.rotation.z=reduced?0:t*.0014;
    shuttle.position.set(Math.sin(t*.011)*28,16+bob,-37+Math.cos(t*.013)*12);
    shuttle.rotation.set(.05,-1.1+t*.003,.12*bob);
    snow.visible=!reduced;
    snow.position.z=dist%12;snow.position.y=-((time*.001)%3);
    shuttle.visible=!home;
    const bank=home||reduced?0:x/lane-f.route[Math.max(0,t-6)];
    tank.rig.visible=tank.foot.visible=home||guard;rays[1].visible=false;
    handsets[1].hold.visible=false;
    if(home){
      camera.clearViewOffset();camera.fov=vertical?47:40;
      const d=vertical?Math.max(7.3,5.64/camera.aspect):Math.max(5.75,10.63/camera.aspect);
      camera.position.set(.08+bob*.13,1.28,d);
      camera.lookAt(.04,1.4,0);
      camera.setViewOffset(width,height,vertical?0:-width*.195,vertical?height*.191:height*-.043,width,height);
      camera.updateProjectionMatrix();
      pose(dps,-.81,.47,bob,0,true,false,aim,t);
      pose(tank,.74,-.14,bob,0,true,true,aim,t);
    }else{
      chase(x,guard);
      const echo=guard?f.echoShots.findLast(s=>s.at<=t):f.last;
      pose(dps,x,guard?-3.12:0,bob,bank,false,false,guard?{x:0,y:0}:aim,t,phase==='rewind'?null:echo);
      if(guard)pose(tank,x+(vertical?.63:.91),0,bob,bank,false,true,aim,t,f.last);
    }
    shield.visible=shieldRing.visible=guard&&t<f.shieldUntil;
    shield.scale.set(2.31,2.04,3.66);shield.position.set(x,1.51,-1.54);
    shieldRing.scale.set(1.44,2.15,1);shieldRing.position.copy(shield.position);
    let count=0;
    if(!home)for(const [at,track] of course.cargo){
      if(at<=t||at-t>134)continue;
      const obj=crates[count++];obj.visible=true;
      obj.position.set(track*lane,0,(t-at)*step);
      obj.rotation.y=reduced?0:Math.sin((at-t)*.04)*.24;
    }
    for(;count<crates.length;count++)crates[count].visible=false;
    count=0;
    if(!home)for(const [at,track] of course.fire){
      const dt=at-t;if(dt<0||dt>80||f.stopped.has(at))continue;
      const {beam,warning}=warnings[count++];
      beam.visible=warning.visible=true;
      beam.position.set(track*lane,0,-dt*.32);warning.position.x=track*lane;
    }
    for(;count<warnings.length;count++)warnings[count].beam.visible=warnings[count].warning.visible=false;
    count=0;
    if(!home)enemies(t,guard,(i,pos)=>{
      if(f.down.has(i))return;
      const {obj,bar}=drones[count++];
      obj.visible=true;obj.position.copy(pos);obj.rotation.z=bob*.083;
      bar.scale.x=1-(f.damage[i]||0)/3;
    });
    for(;count<drones.length;count++)drones[count].obj.visible=false;
    trail.visible=guard;
    if(guard)paths.forEach((p,i)=>{
      const k=t+i*3;p.visible=k<=duration;
      if(p.visible)p.position.set(f.route[k]*lane,.093,-i*3*step);
    });
    const hit=phase!=='rewind'&&f?.impact,blast=hit&&t>=hit.at&&t-hit.at<16;
    const age=blast?t-hit.at:event?t-event.at:-1;
    bloom.visible=!!blast&&!!(hit.kill||hit.intercept)&&!reduced;
    if(bloom.visible){
      bloom.material=hit.intercept?ice:hot;
      bloom.position.copy(hit.end);bloom.scale.setScalar(.43+age*.14);
    }
    flare.visible=!!blast;
    if(blast){flare.position.copy(hit.end);flare.scale.setScalar((1-age/16)*(hit.kill?7:2.5))}
    for(let i=0;i<sparks.length;i++){
      const spark=sparks[i];
      spark.visible=!reduced&&age>=0&&age<16;
      if(!spark.visible)continue;
      const a=i*2.4,r=.26+age*(.046+i*.004);
      spark.material=blast?(i%3?hot:light):event.name==='hit'?red:event.name==='block'?ice:hot;
      spark.position.set(blast?hit.end.x:f.route[event.at]*lane,blast?hit.end.y:1.3,blast?hit.end.z:0);
      spark.position.add(new V(r*Math.cos(a),r*Math.sin(a)-age*age*.002,age*.092));
      spark.rotation.set(a+age*.12,a,0);spark.scale.set(.044,.044,.287).multiplyScalar(1-age/16);
    }
    renderer.setRenderTarget(target);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    renderer.render(screen,ortho);
  }
  return {resize,draw,shoot,setView(value){fps=value}};
}
