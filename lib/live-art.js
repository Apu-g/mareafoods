// Living water picture — renders an image in WebGL and animates the water in it.
// Ripple refraction, light rays, caustics, rising bubbles inside the water and
// circular ripples that follow the pointer. Pauses off screen and under reduced
// motion. Falls back to the plain image when WebGL is missing.
import {
  WebGLRenderer, Scene, OrthographicCamera, Mesh, PlaneGeometry, ShaderMaterial,
  CanvasTexture, LinearFilter, ClampToEdgeWrapping, DoubleSide, Vector2
} from 'three';

const VERT = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}`;

const FRAG = `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uCover;
uniform float uTime;
uniform float uWaterline;
uniform vec2 uPointer;
uniform float uPointerOn;
uniform float uAspect;
uniform float uStrength;
varying vec2 vUv;
float hash(float n){return fract(sin(n)*43758.5453);}
void main(){
  vec2 uv=vUv;
  float t=uTime;
  float waterY=1.0-uWaterline;
  float water=smoothstep(waterY+0.025,waterY-0.045,uv.y);
  float surface=exp(-abs(uv.y-waterY)*58.0);
  float dpt=clamp((waterY-uv.y)/max(waterY,0.001),0.0,1.0);
  // Slow refraction in the water, calmer in the air above.
  vec2 off=vec2(0.0);
  float w1=sin(uv.y*34.0+t*1.5+sin(uv.x*9.0+t*0.6)*1.3);
  float w2=cos(uv.x*26.0-t*1.2+sin(uv.y*7.0+t*0.5)*1.2);
  off+=vec2(w1,w2)*0.0042*(0.30+0.70*water)*uStrength;
  // The waterline itself breathes.
  float wave=(sin(uv.x*17.0+t*1.6)*0.0032+sin(uv.x*37.0-t*1.1)*0.0016)*uStrength;
  off.y+=wave*(0.25+0.75*water);
  // Pointer ripples.
  vec2 toP=(uv-uPointer)*vec2(uAspect,1.0);
  float pd=length(toP);
  float pwave=sin(pd*62.0-t*5.0)*exp(-pd*8.5)*uPointerOn;
  off+=normalize(toP+1e-5)*pwave*0.018;
  vec2 iuv=clamp((uv+off-0.5)*uCover+0.5,0.002,0.998);
  vec3 col=texture2D(uTex,iuv).rgb;
  // Sun rays under the surface.
  float rays=sin((uv.x*2.1+uv.y*0.7)*14.0+t*0.55+sin(uv.y*5.0+t*0.3)*1.6);
  rays=pow(max(rays,0.0),3.0);
  col+=vec3(0.28,0.58,0.78)*rays*water*(1.0-0.6*dpt)*0.13*uStrength;
  // Caustic shimmer near the surface.
  float caust=sin(uv.x*22.0+t*1.3+sin(uv.y*15.0-t)*1.4)*sin(uv.x*9.0-t*0.9+uv.y*13.0);
  col+=vec3(0.45,0.8,0.95)*max(caust,0.0)*water*exp(-dpt*2.4)*0.16*uStrength;
  // Glint on the waterline.
  col+=vec3(0.65,0.9,1.0)*surface*(0.5+0.5*sin(uv.x*40.0+t*2.2))*0.15*uStrength;
  // Bubbles rising inside the water.
  float bub=0.0;
  for(int i=0;i<BUBBLES;i++){
    float fi=float(i);
    float s1=hash(fi*12.73+1.0),s2=hash(fi*7.31+4.0),s3=hash(fi*3.17+9.0);
    float bx=0.06+0.88*s1+0.012*sin(t*(0.6+s2)+fi*2.0);
    float speed=0.020+0.055*s2;
    float by=fract(s3+t*speed);
    vec2 c=vec2(bx,by*waterY);
    float r=(0.0040+0.012*s1*s3)*(0.55+0.65*by);
    float d=length((uv-c)*vec2(uAspect,1.0));
    float ring=smoothstep(r*0.34,0.0,abs(d-r));
    float glow=smoothstep(r*0.6,0.0,d)*0.2*smoothstep(-0.002,0.01,uv.y-c.y);
    bub+=(ring*0.9+glow)*smoothstep(0.0,0.12,by)*(1.0-smoothstep(0.88,1.0,by));
  }
  col=mix(col,vec3(0.86,0.97,1.0),clamp(bub,0.0,1.0)*0.85*water*uStrength);
  gl_FragColor=vec4(col,1.0);
}`;

const motionOn=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motionOptIn==='true';

export function createWaterArt(host,opts={}){
 const img=opts.image||host.querySelector('img');
 if(!img||typeof WebGLRenderingContext==='undefined')return null;
 const mobile=matchMedia('(max-width:670px)').matches;
 const canvas=document.createElement('canvas');
 canvas.className='water-art-canvas';
 canvas.setAttribute('aria-hidden','true');
 const context=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'})
  ||canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
 if(!context)return null;
 let renderer;
 try{renderer=new WebGLRenderer({canvas,context,antialias:false,alpha:false,depth:false,stencil:false})}
 catch{return null}
 renderer.setClearColor(0x041a2b,1);
 const scene=new Scene(),camera=new OrthographicCamera(-1,1,1,-1,0,1);
 let material=null,mesh=null,texture=null,disposed=false,raf=0,last=0,time=0,frames=0,shown=false,visible=false;
 let W=1,H=1,dpr=1,pOn=0,pTarget=0,ptrU=0.5,ptrV=0.5,imgAspect=1;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');

 const load=()=>{
  const image=new Image();
  image.decoding='async';
  image.crossOrigin='anonymous';
  image.onload=()=>{
   if(disposed)return;
   imgAspect=image.naturalWidth/image.naturalHeight;
   texture=new CanvasTexture(image);
   texture.minFilter=LinearFilter;texture.magFilter=LinearFilter;
   texture.wrapS=ClampToEdgeWrapping;texture.wrapT=ClampToEdgeWrapping;
   texture.generateMipmaps=false;
   material=new ShaderMaterial({
    vertexShader:VERT,fragmentShader:FRAG,side:DoubleSide,depthTest:false,depthWrite:false,
    defines:{BUBBLES:mobile?'7':'12'},
    uniforms:{
     uTex:{value:texture},uCover:{value:new Vector2(1,1)},uTime:{value:0},
     uWaterline:{value:opts.waterline??0.5},uPointer:{value:new Vector2(0.5,0.5)},
     uPointerOn:{value:0},uAspect:{value:1},uStrength:{value:opts.strength??1}
    }
   });
   mesh=new Mesh(new PlaneGeometry(2,2),material);
   mesh.frustumCulled=false;
   scene.add(mesh);
   size();
   host.appendChild(canvas);
   host.dataset.waterArt='loading';
   io.observe(host);
   if(visible)start();
  };
  image.src=opts.src||img.currentSrc||img.src;
 };
 const size=()=>{
  if(disposed||!material)return;
  const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
  W=w;H=h;
  dpr=Math.min(window.devicePixelRatio||1,mobile?1.2:1.6);
  renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
  const box=w/h,tall=imgAspect<box;
  material.uniforms.uCover.value.set(tall?1:box/imgAspect,tall?imgAspect/box:1);
  material.uniforms.uAspect.value=box;
  canvas.dataset.pixels=Math.round(w*dpr)+'x'+Math.round(h*dpr);
 };
 const advance=(dt)=>{
  time+=dt;
  pOn+=(pTarget-pOn)*(1-Math.exp(-dt*5));
  material.uniforms.uTime.value=time;
  material.uniforms.uPointer.value.set(ptrU,ptrV);
  material.uniforms.uPointerOn.value=pOn;
 };
 const tick=now=>{
  if(disposed)return;
  raf=requestAnimationFrame(tick);
  if(!visible||document.hidden)return;
  if(!motionOn()){host.dataset.waterArt='paused';return}
  const dt=last?Math.min(0.05,Math.max(0.001,(now-last)/1000)):1/60;
  last=now;
  advance(dt);
  renderer.render(scene,camera);
  frames++;
  if(!shown){shown=true;host.dataset.waterArt='ready'}
  if(now-lastMark>400){canvas.dataset.frames=String(frames);host.dataset.waterArtFrames=String(frames);lastMark=now}
 };
 let lastMark=performance.now();
 const start=()=>{
  if(disposed||raf||!material)return;
  if(renderer.getContext().isContextLost())return;
  if(!motionOn()){host.dataset.waterArt='paused';return}
  if(host.dataset.waterArt==='paused'){host.dataset.waterArt='loading'}
  last=0;raf=requestAnimationFrame(tick);
 };
 const pause=()=>{if(raf){cancelAnimationFrame(raf);raf=0}};
 const io=new IntersectionObserver(entries=>{
  visible=entries[0].isIntersecting;
  if(visible)start();else pause();
 },{rootMargin:'120px 0px'});
 const ro=new ResizeObserver(size);
 const onPointer=e=>{
  if(disposed||!material)return;
  const r=host.getBoundingClientRect();
  if(!r.width||!r.height)return;
  ptrU=(e.clientX-r.left)/r.width;
  ptrV=1-(e.clientY-r.top)/r.height;
  if(ptrU<0||ptrU>1||ptrV<0||ptrV>1)return;
  pTarget=1;
 };
 const onLeave=()=>{pTarget=0};
 const onMotion=()=>{
  if(!motionOn()){pause();if(host.dataset.waterArt==='ready')host.dataset.waterArt='paused'}
  else if(visible)start();
 };
 const onVis=()=>{if(document.hidden)pause();else if(visible)start()};
 host.addEventListener('pointermove',onPointer,{passive:true});
 host.addEventListener('pointerdown',onPointer,{passive:true});
 host.addEventListener('pointerleave',onLeave,{passive:true});
 host.addEventListener('pointercancel',onLeave,{passive:true});
 reduced.addEventListener('change',onMotion);
 document.addEventListener('visibilitychange',onVis);
 if(!motionOn()){host.dataset.waterArt='paused';ro.observe(host);return {dispose(){ro.disconnect()}}}
 ro.observe(host);
 load();
 const dispose=()=>{
  if(disposed)return;disposed=true;pause();io.disconnect();ro.disconnect();
  host.removeEventListener('pointermove',onPointer);host.removeEventListener('pointerdown',onPointer);
  host.removeEventListener('pointerleave',onLeave);host.removeEventListener('pointercancel',onLeave);
  reduced.removeEventListener('change',onMotion);document.removeEventListener('visibilitychange',onVis);
  if(mesh){mesh.geometry.dispose()}
  material?.dispose();texture?.dispose();
  renderer.dispose();renderer.forceContextLoss();
  canvas.remove();
  delete host.dataset.waterArt;delete host.dataset.waterArtFrames;
 };
 window.addEventListener('pagehide',dispose);
 return {canvas,dispose};
}
