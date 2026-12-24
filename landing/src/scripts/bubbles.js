// Real-time sea life layer for landing chapters: glassy bubbles + swimming fish.
// Bubbles drift up, wobble, and swirl around the pointer. Runs on WebGL with a
// Canvas2D fallback, pauses off screen, caps pixel ratio, and stays off when the
// visitor prefers reduced motion (unless they turn motion on).
import {WebGLRenderer,Scene,OrthographicCamera,Mesh,PlaneGeometry,ShaderMaterial,Shape,ShapeGeometry,DoubleSide} from 'three';

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const motionOn=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motionOptIn==='true';

/* ---------------- Bubbles ---------------- */
const bubbleVertex=`varying vec2 vP;void main(){vP=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;
const bubbleFragment=`uniform float uTime;uniform float uSeed;uniform float uOpacity;varying vec2 vP;
void main(){
 vec2 p=vP;
 float ang=atan(p.y,p.x);
 float wob=1.0+0.055*sin(ang*2.0+uTime*2.1+uSeed)+0.032*sin(ang*3.0-uTime*1.7+uSeed*1.9);
 vec2 q=p/wob;
 float r2=dot(q,q);
 if(r2>1.0)discard;
 float z=sqrt(1.0-r2);
 vec3 n=normalize(vec3(q.x,q.y,z+0.06));
 float fres=pow(1.0-n.z,2.5);
 // Reflected sky / water environment.
 vec3 R=reflect(vec3(0.0,0.0,-1.0),n);
 vec3 env=mix(vec3(0.02,0.10,0.17),vec3(0.52,0.84,1.0),smoothstep(-0.55,0.85,R.y));
 env+=vec3(0.35,0.55,0.62)*smoothstep(0.55,0.98,R.y)*0.9;
 env+=vec3(0.10,0.52,0.60)*smoothstep(0.2,-0.9,R.y)*0.55;
 // Thin-film rainbow on the rim (soap-bubble interference).
 vec3 film=0.5+0.5*cos(6.2831*(fres*1.9+vec3(0.0,0.33,0.67)+n.y*0.38));
 // Bright softbox highlight upper left, small counter light lower right.
 vec3 L1=normalize(vec3(-0.48,0.62,0.62));
 float hl=pow(max(dot(R,L1),0.0),140.0);
 float halo=pow(max(dot(R,L1),0.0),16.0)*0.20;
 vec3 L2=normalize(vec3(0.55,-0.5,0.67));
 float hl2=pow(max(dot(R,L2),0.0),70.0)*0.55;
 // Crisp rim ring.
 float ring=smoothstep(0.68,0.96,fres);
 float inner=smoothstep(0.52,1.0,length(q));
 vec3 col=env*0.34+film*fres*0.66+vec3(1.0)*(hl*2.2+halo+hl2*1.15)+vec3(0.88,0.97,1.0)*ring*0.95+vec3(0.5,0.82,1.0)*inner*0.28;
 col+=vec3(0.06,0.15,0.20)*(1.0-fres)*0.5;
 float alpha=clamp(fres*0.62+ring*0.95+inner*0.24+hl*2.0+hl2*1.05+0.15,0.0,0.99)*uOpacity;
 gl_FragColor=vec4(col,alpha);
}`;

/* ---------------- Fish ---------------- */
const fishVertex=`uniform float uTime;uniform float uPhase;uniform float uBend;varying vec2 vPos;
void main(){
 vPos=position.xy;
 vec3 p=position;
 float tail=smoothstep(0.30,-1.62,p.x);
 p.z+=sin(uTime*5.2+p.x*2.6+uPhase)*(0.03+tail*0.62)*uBend;
 p.y+=sin(uTime*5.2+p.x*2.6+uPhase)*0.05*tail*uBend;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
}`;
const fishFragment=`uniform vec3 uBack;uniform vec3 uBelly;uniform float uOpacity;varying vec2 vPos;
void main(){
 float t=smoothstep(-0.40,0.46,vPos.y);
 vec3 col=mix(uBelly,uBack,t);
 // Scale shimmer across the flank.
 col*=0.93+0.07*sin(vPos.x*38.0+vPos.y*26.0);
 // Lateral line + gill arc.
 float line=exp(-abs(vPos.y-0.03+vPos.x*0.035)*42.0);
 col=mix(col,vec3(0.82,0.95,1.0),line*0.30);
 float gill=smoothstep(0.05,0.0,abs(vPos.x-0.30-0.16*vPos.y*vPos.y));
 col*=1.0-0.28*gill;
 // Fins near the tail get a cooler, lighter tone.
 float fin=smoothstep(-0.48,-0.9,vPos.x);
 col=mix(col,col*vec3(0.72,0.86,0.94),fin*0.55);
 // Cool sheen along the back.
 col+=vec3(0.12,0.34,0.46)*pow(max(0.0,sin(vPos.x*3.2-vPos.y*2.0+1.1)),10.0)*0.30;
 // Eye.
 vec2 d=(vPos-vec2(0.72,0.09))*vec2(1.0,1.15);
 float ring=smoothstep(0.105,0.075,length(d));
 float pupil=smoothstep(0.055,0.030,length(d));
 float glint=smoothstep(0.022,0.0,length(d-vec2(-0.02,0.018)));
 col=mix(col,vec3(0.86,0.95,1.0),ring*0.92);
 col=mix(col,vec3(0.01,0.04,0.07),pupil);
 col=mix(col,vec3(1.0),glint*0.85);
 // Mouth.
 col=mix(col,vec3(0.05,0.12,0.16),smoothstep(0.018,0.0,abs(vPos.y+0.015))*smoothstep(0.98,1.08,vPos.x));
 gl_FragColor=vec4(col,uOpacity);
}`;

function fishGeometry(){
 const s=new Shape();
 s.moveTo(1.22,0.0);
 s.bezierCurveTo(1.05,0.27,0.62,0.44,0.10,0.43);
 s.lineTo(-0.30,0.38);
 s.lineTo(-0.52,0.66);
 s.lineTo(-0.58,0.34);
 s.lineTo(-0.86,0.22);
 s.lineTo(-1.58,0.60);
 s.lineTo(-1.26,0.02);
 s.lineTo(-1.58,-0.52);
 s.lineTo(-0.86,-0.18);
 s.lineTo(-0.60,-0.30);
 s.lineTo(-0.42,-0.44);
 s.lineTo(0.10,-0.39);
 s.bezierCurveTo(0.58,-0.38,1.05,-0.24,1.22,0.0);
 return new ShapeGeometry(s,12);
}
const FISH_PALETTES=[
   {back:[0.09,0.31,0.47],belly:[0.74,0.91,0.97]},
 {back:[0.12,0.40,0.58],belly:[0.86,0.96,1.0]},
 {back:[0.50,0.36,0.15],belly:[0.98,0.86,0.56]}
];

/* ---------------- Simulation + renderers ---------------- */
function createField(host,mobile){
 const mode=host.dataset.bubbles||'deep';
 const isHero=mode==='hero',isScene=mode==='scene';
 const slow=isHero?0.62:isScene?0.5:0.74;
 const canvas=document.createElement('canvas');
 canvas.className='bubble-canvas';
 canvas.setAttribute('aria-hidden','true');
 let W=1,H=1,dpr=1,S=1,time=0,frames=0,shown=false,disposed=false,visible=false,raf=0,last=0,metrics=performance.now();
 let gl=null,ctx2d=null,renderer=null,scene=null,camera=null,bubbleGeo=null,fishGeo=null,fish=[];

 try{
  const context=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,powerPreference:'low-power'})
   ||canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
  if(context){
   renderer=new WebGLRenderer({canvas,context,alpha:true,antialias:false,depth:false,stencil:false});
   renderer.setClearColor(0x000000,0);
   scene=new Scene();camera=new OrthographicCamera(-1,1,1,-1,0.1,40);camera.position.z=10;
   gl=true;
  }
 }catch{gl=null}
 if(!gl){ctx2d=canvas.getContext('2d');if(!ctx2d)return null}

 /* Bubbles */
 const bubbleCount=mobile?(isHero?5:isScene?6:7):(isHero?9:isScene?10:14);
 const bubbles=[];
 const sizePick=()=>{
  const k=Math.random();
  if(isHero||isScene){
   if(k<0.72)return 2.4+Math.random()*4.2;         // small fizz
   if(k<0.95)return 6.2+Math.random()*5.0;
   return 10+Math.random()*4.5;
  }
  if(k<0.60)return 2.8+Math.random()*5.0;          // small fizz
  if(k<0.90)return 7+Math.random()*8;              // medium
  return 15+Math.random()*10;                      // a few large bubbles
 };
 for(let i=0;i<bubbleCount;i++){
  const r=sizePick();
  bubbles.push({
   x:0,y:0,vx:0,vy:0,r,
   rise:(r<9?13+Math.random()*15:r<19?19+Math.random()*17:27+Math.random()*20)*slow,
   wobAmp:(isHero||isScene?2+Math.random()*6:2.5+Math.random()*9),wobFreq:0.35+Math.random()*0.65,phase:Math.random()*6.28,
   alpha:r<9?(isHero?0.52+Math.random()*0.2:0.62+Math.random()*0.22):0.74+Math.random()*0.2,
   seed:Math.random()*6.28,mesh:null
  });
 }
 if(gl){
  bubbleGeo=new PlaneGeometry(1,1);
  for(const b of bubbles){
   const mat=new ShaderMaterial({vertexShader:bubbleVertex,fragmentShader:bubbleFragment,transparent:true,depthWrite:false,depthTest:false,side:DoubleSide,
    uniforms:{uTime:{value:0},uSeed:{value:b.seed},uOpacity:{value:b.alpha}}});
   const mesh=new Mesh(bubbleGeo,mat);
   mesh.frustumCulled=false;mesh.rotation.z=b.phase;
   scene.add(mesh);b.mesh=mesh;
  }
 }

 /* Fish — only from the deep-sea chapters, small and calm. */
 const fishCount=isHero||isScene?0:(mobile?1:2);
 const fishSpecs=[
  {fy:-0.24,yAmp:0.05,speed:14,size:146,dir:1,opacity:.36,z:0},
  {fy:-0.36,yAmp:0.04,speed:10,size:100,dir:-1,opacity:.26,z:-1},
  {fy:-0.16,yAmp:0.035,speed:8,size:82,dir:1,opacity:.2,z:-2}
 ];
 if(gl)fishGeo=fishGeometry();
 for(let i=0;i<fishCount;i++){
  const s=fishSpecs[i%fishSpecs.length];
  const f={x:(Math.random()-.5)*W*0.6,fy:s.fy,y:s.fy*H,baseY:s.fy*H,dir:s.dir,speed:s.speed,size:s.size,phase:Math.random()*6.28,
   yAmp:s.yAmp,boost:0,mesh:null,material:null,opacity:s.opacity};
  if(gl){
   const pal=FISH_PALETTES[i%FISH_PALETTES.length];
   f.material=new ShaderMaterial({vertexShader:fishVertex,fragmentShader:fishFragment,transparent:true,depthWrite:false,depthTest:false,side:DoubleSide,
    uniforms:{uTime:{value:0},uPhase:{value:f.phase},uBend:{value:1},uOpacity:{value:f.opacity},uBack:{value:pal.back},uBelly:{value:pal.belly}}});
   f.mesh=new Mesh(fishGeo,f.material);f.mesh.frustumCulled=false;f.mesh.renderOrder=2;
   scene.add(f.mesh);
  }
  fish.push(f);
 }

 /* Pointer */
 const pointer={px:0,py:0,cx:0,cy:0,vx:0,vy:0,active:false,inside:false,has:false,t:0,speed:0};
 const cursor=document.createElement('span');
 cursor.className='bubble-cursor';cursor.setAttribute('aria-hidden','true');
 const onPointer=e=>{
  if(!Number.isFinite(e.clientX))return;
  const rect=host.getBoundingClientRect();
  pointer.cx=e.clientX;pointer.cy=e.clientY;
  pointer.inside=e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom;
  if(e.pointerType==='touch'&&e.type==='pointermove'&&!pointer.touchDown)return;
  const now=performance.now();
  if(pointer.has&&pointer.t>0){
   const dt=Math.max(0.008,(now-pointer.t)/1000);
   const nvx=clamp((e.clientX-pointer.cxPrev)/dt,-2400,2400),nvy=clamp((e.clientY-pointer.cyPrev)/dt,-2400,2400);
   pointer.vx+=(nvx-pointer.vx)*0.5;pointer.vy+=(nvy-pointer.vy)*0.5;
  }
  pointer.cxPrev=e.clientX;pointer.cyPrev=e.clientY;pointer.t=now;pointer.has=true;
 };
 addEventListener('pointermove',onPointer,{passive:true});
 addEventListener('pointerdown',e=>{pointer.touchDown=true;onPointer(e)},{passive:true});
 addEventListener('pointerup',()=>{pointer.touchDown=false},{passive:true});
 addEventListener('pointercancel',()=>{pointer.touchDown=false},{passive:true});

 const cursorPos={x:-999,y:-999};
 const updatePointer=()=>{
  const rect=host.getBoundingClientRect();
  pointer.inside=pointer.has&&pointer.cx>=rect.left&&pointer.cx<=rect.right&&pointer.cy>=rect.top&&pointer.cy<=rect.bottom;
  pointer.px=pointer.cx-rect.left-W/2;
  pointer.py=H/2-(pointer.cy-rect.top);
  pointer.active=pointer.inside;
  if(pointer.active){
   cursorPos.x=pointer.cx-rect.left;cursorPos.y=pointer.cy-rect.top;
   cursor.style.transform='translate3d('+cursorPos.x.toFixed(1)+'px,'+cursorPos.y.toFixed(1)+'px,0)';
  }
  if(cursor.dataset.active!==String(pointer.active)){cursor.dataset.active=String(pointer.active)}
  pointer.speed=Math.hypot(pointer.vx,pointer.vy);
 };

 let spread=false;
 const size=()=>{
  if(disposed)return;
  const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
  W=w;H=h;S=clamp(h/900,0.55,1.2);
  if(!spread){spread=true;for(const b of bubbles){b.x=(Math.random()-.5)*w*0.98;b.y=(Math.random()-.5)*h*0.96}for(const f of fish)f.x=(Math.random()-.5)*w*0.8}
  dpr=Math.max(.5,Math.min(window.devicePixelRatio||1,mobile?1:1.35,Math.sqrt((mobile?360000:720000)/(w*h))));
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  if(gl){renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);camera.left=-w/2;camera.right=w/2;camera.top=h/2;camera.bottom=-h/2;camera.updateProjectionMatrix()}
  for(const f of fish){f.baseY=f.fy*h;f.y=clamp(f.y,-h/2+f.size*S*0.15,h/2-f.size*S*0.15)}
  canvas.dataset.pixels=Math.round(w*dpr)+'x'+Math.round(h*dpr);
 };
 const ro=new ResizeObserver(size);ro.observe(host);size();

 const resetBubble=b=>{b.x=(Math.random()-.5)*(W-20);b.y=-H/2-b.r*2-Math.random()*H*0.25;b.vx=0;b.vy=b.rise*S*0.5};
 const advance=(dt)=>{
  time+=dt;
  updatePointer();
  // Decay pointer velocity so stirring calms down when the cursor stops.
  const decay=Math.exp(-dt*6);pointer.vx*=decay;pointer.vy*=decay;
  for(const b of bubbles){
   const rpx=b.r*S;
   // Mild drag and buoyancy.
   b.vx+=(-b.vx*0.8)*dt;
   b.vy+=(b.rise*S-b.vy)*(1-Math.exp(-dt*1.6));
   if(pointer.active){
    const dx=b.x+Math.sin(time*b.wobFreq+b.phase)*b.wobAmp*S-pointer.px;
    const dy=b.y-pointer.py;
    const d=Math.hypot(dx,dy)||0.001;
    const R=150*S+rpx;
    if(d<R){
     const fall=1-d/R,f2=fall*fall*(0.4+0.6*fall);
     const ux=dx/d,uy=dy/d,tx=-uy,ty=ux;
     const swirl=pointer.speed>30?420:230;
     b.vx+=(ux*220+tx*swirl+pointer.vx*1.0)*f2*dt;
     b.vy+=(uy*220+ty*swirl-pointer.vy*1.0)*f2*dt;
    }
   }
   b.vx=clamp(b.vx,-520*S,520*S);b.vy=clamp(b.vy,-420*S,420*S);
   b.x+=b.vx*dt;b.y+=b.vy*dt;
   if(b.y-rpx>H/2+8)resetBubble(b);
   if(b.y-rpx<-H/2-H*0.5)resetBubble(b);
   // Soft bounce at the sides so bubbles never jump across the screen.
   if(b.x+rpx>W/2){b.x=W/2-rpx;b.vx=-Math.abs(b.vx)*0.45}
   else if(b.x-rpx<-W/2){b.x=-W/2+rpx;b.vx=Math.abs(b.vx)*0.45}
  }
  for(const f of fish){
   const size=f.size*S;
   // Drift a little faster when the pointer comes close, without sudden jumps.
   f.boost*=Math.exp(-dt*1.2);
   if(pointer.active){
    const dx=f.x-pointer.px,dy=f.y-pointer.py,d=Math.hypot(dx,dy);
    if(d<170*S+size*0.25){
     const k=(1-d/(170*S+size*0.25));
     f.boost=Math.min(0.8,f.boost+k*1.1);
    }
   }
   f.x+=f.dir*(f.speed*S)*(1+f.boost)*dt;
   const lim=W/2+size*0.6;
   if(f.dir>0&&f.x>lim)f.x=-lim;
   else if(f.dir<0&&f.x<-lim)f.x=lim;
   // Keep fish inside the vertical band.
   const target=f.baseY+Math.sin(time*0.5+f.phase)*f.yAmp*H;
   f.y+=(target-f.y)*(1-Math.exp(-dt*0.8));
   f.y=clamp(f.y,-H/2+size*0.22,H/2-size*0.22);
  }
 };

 const paintGL=()=>{
  for(const b of bubbles){
   const m=b.mesh,r=b.r*S;
   m.position.set(b.x+Math.sin(time*b.wobFreq+b.phase)*b.wobAmp*S,b.y,0);
   m.scale.set(r*2,r*2,1);
   m.material.uniforms.uTime.value=time;
  }
  for(const f of fish){
   const m=f.mesh,size=f.size*S,unit=size/2.8;
   m.scale.set(f.dir*unit,unit,unit);
   m.position.set(f.x,f.y,0);
   m.rotation.z=Math.sin(time*0.7+f.phase)*0.045+clamp((f.baseY+Math.sin(time*0.5+f.phase)*f.yAmp*H-f.y)*0.02,-0.12,0.12);
   f.material.uniforms.uTime.value=time;
  }
  renderer.render(scene,camera);
 };
 const paint2D=()=>{
  const c=ctx2d;
  c.setTransform(dpr,0,0,dpr,0,0);
  c.clearRect(0,0,W,H);
  c.save();c.translate(W/2,H/2);
  for(const f of fish){
   const size=f.size*S;
   c.save();c.translate(f.x,f.y);c.scale(f.dir,f.dir);
   const sway=Math.sin(time*4.6+f.phase)*0.22;
   c.fillStyle='rgba(120,170,190,'+f.opacity+')';
   c.beginPath();c.ellipse(0,0,size*0.40,size*0.15,0,0,Math.PI*2);c.fill();
   c.beginPath();c.moveTo(-size*0.34,0);c.lineTo(-size*0.62,size*(0.2+sway));c.lineTo(-size*0.6,-size*(0.2-sway));c.closePath();c.fill();
   c.fillStyle='rgba(10,35,50,0.85)';c.beginPath();c.arc(size*0.24,-size*0.03,size*0.032,0,Math.PI*2);c.fill();
   c.restore();
  }
  for(const b of bubbles){
   const r=b.r*S,x=b.x+Math.sin(time*b.wobFreq+b.phase)*b.wobAmp*S,y=b.y;
   if(r<1)continue;
   const g=c.createRadialGradient(x-r*0.35,y-r*0.4,r*0.05,x,y,r);
   g.addColorStop(0,'rgba(255,255,255,'+(0.85*b.alpha)+')');
   g.addColorStop(0.22,'rgba(190,235,255,'+(0.16*b.alpha)+')');
   g.addColorStop(0.72,'rgba(120,190,230,'+(0.10*b.alpha)+')');
   g.addColorStop(0.92,'rgba(225,248,255,'+(0.6*b.alpha)+')');
   g.addColorStop(1,'rgba(255,255,255,0)');
   c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
   c.strokeStyle='rgba(225,246,255,'+(0.35*b.alpha)+')';c.lineWidth=Math.max(0.7,r*0.07);c.beginPath();c.arc(x,y,r*0.96,0,Math.PI*2);c.stroke();
  }
  c.restore();
 };
 const paint=()=>{if(gl)paintGL();else paint2D()};

 const tick=now=>{
  if(disposed)return;
  raf=requestAnimationFrame(tick);
  if(!visible||document.hidden)return;
  const stage=document.getElementById('ocean-experience');
  if(host.dataset.bubbles==='hero'&&(stage?.dataset.chapter!=='1'||stage?.dataset.mode!=='enhanced'))return;
  if(host.dataset.bubbles==='scene'&&(stage?.dataset.chapter!=='2'||stage?.dataset.mode!=='enhanced'))return;
  if(!motionOn())return;
  if(last&&now-last<(mobile?29:16))return;
  const dt=last?clamp((now-last)/1000,0.001,0.05):1/60;last=now;
  advance(dt);paint();frames++;
  if(!shown){shown=true;canvas.dataset.ready='true';host.dataset.bubblesReady='true';host.appendChild(cursor)}
  if(now-metrics>400){canvas.dataset.frames=String(frames);host.dataset.bubblesFrames=String(frames);metrics=now}
 };
 const start=()=>{
  if(disposed||raf)return;
  if(!canvas.isConnected){host.appendChild(canvas);host.dataset.bubblesEngine=gl?'webgl':'canvas2d';host.dataset.bubblesEngineKind=gl?'webgl':'canvas2d'}
  last=0;raf=requestAnimationFrame(tick);
 };
 const pause=()=>{if(raf){cancelAnimationFrame(raf);raf=0}};
 const io=new IntersectionObserver(entries=>{
  visible=entries[0].isIntersecting;
  if(visible)start();else pause();
 },{rootMargin:'140px 0px'});
 io.observe(host);
 const onVis=()=>{if(document.hidden){pause();if(cursor.dataset.active!=='false')cursor.dataset.active='false'}else if(visible){last=0;if(!raf)raf=requestAnimationFrame(tick)}};
 document.addEventListener('visibilitychange',onVis,{passive:true});
 const onMotionChange=()=>{if(!motionOn())pause();else if(visible)start()};
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 reduced.addEventListener('change',onMotionChange);
 const dispose=()=>{
  if(disposed)return;disposed=true;
  pause();io.disconnect();ro.disconnect();
  document.removeEventListener('visibilitychange',onVis);
  reduced.removeEventListener('change',onMotionChange);
  removeEventListener('pointermove',onPointer);
  window.removeEventListener('pagehide',dispose);
  if(gl){
   bubbleGeo?.dispose();fishGeo?.dispose();
   for(const b of bubbles)b.mesh?.material.dispose();
   for(const f of fish)f.material?.dispose();
   renderer?.dispose();renderer?.forceContextLoss();
  }
  cursor.remove();canvas.remove();
  delete host.dataset.bubblesFrames;delete host.dataset.bubblesReady;
 };
 window.addEventListener('pagehide',dispose);
 return {canvas,dispose};
}

export function mountBubbles(){
 const hosts=[...document.querySelectorAll('[data-bubbles]')];
 if(!hosts.length)return;
 const mobile=matchMedia('(max-width:670px)');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const fields=new Map();
 const canRender=()=>motionOn();
 const stopAll=()=>{for(const f of fields.values())f?.dispose();fields.clear();for(const h of hosts)delete h.dataset.bubblesMounted};
 const mountVisible=()=>{
  if(!canRender())return;
  const stage=document.getElementById('ocean-experience');
  for(const host of hosts){
   const mode=host.dataset.bubbles;
   const r=host.getBoundingClientRect();
   const inRange=r.bottom>=-140&&r.top<=innerHeight+140;
   const phaseOK=(mode!=='hero'&&mode!=='scene')||(stage?.dataset.mode==='enhanced'&&stage.dataset.chapter===(mode==='hero'?'1':'2'));
   if(!inRange||!phaseOK){const field=fields.get(host);if(field){field.dispose();fields.delete(host);delete host.dataset.bubblesMounted}continue;}
   if(fields.has(host))continue;
   host.dataset.bubblesMounted='true';
   try{
    const field=createField(host,mobile.matches);
    if(field)fields.set(host,field);else{host.dataset.bubblesEngine='unavailable';delete host.dataset.bubblesMounted}
   }catch(err){host.dataset.bubblesEngine='unavailable';delete host.dataset.bubblesMounted}
  }
 };
 let ticking=false;
 const onScroll=()=>{
  if(ticking)return;ticking=true;
  requestAnimationFrame(()=>{ticking=false;mountVisible()});
 };
 addEventListener('scroll',onScroll,{passive:true});
 addEventListener('resize',onScroll,{passive:true});
 mountVisible();
 // Retry mounting when the water renderer leaves static mode (hero bubbles wait for it).
 const stage=document.getElementById('ocean-experience');
 if(stage){
  const check=()=>mountVisible();
  const mo=new MutationObserver(check);
  mo.observe(stage,{attributes:true,attributeFilter:['data-mode','data-chapter']});
  check();
 }
 reduced.addEventListener('change',()=>{stopAll();if(motionOn())mountVisible()});
 addEventListener('marea-motion',()=>{if(motionOn())mountVisible()});
 window.addEventListener('pagehide',stopAll);
 window.addEventListener('pageshow',mountVisible);
 mobile.addEventListener('change',()=>{stopAll();mountVisible()});
}
