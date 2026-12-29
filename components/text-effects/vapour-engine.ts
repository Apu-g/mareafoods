// Shared vapour text engine. It samples visible text into particles, lets the
// heading breathe (fade in), lets the pointer stir the particles, and
// periodically vaporises the letters into drifting vapour before they re-form.
// Used by the React VapourText component and by the static home markup enhancer.

export type VapourLine = {
 text: string;
 x: number;
 y: number;
 width: number;
 height: number;
 color: string;
 fontSize: number;
 fontFamily: string;
 fontWeight: string;
 fontStyle: string;
 letterSpacing: number;
 lineHeight: number;
 textAlign: 'left'|'center'|'right';
};

type Particle = {
 x: number; y: number; ox: number; oy: number;
 vx: number; vy: number;
 r: number; g: number; b: number;
 alpha: number; oalpha: number;
 active: boolean;
};

export type VapourHandle = {destroy:()=>void;refresh:()=>void;vaporize:()=>void};

const WAIT_SECONDS=5.8;
const VAPORIZE_SECONDS=1.55;
const FADE_IN_SECONDS=1.05;

export function motionAllowed(){
 return !matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motionOptIn==='true';
}

export function measureVapourLine(el: HTMLElement, canvasRect: DOMRect): VapourLine|null {
 const text=(el.textContent||'').replace(/\s+/g,' ').trim();
 if(!text)return null;
 const rect=el.getBoundingClientRect();
 if(rect.width<2||rect.height<2)return null;
 const cs=getComputedStyle(el);
 const fontSize=parseFloat(cs.fontSize)||parseFloat(cs.fontSize.replace('px',''))||48;
 const lineHeight=parseFloat(cs.lineHeight)||fontSize*1.15;
 const letterSpacing=cs.letterSpacing&&cs.letterSpacing!=='normal'?parseFloat(cs.letterSpacing)||0:0;
 const align=cs.textAlign==='center'?'center':(cs.textAlign==='right'||cs.textAlign==='end')?'right':'left';
 return {
  text,
  x:rect.left-canvasRect.left,
  y:rect.top-canvasRect.top,
  width:rect.width,
  height:rect.height,
  color:cs.color||'#ffffff',
  fontSize,
  fontFamily:cs.fontFamily||'serif',
  fontWeight:cs.fontWeight||'400',
  fontStyle:cs.fontStyle||'normal',
  letterSpacing,
  lineHeight,
  textAlign:align,
 };
}

export function createVapourEffect(container: HTMLElement, canvas: HTMLCanvasElement, getLines: () => VapourLine[], dprCap=1.6): VapourHandle {
 let destroyed=false;
 let raf=0;
 let running=false;
 let visible=false;
 let started=false;
 let last=0;
 let dpr=Math.min(window.devicePixelRatio||1,dprCap);
 let cssW=0,cssH=0;
 let particles: Particle[]=[];
 let pixels: Uint32Array|null=null;
 let imageData: ImageData|null=null;
 let ctx: CanvasRenderingContext2D|null=null;
 let step=2;
 let block=2;
 let minX=0,maxX=1;
 let mode:'fadeIn'|'wait'|'vaporize'='fadeIn';
 let modeTime=0;
 let fade=0;
 let vaporizeProgress=0;
 let stirring=false;
 let pointer={x:0,y:0,active:false,radius:0};

 const now=()=>performance.now();
 const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));

 function configureFont(c:CanvasRenderingContext2D,line:VapourLine,scale:number){
  c.font=`${line.fontStyle} ${line.fontWeight} ${line.fontSize*scale}px ${line.fontFamily}`;
  try{(c as CanvasRenderingContext2D & {letterSpacing?:string}).letterSpacing=`${line.letterSpacing*scale}px`}catch{}
 }

 // Visual lines after wrapping, matching the browser's block width.
 function layoutLines(c:CanvasRenderingContext2D,line:VapourLine,scale:number){
  configureFont(c,line,scale);
  const words=line.text.split(' ');
  const maxWidth=Math.max(1,line.width*scale);
  const rows:string[]=[];
  let current='';
  for(const word of words){
   const candidate=current?current+' '+word:word;
   if(current&&c.measureText(candidate).width>maxWidth+0.5){
    rows.push(current);current=word;
   }else current=candidate;
  }
  if(current)rows.push(current);
  return rows;
 }

 function rebuild(preserveMode=true){
  const rect=container.getBoundingClientRect();
  cssW=Math.round(container.clientWidth||rect.width);
  cssH=Math.round(container.clientHeight||rect.height);
  if(cssW<8||cssH<8){particles=[];return false}
  dpr=Math.min(window.devicePixelRatio||1,dprCap);
  canvas.style.width=cssW+'px';
  canvas.style.height=cssH+'px';
  const W=Math.max(1,Math.round(cssW*dpr));
  const H=Math.max(1,Math.round(cssH*dpr));
  canvas.width=W;canvas.height=H;
  ctx=canvas.getContext('2d',{alpha:true});
  if(!ctx)return false;

  const off=document.createElement('canvas');
  off.width=W;off.height=H;
  const octx=off.getContext('2d',{alpha:true});
  if(!octx)return false;
  const canvasRect=container.getBoundingClientRect();

  const lines=getLines();
  // Draw the real text once at full resolution, then sample it into particles.
  for(const raw of lines){
   const line={...raw};
   // Re-measure against the container to avoid rounding from a stale rect.
   const rows=layoutLines(octx,line,dpr);
   const asc=(()=>{
    configureFont(octx,line,dpr);
    const m=octx.measureText(line.text);
    return (m as TextMetrics & {fontBoundingBoxAscent?:number}).fontBoundingBoxAscent??line.fontSize*dpr*0.8;
   })();
   const desc=(()=>{
    configureFont(octx,line,dpr);
    const m=octx.measureText(line.text);
    return (m as TextMetrics & {fontBoundingBoxDescent?:number}).fontBoundingBoxDescent??line.fontSize*dpr*0.2;
   })();
   configureFont(octx,line,dpr);
   octx.textBaseline='alphabetic';
   octx.fillStyle=line.color;
   const lineHeight=Math.max(1,line.lineHeight*dpr);
   const x=line.x*dpr, y=line.y*dpr;
   for(let i=0;i<rows.length;i++){
    const row=rows[i];
    let drawX=x;
    octx.textAlign='left';
    if(line.textAlign==='center'){drawX=x+line.width*dpr/2;octx.textAlign='center'}
    else if(line.textAlign==='right'){drawX=x+line.width*dpr;octx.textAlign='right'}
    const baseline=y+i*lineHeight+(lineHeight-(asc+desc))/2+asc;
    octx.fillText(row,drawX,baseline);
   }
  }
  void canvasRect;
  const source=octx.getImageData(0,0,W,H).data;

  // Pick a sampling step so every heading stays around 12k–18k particles.
  const area=W*H;
  step=Math.max(2,Math.min(7,Math.round(Math.sqrt(area/46000))));
  block=step;
  const list:Particle[]=[];
  let lo=W,hi=0;
  const half=step>>1;
  for(let y=0;y<H;y+=step){
   const sy=Math.min(H-1,y+half);
   for(let x=0;x<W;x+=step){
    const sx=Math.min(W-1,x+half);
    const idx=(sy*W+sx)*4;
    const a=source[idx+3];
    if(a<30)continue;
    const r=source[idx],g=source[idx+1],b=source[idx+2];
    const oa=a/255;
    list.push({x,y,ox:x,oy:y,vx:0,vy:0,r,g,b,alpha:oa,oalpha:oa,active:false});
    if(x<lo)lo=x;if(x>hi)hi=x;
   }
  }
  particles=list;
  minX=lo;maxX=Math.max(hi,lo+1);
  imageData=ctx.createImageData(W,H);
  pixels=new Uint32Array(imageData.data.buffer);
  pointer.radius=Math.max(54,Math.min(130,Math.max(cssW,cssH)*0.9))*dpr;
  if(!preserveMode||!started){mode='fadeIn';modeTime=0;fade=0}
  else if(mode==='fadeIn'){fade=0}
  else if(mode==='vaporize'){mode='wait';modeTime=0}
  stirring=false;
  return true;
 }

 function resetParticles(){
  for(const p of particles){
   p.x=p.ox;p.y=p.oy;p.vx=0;p.vy=0;p.alpha=p.oalpha;p.active=false;
  }
 }

 function draw(globalFade:number){
  if(!pixels||!imageData||!ctx||!imageData.width)return;
  pixels.fill(0);
  const W=imageData.width,H=imageData.height;
  const size=block;
  for(let i=0;i<particles.length;i++){
   const p=particles[i];
   const alpha=p.alpha*globalFade;
   if(alpha<=0.004)continue;
   const aByte=Math.round(Math.min(1,alpha)*255);
   if(aByte<=0)continue;
   const word=(((aByte<<24)|(p.b<<16)|(p.g<<8)|p.r)>>>0);
   const px=Math.round(p.x),py=Math.round(p.y);
   const x0=px<0?0:px,x1=px+size>W?W:px+size;
   const y0=py<0?0:py,y1=py+size>H?H:py+size;
   if(x1<=x0||y1<=y0)continue;
   for(let yy=y0;yy<y1;yy++){
    let idx=yy*W+x0;
    for(let xx=x0;xx<x1;xx++){pixels[idx++]=word}
   }
  }
  ctx.putImageData(imageData,0,0);
 }

 function applyPointer(dt:number){
  if(!pointer.active)return;
  const R=pointer.radius,px=pointer.x,py=pointer.y;
  const force=3400*dpr;
  for(let i=0;i<particles.length;i++){
   const p=particles[i];
   const dx=p.x-px,dy=p.y-py;
   const d2=dx*dx+dy*dy;
   if(d2>R*R||d2<0.01)continue;
   const d=Math.sqrt(d2);
   const f=1-d/R;
   const push=f*f*force;
   p.vx+=(dx/d)*push*dt;
   p.vy+=(dy/d)*push*dt;
   if(p.active)continue;
   stirring=true;
  }
 }

 function integrate(dt:number){
  let moving=false;
  const maxShift=Math.max(26,container.clientWidth*0.05)*dpr;
  for(let i=0;i<particles.length;i++){
   const p=particles[i];
   if(p.active)continue;
   const dx=p.ox-p.x,dy=p.oy-p.y;
   const speed=Math.abs(p.vx)+Math.abs(p.vy)+Math.abs(dx)+Math.abs(dy);
   if(speed<0.05)continue;
   moving=true;
   p.vx+=dx*16*dt;p.vy+=dy*16*dt;
   const damp=Math.exp(-6.2*dt);
   p.vx*=damp;p.vy*=damp;
   p.x+=p.vx*dt;p.y+=p.vy*dt;
   const offX=p.x-p.ox,offY=p.y-p.oy;
   const dist=Math.sqrt(offX*offX+offY*offY);
   if(dist>maxShift){
    const k=maxShift/dist;
    p.x=p.ox+offX*k;p.y=p.oy+offY*k;
    p.vx*=0.4;p.vy*=0.4;
   }
  }
  return moving;
 }

 function vaporizeStep(dt:number){
  const spread=Math.max(26,Math.min(90,cssW*0.06))*dpr;
  const travel=(maxX-minX)+spread*2;
  vaporizeProgress=clamp(modeTime/VAPORIZE_SECONDS,0,1);
  const vaporizeX=minX-spread+travel*vaporizeProgress;
  let alive=false;
  for(let i=0;i<particles.length;i++){
   const p=particles[i];
   if(p.active||p.ox<=vaporizeX){
    if(!p.active){
     p.active=true;
     const angle=Math.random()*Math.PI*2;
     const speed=(Math.random()*1.4+0.45)*(34+Math.min(120,cssW*0.07))*dpr;
     p.vx=Math.cos(angle)*speed;
     p.vy=Math.sin(angle)*speed-36*dpr;
    }
    p.vx*=Math.exp(-1.9*dt);
    p.vy=p.vy*Math.exp(-1.9*dt)-26*dpr*dt;
    p.x+=p.vx*dt;
    p.y+=p.vy*dt;
    p.alpha-=dt*0.78;
    if(p.alpha>0.004)alive=true;
   }else{
    alive=true;
   }
  }
  if(vaporizeProgress>=1&&!alive){
   resetParticles();
   mode='fadeIn';modeTime=0;fade=0;
   return;
  }
  if(vaporizeProgress>=1){
   // Give the last wisps a moment to finish drifting away.
   for(const p of particles){
    p.vx*=Math.exp(-2.4*dt);p.vy*=Math.exp(-2.4*dt);
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.alpha-=dt*0.9;
   }
   if(modeTime>VAPORIZE_SECONDS*1.25){resetParticles();mode='fadeIn';modeTime=0;fade=0}
  }
 }

 function tick(time:number){
  if(destroyed)return;
  raf=requestAnimationFrame(tick);
  if(!visible||!ctx||!particles.length)return;
  // A parent scene can be faded out (home hero cross-fade); skip work then.
  const scene=container.closest<HTMLElement>('.scene');
  if(scene&&parseFloat(getComputedStyle(scene).opacity)<0.06)return;
  const dt=last?clamp((time-last)/1000,0.001,0.05):1/60;
  last=time;

  if(mode==='fadeIn'){
   fade=Math.min(1,fade+dt/FADE_IN_SECONDS);
   applyPointer(dt);
   integrate(dt);
   draw(fade);
   if(fade>=1){mode='wait';modeTime=0;stirring=false}
   return;
  }
  if(mode==='wait'){
   modeTime+=dt;
   if(stirring||pointer.active){
    applyPointer(dt);
    const moving=integrate(dt);
    draw(1);
    if(!pointer.active&&!moving)stirring=false;
   }
   if(modeTime>=WAIT_SECONDS){
    mode='vaporize';modeTime=0;vaporizeProgress=0;stirring=false;
   }
   return;
  }
  // vaporize
  modeTime+=dt;
  applyPointer(dt);
  vaporizeStep(dt);
  draw(1);
 }

 function startLoop(){
  if(running||destroyed)return;
  running=true;last=0;
  raf=requestAnimationFrame(tick);
 }
 function stopLoop(){
  running=false;
  if(raf)cancelAnimationFrame(raf);
  raf=0;
 }

 function onPointerMove(e:PointerEvent){
  if(!visible)return;
  const rect=container.getBoundingClientRect();
  const x=(e.clientX-rect.left)*dpr;
  const y=(e.clientY-rect.top)*dpr;
  if(x<0||y<0||x>rect.width*dpr||y>rect.height*dpr){pointer.active=false;return}
  pointer.x=x;pointer.y=y;pointer.active=true;
  if(mode==='wait')stirring=true;
 }
 function onPointerDown(e:PointerEvent){
  onPointerMove(e);
  if(mode==='wait'){
   mode='vaporize';modeTime=0;vaporizeProgress=0;
  }
 }
 function onPointerLeave(){pointer.active=false}

 const io='IntersectionObserver' in window?new IntersectionObserver(entries=>{
  visible=Boolean(entries[0]?.isIntersecting);
  if(visible){
   if(!started){
    started=true;
    rebuild(false);
   }
   startLoop();
  }else{
   stopLoop();
   pointer.active=false;
  }
 },{threshold:0}):null;

 const resize='ResizeObserver' in window?new ResizeObserver(()=>{
  if(!started||destroyed)return;
  requestAnimationFrame(()=>{
   if(destroyed||!container.isConnected)return;
   const w=Math.round(container.clientWidth),h=Math.round(container.clientHeight);
   if(Math.abs(w-cssW)>1||Math.abs(h-cssH)>1)rebuild(true);
  });
 }):null;

 const fontsDone=()=>{
  if(destroyed)return;
  if(started&&visible){rebuild(true)}
 };
 if(document.fonts?.ready)void document.fonts.ready.then(fontsDone);

 container.addEventListener('pointermove',onPointerMove,{passive:true});
 container.addEventListener('pointerdown',onPointerDown,{passive:true});
 container.addEventListener('pointerleave',onPointerLeave,{passive:true});
 container.addEventListener('pointercancel',onPointerLeave,{passive:true});
 if(io)io.observe(container);
 if(resize)resize.observe(container);
 // In case the heading is visible on mount before IO fires.
 const initialRect=container.getBoundingClientRect();
 if(initialRect.width>2&&initialRect.height>2&&initialRect.bottom>0&&initialRect.top<innerHeight){
  visible=true;started=true;rebuild(false);startLoop();
 }

 return {
  destroy(){
   if(destroyed)return;
   destroyed=true;
   stopLoop();
   io?.disconnect();
   resize?.disconnect();
   container.removeEventListener('pointermove',onPointerMove);
   container.removeEventListener('pointerdown',onPointerDown);
   container.removeEventListener('pointerleave',onPointerLeave);
   container.removeEventListener('pointercancel',onPointerLeave);
   particles=[];pixels=null;imageData=null;
  },
  refresh(){
   if(destroyed)return;
   if(started)rebuild(true);
  },
  vaporize(){
   if(mode==='wait'){mode='vaporize';modeTime=0;vaporizeProgress=0}
  },
 };
}
