const menu=document.querySelector('#menu-toggle'), nav=document.querySelector('#main-nav');
const prefetched=new Set();
const prefetch=(url)=>{if(!url||prefetched.has(url))return;prefetched.add(url);const l=document.createElement('link');l.rel='prefetch';l.as='document';l.href=url;document.head.appendChild(l)};
for(const a of document.querySelectorAll('a[href^="/shop"]')){a.addEventListener('pointerenter',()=>prefetch(a.getAttribute('href')||'/shop'),{once:true,passive:true});a.addEventListener('focus',()=>prefetch(a.getAttribute('href')||'/shop'),{once:true});a.addEventListener('touchstart',()=>prefetch(a.getAttribute('href')||'/shop'),{once:true,passive:true});}
function closeMenu(){nav?.removeAttribute('data-open');menu?.setAttribute('aria-expanded','false');menu?.setAttribute('aria-label','Open menu')}
menu?.addEventListener('click',()=>{if(nav?.hasAttribute('data-open'))closeMenu();else{nav?.setAttribute('data-open','');menu?.setAttribute('aria-expanded','true');menu?.setAttribute('aria-label','Close menu')}});
nav?.addEventListener('click',e=>{if(e.target instanceof HTMLAnchorElement)closeMenu()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav?.hasAttribute('data-open')){closeMenu();menu?.focus()}});
document.addEventListener('pointerdown',e=>{if(nav?.hasAttribute('data-open')&&e.target instanceof Node&&!nav.contains(e.target)&&!menu?.contains(e.target))closeMenu()},{passive:true});
matchMedia('(min-width:841px)').addEventListener('change',e=>{if(e.matches)closeMenu()});
window.addEventListener('pageshow',closeMenu);
function count(){try{const data=JSON.parse(localStorage.getItem('marea-basket-v1')||'[]');document.querySelector('#basket-count').textContent=String(Array.isArray(data)?data.filter(v=>v&&typeof v.id==='string'&&Number.isInteger(v.quantity)&&v.quantity>0).length:0)}catch{}}
count();window.addEventListener('storage',count);window.addEventListener('pageshow',count);
const stage=document.querySelector('#ocean-experience'),host=stage?.querySelector('.tank-render'),first=stage?.querySelector('.scene-one'),second=stage?.querySelector('.scene-two');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const storedMotion=()=>{try{return sessionStorage.getItem('marea-motion')==='on'}catch{return false}};
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
if(stage&&host&&first&&second){
 let preferCanvas=false,motionOverride=storedMotion(),engine,controller,raf=0,loading=false,visible=false,failed=false,last=0,lastY=scrollY,progress=0,velocity=0,force=0,lastProgress=-1,dirty=true,travel=1,top=0,phase=0,headerHeight=0,intersected=false,disposedCount=0;
 const motionToggle=stage.querySelector('.water-motion-toggle');
 const compact=matchMedia('(max-height: 520px)');
 const motionBlocked=()=>reduced.matches&&!motionOverride||compact.matches;
 const updateMotionToggle=()=>{
  stage.dataset.reducedMotion=String(reduced.matches);
  stage.dataset.motionOptIn=String(motionOverride);
  document.documentElement.dataset.motionOptIn=String(motionOverride);
 if(motionOverride)window.dispatchEvent(new Event('marea-motion'));
  if(motionToggle){motionToggle.textContent=motionOverride?'Pause water motion':'Enable water motion';motionToggle.setAttribute('aria-pressed',String(motionOverride));}
 };
 updateMotionToggle();
 const measure=()=>{headerHeight=document.querySelector('.topbar')?.offsetHeight||0;top=stage.getBoundingClientRect().top+scrollY;travel=Math.max(1,stage.offsetHeight-stage.querySelector('.tank-viewport').offsetHeight);dirty=true;};
 const setPhase=p=>{if(phase===p)return;phase=p;const a=p===2?first:second,b=p===2?second:first;a.setAttribute('aria-hidden','true');a.inert=true;b.removeAttribute('aria-hidden');b.inert=false;stage.dataset.chapter=String(p)};
 const layout=p=>{
  // Sequential eased fade: the outgoing chapter clears before the incoming
  // one arrives, so the two ocean scenes never collide mid-crossfade.
  const a=1-ease(.35,.48,p),b=ease(.52,.65,p);
  stage.style.setProperty('--scene-one',a.toFixed(3));stage.style.setProperty('--scene-two',b.toFixed(3));
  stage.style.setProperty('--shift-one',(-16*(1-a)).toFixed(1)+'px');stage.style.setProperty('--shift-two',(16*(1-b)).toFixed(1)+'px');
  setPhase(phase===2?(p<.50?1:2):(p>=.50?2:1));
 };
 const loop=now=>{
  if(!engine||!visible||document.hidden||motionBlocked())return;
  raf=requestAnimationFrame(loop);const dt=last?clamp((now-last)/1000,.001,.05):1/60;last=now;
  const y=scrollY,rawDy=y-lastY,dy=clamp(rawDy,-160,160);lastY=y;
  if(Math.abs(rawDy)>1)engine.impulse(clamp(-rawDy/180,-.85,.85),0);
  const nextV=dy/dt/1250;
  velocity+=(clamp(nextV,-1.8,1.8)-velocity)*(1-Math.exp(-dt*7));
  force+=(-velocity*1.04-force)*(1-Math.exp(-dt*8));
  const target=clamp((y-top+headerHeight)/travel);
  progress+=(target-progress)*(1-Math.exp(-dt*13));
  if(dirty||Math.abs(progress-lastProgress)>.0005){layout(progress);lastProgress=progress;dirty=false;stage.dataset.progress=progress.toFixed(3);}
  engine.paint(now,dt,progress,force);
 };
 const stop=(permanent=false)=>{
   cancelAnimationFrame(raf);raf=0;controller?.abort();controller=undefined;loading=false;
   if(engine){engine.dispose();engine=undefined;disposedCount++;stage.dataset.disposals=String(disposedCount)}
   host.removeAttribute('data-first-frame');stage.dataset.engine=permanent?'fallback':'paused';
 };
 const staticMode=()=>{stop(true);stage.dataset.mode='static';first.inert=false;second.inert=false;first.removeAttribute('aria-hidden');second.removeAttribute('aria-hidden');phase=0;first.removeAttribute('data-entered');};
 const start=async()=>{
  if(engine||loading||failed||motionBlocked()||!visible||document.hidden)return;
  loading=true;const c=new AbortController();controller=c;
  try{
   const options={signal:c.signal,mobile:matchMedia('(max-width:670px)').matches};
   let instance;
   if(!preferCanvas){
    try{
     const {makeTank}=await import('./tank.js');
     if(c.signal.aborted||!visible)return;
     instance=await makeTank(host,{...options,onLost:()=>{
      if(c.signal.aborted)return;
      preferCanvas=true;stage.dataset.fallbackReason='webgl-context-lost';stop();if(visible&&!document.hidden)void start();
     }});
    }catch(err){
     if(c.signal.aborted)return;
     preferCanvas=true;stage.dataset.fallbackReason='webgl-unavailable';
    }
   }
   if(!instance){
    const {makeCanvasTank}=await import('./canvas-tank.js');
    if(c.signal.aborted||!visible)return;
    instance=await makeCanvasTank(host,options);
   }
   if(c.signal.aborted||!visible){instance.dispose();return}
   stage.dataset.renderer=preferCanvas?'canvas2d':'webgl';
   engine=instance;loading=false;
   stage.dataset.mode='enhanced';measure();
   lastY=scrollY;last=0;progress=clamp((scrollY-top+headerHeight)/travel);lastProgress=-1;
   layout(progress);stage.dataset.progress=progress.toFixed(3);engine.paint(performance.now(),1/60,progress,0);
   stage.dataset.engine='running';raf=requestAnimationFrame(loop);
  }catch(err){if(c.signal.aborted)return;failed=true;stage.dataset.fallbackReason='all-renderers-unavailable';staticMode()}
  finally{if(controller===c)loading=false}
 };
 const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;intersected=visible;if(visible)void start();else stop();},{rootMargin:'0px',threshold:0});
 observer.observe(stage);
 const size=new ResizeObserver(measure);size.observe(stage);size.observe(stage.querySelector('.tank-viewport'));window.addEventListener('resize',measure,{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else if(intersected){visible=true;void start()}});
 compact.addEventListener('change',()=>{if(motionBlocked())staticMode();else if(visible){failed=false;void start()}});
 reduced.addEventListener('change',()=>{motionOverride=false;updateMotionToggle();if(motionBlocked())staticMode();else {failed=false;if(visible)void start()}});
 motionToggle?.addEventListener('click',()=>{motionOverride=!motionOverride;try{motionOverride?sessionStorage.setItem('marea-motion','on'):sessionStorage.removeItem('marea-motion')}catch{}updateMotionToggle();if(motionBlocked())staticMode();else {failed=false;if(visible)void start()}});

 window.addEventListener('pagehide',()=>stop());window.addEventListener('pageshow',()=>{if(intersected)void start()});
 const pointerEvent=(e,down=false)=>{
   if(!engine||!visible||motionBlocked())return;
   const r=host.getBoundingClientRect();if(!r.width||!r.height)return;
   const x=(e.clientX-r.left)/r.width,y=1-(e.clientY-r.top)/r.height;
   if(x<0||x>1||y<0||y>1){engine.releasePointer();return;}
   if(e.target instanceof Element&&e.target.closest('a,button')){engine.releasePointer();return;}
   engine.pointer(x,y,down);
   if(down)engine.impulse(.13,x);
 };
 stage.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'||e.buttons!==0)pointerEvent(e);},{passive:true});
 stage.addEventListener('pointerdown',e=>pointerEvent(e,true),{passive:true});
 stage.addEventListener('pointerleave',()=>engine?.releasePointer(),{passive:true});
 stage.addEventListener('pointercancel',()=>engine?.releasePointer(),{passive:true});
 stage.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')engine?.releasePointer()},{passive:true});
}
// A visible switch for visitors whose device asks for reduced motion.
const motionPill=document.querySelector('[data-motion-pill]');
if(motionPill){
 const mq=window.matchMedia('(prefers-reduced-motion: reduce)');
 const syncPill=()=>{motionPill.hidden=!(mq.matches&&document.documentElement.dataset.motionOptIn!=='true')};
 syncPill();mq.addEventListener('change',syncPill);
 motionPill.addEventListener('click',()=>{try{sessionStorage.setItem('marea-motion','on')}catch{}document.documentElement.dataset.motionOptIn='true';location.reload()});
}
// Deep sections fade in as they enter the screen.
const revealEls=[...document.querySelectorAll('[data-reveal]')];
if(revealEls.length){
 // Keep anything already on screen visible, so adding the reveal class never causes a blink.
 const onScreen=el=>{const r=el.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight*.9};
 revealEls.forEach(el=>{if(onScreen(el))el.classList.add('is-inview')});
 document.documentElement.classList.add('has-reveal');
 if(reduced.matches&&!storedMotion())revealEls.forEach(el=>el.classList.add('is-inview'));
 else{
  const rio=new IntersectionObserver(entries=>{for(const e of entries){if(e.isIntersecting){e.target.classList.add('is-inview');rio.unobserve(e.target)}}},{rootMargin:'0px 0px -10% 0px',threshold:0.12});
  revealEls.forEach(el=>{if(!el.classList.contains('is-inview'))rio.observe(el)});
  addEventListener('marea-motion',()=>revealEls.forEach(el=>el.classList.add('is-inview')));
 }
}
// Living water pictures, real-time bubbles and swimming fish for the hero and the deep-sea chapters.
// Loaded as their own chunks so the first paint and shop bundle stay light.
import('./water-art.js').then(m=>m.mountWaterArt()).catch(()=>{});
import('./bubbles.js').then(m=>m.mountBubbles()).catch(()=>{});
