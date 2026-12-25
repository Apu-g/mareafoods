// Continuous periodic glass field and independent directional coverage gate.
// The field never pauses during the page commit, even on a slow render.
type Transition={cancel:()=>void;commit:Promise<void>;reveal:()=>void;finished:Promise<void>};
let active:Transition|undefined;
const rand=(n:number)=>((Math.sin(n*127.1+311.7)*43758.5453)%1+1)%1;
function motionAllowed(){return !matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motionOptIn==='true'}

export function beginOceanTransition():Transition{
 if(active)return active;
 if(!motionAllowed())return {cancel:()=>{},commit:Promise.resolve(),reveal:()=>{},finished:Promise.resolve()};
 const mobile=matchMedia('(max-width: 760px)').matches;
 const node=document.createElement('div');
 node.id='marea-water-loader';
 node.className='bubble-transition bubble-transition--curtain bubble-transition--'+(mobile?'vertical':'horizontal');
 node.dataset.direction=mobile?'bottom-top':'left-right';
 node.dataset.phase='filling';
 node.setAttribute('aria-hidden','true');
 document.body.append(node);
 const w=node.clientWidth||innerWidth,h=node.clientHeight||innerHeight;
 const axis=mobile?h:w;
 const feather=mobile?135:220;
 const maskLength=axis+feather*2;
 const phaseDuration=mobile?1400:1550;

 const curtain=document.createElement('div');curtain.className='bubble-curtain__body';
 const field=document.createElement('div');field.className='bubble-curtain__field';
 // A feathered mask longer than the viewport has a fully opaque middle
 // exactly matching the viewport. At full cover, only the mask is held;
 // the looping glass field continues its steady edge-to-edge drift.
 const maskSupported=CSS.supports('mask-image','linear-gradient(black, transparent)');
 const pos=(value:number)=>mobile?'0px '+value+'px':value+'px 0px';
 const start=mobile?axis:-maskLength,full=-feather,exit=mobile?-maskLength:axis;
 // A broad, S-shaped alpha ramp blends the backgrounds rather than
 // making either edge look like a hard wipe. The middle remains opaque.
 const maskImage='linear-gradient(to '+(mobile?'bottom':'right')+',transparent 0px,rgba(0,0,0,.10) '+(feather*.20)+'px,rgba(0,0,0,.5) '+(feather*.50)+'px,rgba(0,0,0,.90) '+(feather*.80)+'px,black '+feather+'px,black '+(axis+feather)+'px,rgba(0,0,0,.90) '+(axis+feather*1.20)+'px,rgba(0,0,0,.5) '+(axis+feather*1.50)+'px,rgba(0,0,0,.10) '+(axis+feather*1.80)+'px,transparent '+maskLength+'px)';
 if(maskSupported){
  curtain.style.maskImage=maskImage;
  curtain.style.maskSize=mobile?'100% '+maskLength+'px':maskLength+'px 100%';
  curtain.style.maskPosition=pos(start);
 }
 const clipStart=mobile?'inset(100% 0 0 0)':'inset(0 100% 0 0)';
 const clipFull='inset(0 0 0 0)';
 const clipExit=mobile?'inset(0 0 100% 0)':'inset(0 0 0 100%)';
 if(!maskSupported)curtain.style.clipPath=clipStart;
 node.dataset.coverMethod=maskSupported?'feathered-mask':'clip';
 node.dataset.fullMaskPosition=pos(full);

 // Organic bubble clusters on a periodic tile: no rows, columns or bands.
 // Soft random density pockets and local spacing make the soap bubbles
 // alternately gather and separate, while the visible texture stays intact.
 const target=Math.max(72,Math.min(mobile?440:980,Math.round(w*h/(mobile?1120:2100))));
 const shortSide=Math.min(w,h);
 const hotspots=Array.from({length:7},(_,i)=>({
  x:rand(i*31+1601)*w,y:rand(i*31+1602)*h,r:shortSide*(.12+rand(i*31+1603)*.20)
 }));
 const points:{x:number;y:number;size:number;seed:number;depth:number}[]=[];
 const fragment=document.createDocumentFragment();
 let baseCount=0,floatCount=0;
 const distance2=(x:number,y:number,px:number,py:number)=>{
  let dx=Math.abs(x-px),dy=Math.abs(y-py);
  if(mobile)dy=Math.min(dy,h-dy);else dx=Math.min(dx,w-dx);
  return dx*dx+dy*dy;
 };
 for(let attempt=0;points.length<target&&attempt<target*28;attempt++){
  const seed=attempt*19+901;
  const x=rand(seed+1)*w,y=rand(seed+2)*h;
  const pocket=Math.max(...hotspots.map(p=>Math.exp(-distance2(x,y,p.x,p.y)/(2*p.r*p.r))));
  if(rand(seed+3)>.43+.57*pocket)continue;
  const depth=rand(seed+4);
  let size=depth<.34?12+rand(seed+5)*22:depth<.88?32+rand(seed+5)*30:64+rand(seed+5)*40;
  if(mobile)size*=.74;
  // Keep a little breathing room while still permitting natural overlap
  // between differently sized near, middle and distant glass bubbles.
  if(points.some(p=>distance2(x,y,p.x,p.y)<Math.pow((size+p.size)*.25+3,2)))continue;
  points.push({x,y,size,seed,depth});
 }
 for(const point of points){
  const {x,y,size,seed,depth}=point;
  const floating=rand(seed+6)<.28;
  const wx=(rand(seed+7)-.5)*(mobile?32:20);
  const wy=(rand(seed+8)-.5)*(mobile?20:42);
  const period=2200+rand(seed+9)*2100;
  const delay=-rand(seed+10)*period;
  const radius=size/2+5+(floating?Math.abs(mobile?wy:wx):0);
  const opacity=(.55+depth*.35).toFixed(2),shine=((rand(seed+11)-.5)*26).toFixed(0)+'deg';
  const insert=(offset:number)=>{
   const b=document.createElement('i');b.className='bubble-transition__bubble';
   if(offset===0)b.dataset.base='true';
   if(floating)b.dataset.float='true';
   b.style.cssText='--x:'+(x+(mobile?0:offset)).toFixed(1)+'px;--y:'+(y+(mobile?offset:0)).toFixed(1)+'px;--size:'+size.toFixed(1)+'px;--opacity:'+opacity+';--shine:'+shine
    +(floating?';--wander-x:'+wx.toFixed(1)+'px;--wander-y:'+wy.toFixed(1)+'px;--wander-time:'+period.toFixed(0)+'ms;--wander-delay:'+delay.toFixed(0)+'ms':'');
   fragment.append(b);
  };
  const along=mobile?y:x;
  insert(0);insert(axis);
  if(along+radius>axis)insert(-axis);
  if(along-radius<0)insert(axis*2);
  baseCount++;
  if(floating)floatCount++;
 }
 node.dataset.floatingBubbleCount=String(floatCount);
 node.dataset.phaseDuration=String(phaseDuration);
 node.dataset.feather=String(feather);
 node.dataset.visibleBubbleCount=String(baseCount);
 field.append(fragment);curtain.append(field);node.append(curtain);

 // Equal mask and particle velocities. The adjacent tile has the same
 // positions, shapes and opacity, so even the infinite loop is continuous.
 const moveDuration=phaseDuration*axis/(axis+feather);
 const position=(n:number)=>mobile?'translate3d(0,'+n+'px,0)':'translate3d('+n+'px,0,0)';
 const drift=field.animate(
  mobile?[{transform:position(0)},{transform:position(-axis)}]:
         [{transform:position(-axis)},{transform:position(0)}],
  {duration:moveDuration,easing:'linear',iterations:Infinity}
 );
 const maskFrames=(a:number,b:number,c:string,d:string):Keyframe[]=>maskSupported?
  [{maskPosition:pos(a)},{maskPosition:pos(b)}]:[{clipPath:c},{clipPath:d}];
 let mask=curtain.animate(maskFrames(start,full,clipStart,clipFull),{duration:phaseDuration,easing:'linear',fill:'both'});
 let resolveCommit!:()=>void,resolveFinished!:()=>void;
 const commit=new Promise<void>(resolve=>{resolveCommit=resolve});
 const finished=new Promise<void>(resolve=>{resolveFinished=resolve});
 let closed=false,covered=false,revealing=false;
 const seal=()=>{
  if(closed||covered)return;
  covered=true;
  if(maskSupported){curtain.style.maskPosition=pos(full);curtain.style.maskImage='none';}
  else curtain.style.clipPath=clipFull;
  mask.cancel();
  node.dataset.covered='true';node.dataset.phase='covered';
  resolveCommit();
 };
 const cancel=()=>{
  if(closed)return;closed=true;
  mask.cancel();drift.cancel();resolveCommit();node.remove();resolveFinished();
  if(active?.cancel===cancel)active=undefined;
 };
 const reveal=()=>{
  if(closed||revealing)return;
  if(!covered){void commit.then(reveal);return}
  revealing=true;node.dataset.phase='revealing';
  // The caller has synchronously mounted the destination behind the covered
  // curtain. Wait until the next paint before starting the clear-out.
  requestAnimationFrame(()=>{
   if(closed)return;
   if(maskSupported){curtain.style.maskImage=maskImage;curtain.style.maskPosition=pos(full)}
   mask=curtain.animate(maskFrames(full,exit,clipFull,clipExit),{duration:phaseDuration,easing:'linear',fill:'both'});
   void mask.finished.then(cancel,()=>{});
  });
 };
 active={cancel,commit,reveal,finished};
 void mask.finished.then(seal,()=>{});
 return active;
}
export function cancelOceanTransition(){active?.cancel()}
