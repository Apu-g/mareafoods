import {TankSolver} from './tank-solver.mjs';
import {RippleField} from './ripple-field.mjs';

// CPU-backed photographic refraction for browsers where WebGL2 is blocked.
// Same bounded, damped tank and ripple physics, with a low-resolution 2D
// compositor instead of the fragment shader. It is mounted only while visible.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
const loadImage=(url,signal)=>new Promise((resolve,reject)=>{
 const img=new Image();
 const clear=()=>{img.onload=null;img.onerror=null;signal?.removeEventListener('abort',cancel)};
 const cancel=()=>{clear();img.src='';reject(new Error('Aborted'))};
 if(signal?.aborted){reject(new Error('Aborted'));return}
 img.onload=()=>{clear();resolve(img)};img.onerror=()=>{clear();reject(new Error('Water image unavailable'))};
 signal?.addEventListener('abort',cancel,{once:true});img.src=url;
});
function cover(ctx,img,w,h){
 const s=Math.max(w/img.naturalWidth,h/img.naturalHeight),iw=img.naturalWidth*s,ih=img.naturalHeight*s;
 ctx.drawImage(img,(w-iw)/2,(h-ih)/2,iw,ih);
}
export async function makeCanvasTank(host,{signal,mobile=false}={}){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
 const backing=document.createElement('canvas'),base=backing.getContext('2d',{alpha:false});
 const lensCanvas=document.createElement('canvas'),lens=lensCanvas.getContext('2d');
 if(!ctx||!base||!lens)throw new Error('Canvas 2D unavailable');
 const [hero,ocean]=await Promise.all([loadImage(mobile?'/images/phone.jpg':'/images/ocean-hero.webp',signal),loadImage('/images/ocean-surface.webp',signal)]);
 if(signal?.aborted)throw new Error('Aborted');
 const tank=new TankSolver(112);tank.level=.40;
 const ripple=new RippleField(mobile?56:80,mobile?72:56);
 canvas.setAttribute('aria-hidden','true');host.appendChild(canvas);
 let disposed=false,rafTime=0,metricsTime=0,frames=0,acc=0,elapsed=0,w=1,h=1,aspect=1;
 let px=.5,py=.5,pressure=0,active=false,pending=false,press=false,lastX=-1,lastY=-1;
 const line=new Float32Array(tank.count);
 const size=()=>{
  if(disposed)return;
  const ww=Math.max(1,host.clientWidth),hh=Math.max(1,host.clientHeight);
  const scale=Math.min(1,Math.sqrt((mobile?225000:425000)/(ww*hh)));
  w=Math.max(1,Math.round(ww*scale));h=Math.max(1,Math.round(hh*scale));aspect=w/h;
  canvas.width=backing.width=w;canvas.height=backing.height=h;
  lensCanvas.width=lensCanvas.height=Math.max(8,Math.round(Math.min(w,h)*.43));ripple.setAspect(aspect);
 };
 const observer=new ResizeObserver(size);observer.observe(host);size();
 const dispose=()=>{if(disposed)return;disposed=true;observer.disconnect();signal?.removeEventListener('abort',dispose);canvas.remove();backing.width=backing.height=lensCanvas.width=lensCanvas.height=1};
 signal?.addEventListener('abort',dispose,{once:true});
 const pointer=(x,y,down=false)=>{px=clamp(x);py=clamp(y);active=true;pending=true;press=press||down};
 const releasePointer=()=>{active=false;if(!press){pending=false;lastX=lastY=-1}};
 const updatePointer=dt=>{
  if(pending){
   const dx=lastX<0?0:px-lastX,dy=lastY<0?0:py-lastY,d=Math.hypot(dx*aspect,dy);
   if(lastX<0||d>.004||press){
    const n=lastX<0?1:Math.min(7,Math.max(1,Math.ceil(d/.035))),strength=press?.53:clamp(.20+d*.7,.23,.40);
    for(let i=1;i<=n;i++){const t=i/n;const x=lastX<0?px:lastX+dx*t,y=lastY<0?py:lastY+dy*t;ripple.repel(x,y,strength/Math.sqrt(n),press?.085:.075)}
    if(Math.abs(py-tank.level)>.055)ripple.repel(px,clamp(tank.level,.06,.94),strength*.55,.07);
    lastX=px;lastY=py;
   }
   pending=false;press=false;if(!active)lastX=lastY=-1;
  }
  pressure+=((active?.92:0)-pressure)*(1-Math.exp(-dt*18));
 };
 const trace=(offset=0)=>{
  ctx.moveTo(0,clamp(line[0]+offset,-h,h*2));
  for(let i=1;i<line.length;i++)ctx.lineTo(i*w/(line.length-1),clamp(line[i]+offset,-h,h*2));
 };
 const paint=(now,dt,p,force)=>{
  if(disposed)return;
  elapsed+=Math.min(.05,dt);updatePointer(dt);acc=Math.min(.05,acc+dt);
  const target=.40+.45*smooth(.18,.87,p);
  while(acc>=1/120){tank.step(1/120,target,force);if(ripple.active>.002)ripple.step();acc-=1/120}
  if(now-rafTime<30&&frames)return;rafTime=now;
  tank.updateProfile();
  const dive=smooth(.42,.9,p);
  base.fillStyle='#06232d';base.fillRect(0,0,w,h);cover(base,hero,w,h);
  if(dive>.001){base.globalAlpha=dive;cover(base,ocean,w,h);base.globalAlpha=1}
  ctx.drawImage(backing,0,0);
  // Smooth signed free surface, with a localized pressure bowl at cursor x.
  for(let i=0;i<line.length;i++){
   const x=i/(line.length-1),dx=(x-px)*aspect,dy=py-tank.level,q=dx*dx/.017;
   const pressureBowl=pressure*(.42+.58*Math.exp(-dy*dy/.055))*.17*(q*2-1)*Math.exp(-q*2);
   const elevation=tank.level+tank.height[i]+Math.sin(x*20-elapsed*1.7)*(.018+Math.abs(tank.modes[0])*.042)+Math.sin(x*43+elapsed*2.1)*.005+pressureBowl+ripple.heightAt(x,clamp(tank.level))* .12;
   line[i]=h*(1-elevation);
  }
  // Submerged area: clipped photographic image strips refract under moving
  // water. Fine texture and light follow the same waterline, not a UI overlay.
  ctx.save();ctx.beginPath();trace();ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.clip();
  const band=Math.max(5,Math.floor(h/67));
  for(let y=0;y<h;y+=band){
   const hh=Math.min(band,h-y),v=y/h,depth=Math.max(0,v-(1-tank.level));
   const flow=Math.sin(v*25-elapsed*1.35)*w*.011+Math.cos(v*55+elapsed*.95)*w*.004+tank.modes[0]*w*.055;
   const refraction=flow*(.72+depth);
   const sy=clamp(y+Math.sin(v*21+elapsed*1.1)*h*.006,0,Math.max(0,h-hh));
   ctx.drawImage(backing,0,sy,w,hh,refraction-w*.021,y,w*1.042,hh+1);
  }
  // Feather a continuously refracted optical lens into the submerged photo.
  // Thin scanlines and a radial alpha mask avoid visible mosaic tile seams.
  if(pressure>.025||ripple.active>.015){
   const extent=lensCanvas.width,r=extent*.5,cx=px*w,cy=(1-py)*h;
   lens.clearRect(0,0,extent,extent);
   const row=Math.max(2,Math.floor(extent/52));
   for(let y=0;y<extent;y+=row){
    const hh=Math.min(row,extent-y),rel=(y+hh*.5-r)/r,v=1-(cy+y-r)/h;
    const local=Math.exp(-rel*rel*2.3),gx=ripple.heightAt(px+.018,v)-ripple.heightAt(px-.018,v),gy=ripple.heightAt(px,v+.018)-ripple.heightAt(px,v-.018);
    const zoom=1-.26*pressure*local;
    const sw=Math.min(w,extent*zoom),sy=clamp(cy+(y-r)*zoom-gy*h*.10,0,Math.max(0,h-hh));
    const sx=clamp(cx-sw*.5+gx*w*.09,0,Math.max(0,w-sw));
    lens.drawImage(backing,sx,sy,sw,hh,0,y,extent,hh);
   }
   lens.globalCompositeOperation='destination-in';
   const feather=lens.createRadialGradient(r,r,r*.13,r,r,r);
   feather.addColorStop(0,'rgba(0,0,0,.92)');feather.addColorStop(.48,'rgba(0,0,0,.68)');feather.addColorStop(1,'rgba(0,0,0,0)');
   lens.fillStyle=feather;lens.fillRect(0,0,extent,extent);
   lens.globalCompositeOperation='source-over';ctx.drawImage(lensCanvas,cx-r,cy-r);
  }
  const tint=ctx.createLinearGradient(0,Math.max(0,h*(1-tank.level)),0,h);
  tint.addColorStop(0,'rgba(1,76,87,.30)');tint.addColorStop(.48,'rgba(3,52,69,.43)');tint.addColorStop(1,'rgba(2,25,38,.63)');
  ctx.fillStyle=tint;ctx.fillRect(0,0,w,h);
  ctx.globalAlpha=.17+.10*dive;cover(ctx,ocean,w,h);ctx.globalAlpha=1;
  ctx.restore();
  // Surface reflection / textured foam. Use a narrow irregular band of the
  // actual ocean photograph, plus a short soft highlight across the crest.
  const thickness=Math.max(8,h*.042);
  ctx.save();ctx.beginPath();trace(-thickness*.25);
  for(let i=line.length-1;i>=0;i--)ctx.lineTo(i*w/(line.length-1),line[i]+thickness);
  ctx.closePath();ctx.clip();ctx.globalAlpha=.72;cover(ctx,ocean,w,h);ctx.globalAlpha=1;
  ctx.fillStyle='rgba(7,105,116,.24)';ctx.fillRect(0,0,w,h);ctx.restore();
  ctx.beginPath();trace(1);ctx.strokeStyle='rgba(166,245,226,.34)';ctx.lineWidth=Math.max(2,h*.006);ctx.stroke();
  ctx.beginPath();trace(-1);ctx.strokeStyle='rgba(228,255,245,.70)';ctx.lineWidth=Math.max(1,h*.0017);ctx.stroke();
  frames++;if(frames===1)host.dataset.firstFrame='true';
  if(now-metricsTime>150){Object.assign(host.dataset,{frames:String(frames),level:tank.level.toFixed(3),left:(tank.level+tank.height[0]).toFixed(3),right:(tank.level+tank.height[tank.count-1]).toFixed(3),energy:tank.energy().toFixed(5),pixels:String(w*h),rippleEnergy:ripple.energy().toFixed(7),repulsions:String(ripple.events),pointerPressure:pressure.toFixed(3),pointerX:px.toFixed(3),pointerY:py.toFixed(3)});metricsTime=now}
 };
 return {paint,pointer,releasePointer,impulse:(v,x)=>tank.impulse(v,x),dispose,resetClock:()=>{acc=0;rafTime=0}};
}
