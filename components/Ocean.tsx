'use client';
import {useEffect,useRef} from 'react';
import {WaterField} from '@/lib/water-field';

const vertexShader=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const fragmentShader=`
varying vec2 vUv;
uniform sampler2D uHero,uWater,uField;
uniform float uTime,uDive,uAmbient,uSlosh,uScroll,uAspect,uHeroAspect,uWaterAspect;
uniform vec2 uCell;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p); vec2 u=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);
}
vec2 coverUv(vec2 uv,float aspect){
 vec2 s=vec2(min(1.,uAspect/max(aspect,.001)),min(1.,aspect/max(uAspect,.001)));
 return (uv-.5)*s+.5;
}
float heightAt(vec2 uv){return texture2D(uField,clamp(uv,0.001,0.999)).r*2.-1.;}
void main(){
 vec2 uv=vUv;
 float time=uTime;
 float rise=smoothstep(.015,.93,uDive);
 float h=heightAt(uv);
 vec2 grad=vec2(heightAt(uv+vec2(uCell.x,0.))-heightAt(uv-vec2(uCell.x,0.)),heightAt(uv+vec2(0.,uCell.y))-heightAt(uv-vec2(0.,uCell.y)));
 float wide=sin(uv.x*8.1+time*.78+uDive*2.7)*.034;
 float cross=sin(uv.x*19.4-time*1.37+uDive*4.)*.013;
 float chop=sin(uv.x*51.+time*1.85+sin(uv.x*11.-time)*1.5)*.004;
 float slosh=uSlosh*(uv.x-.5)*.30;
 float line=mix(.09,1.16,rise)+wide+cross+chop+slosh+h*.045;
 float d=line-uv.y;
 float wet=smoothstep(-.009,.012,d);
 float depth=clamp(d,0.,1.);
 vec2 base=coverUv(uv,uHeroAspect);
 vec2 baseShift=vec2(.014*sin(time*.19),.01*cos(time*.16))*uDive;
 vec2 breathing=(base-.5)*(.012*sin(time*.18));
 vec3 air=texture2D(uHero,clamp(base+baseShift+breathing,.002,.998)).rgb;
 vec2 wave=vec2(sin(uv.y*44.+time*1.9+sin(uv.x*9.+time*.8)*2.0),cos(uv.x*35.-time*1.5+sin(uv.y*13.-time)*1.6));
 vec2 flow=vec2(sin(uv.y*8.+time*.45+sin(uv.x*6.-time*.25)),cos(uv.x*9.-time*.4+sin(uv.y*7.+time*.3)));
 vec2 lens=grad*.20+wave*.006+flow*.008;
 float lensStrength=mix(.45,1.25,smoothstep(0.,.25,depth));
 vec2 refracted=clamp(base+lens*lensStrength+vec2(slosh*.07,depth*.026),.002,.998);
 vec3 below=texture2D(uHero,refracted).rgb;
 vec2 surfUv=coverUv(uv,uWaterAspect);
 vec2 surfMove=(surfUv-.5)*(.035*sin(time*.17))+flow*.023+grad*.14+vec2(sin(time*.23)*.035,-uScroll*.035);
 vec3 current=texture2D(uWater,clamp(surfUv+surfMove,.002,.998)).rgb;
 vec3 deep=texture2D(uWater,clamp(coverUv(uv*.98+.01,uWaterAspect)-surfMove*.55+vec2(0.,sin(time*.2)*.045),.002,.998)).rgb;
 vec3 waterColor=mix(current,deep,.31+.18*sin(time*.6+uv.x*3.));
 float caustic=max(0.,sin((uv.x*14.+uv.y*21.)+sin(uv.x*29.+time*.8)*1.5+time*1.4));
 caustic=pow(max(.0001,caustic),11.)*max(0.,1.-depth*.8);
 float textureLight=dot(waterColor,vec3(.20,.65,.15));
 vec3 filtered=below*vec3(.33,.87,1.03)+vec3(.004,.043,.052);
 vec3 water=mix(filtered,waterColor*vec3(.47,.85,1.05),.33+.27*smoothstep(.04,.66,depth));
 water+=vec3(.016,.105,.121)*caustic*(.7+textureLight);
 water+=vec3(.035,.15,.16)*abs(grad.x+grad.y)*.8;
 float lip=exp(-abs(d)*180.);
 float rim=exp(-abs(d-.005)*72.);
 float foamGrain=noise(vec2(uv.x*160.+time*6.,uv.y*220.-time*4.));
 float foamCoarse=noise(vec2(uv.x*36.+sin(time*.4)*3.,uv.y*62.+time*1.7));
 float foamMask=smoothstep(.43,.86,foamGrain*.58+foamCoarse*.65);
 float whitecap=exp(-abs(d-.009)*68.)*foamMask;
 float foam=(lip*.23+rim*.18+whitecap*.58)*(1.-uAmbient);
 vec3 combined=mix(air,water,wet);
 combined=mix(combined,vec3(.56,.88,.89),clamp(foam,0.,.86));
 // As the sticky scene ends, the same moving water becomes the page's deep-sea backdrop.
 vec3 abyss=vec3(.005,.023,.034);
 vec3 ambient=abyss+waterColor*vec3(.10,.27,.32)+vec3(.001,.013,.016)*caustic;
 ambient+=vec3(.007,.037,.045)*abs(grad.x+grad.y);
 combined=mix(combined,ambient,smoothstep(0.,1.,uAmbient));
 gl_FragColor=vec4(clamp(combined,0.,1.),1.);
 #include <colorspace_fragment>
}
`;
const clamp=(x:number,min=0,max=1)=>Math.min(max,Math.max(min,x));

export default function Ocean(){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const host=ref.current;if(!host)return;
  const page=host.closest<HTMLElement>('.home-page');
  const stage=page?.querySelector<HTMLElement>('.hero-stage');
  const sceneEl=page?.querySelector<HTMLElement>('.hero');
  const story=page?.querySelector<HTMLElement>('.story');
  if(!page||!stage||!sceneEl)return;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let epoch=0,disposed=false,stop=()=>{};
  const start=async()=>{
   const token=++epoch;if(motion.matches||disposed)return;
   let ended=false,raf=0;
   const valid=()=>!ended&&!disposed&&token===epoch&&!motion.matches;
   const reveals=Array.from(page.querySelectorAll<HTMLElement>('[data-reveal],.category-card,.featured-grid .product-card,.quality-grid article'));
   const revealObserver=new IntersectionObserver(entries=>{
    for(const e of entries)if(e.isIntersecting){(e.target as HTMLElement).dataset.inview='true';revealObserver.unobserve(e.target)}
   },{threshold:.09,rootMargin:'0px 0px -30px 0px'});
   for(const el of reveals){const bounds=el.getBoundingClientRect();if(bounds.top<innerHeight&&bounds.bottom>0)el.dataset.inview='true';else revealObserver.observe(el)}
   page.dataset.motion='ready';
   let lenis:import('lenis').default|undefined;
   let destroyWebGL=()=>{};
   let render:(ms:number,dt:number,dive:number,ambient:number,slosh:number,dy:number,scroll:number)=>void=()=>{};
   let height=innerHeight,width=innerWidth,travel=1,storyTop=0;
   let prev=scrollY,last=performance.now(),dive=0,slosh=0,storyDrift=0,lastCSS=-1;
   const resize=()=>{height=innerHeight;width=innerWidth;travel=Math.max(1,stage.offsetHeight-sceneEl.offsetHeight);storyTop=(story?.getBoundingClientRect().top||0)+scrollY};
   const sizeObserver=new ResizeObserver(resize);sizeObserver.observe(stage);sizeObserver.observe(page);window.addEventListener('resize',resize,{passive:true});resize();
   const cleanup=()=>{
    if(ended)return;ended=true;cancelAnimationFrame(raf);revealObserver.disconnect();sizeObserver.disconnect();window.removeEventListener('resize',resize);
    lenis?.destroy();destroyWebGL();delete page.dataset.motion;delete page.dataset.water;delete page.dataset.diveMode;page.style.removeProperty('--dive');page.style.removeProperty('--hero-out');page.style.removeProperty('--dive-in');page.style.removeProperty('--story-drift');
    for(const el of reveals)delete el.dataset.inview;delete host.dataset.webgl;delete host.dataset.scroll;delete host.dataset.waterLevel;
   };
   stop=cleanup;
   try{
    const {default:Lenis}=await import('lenis');if(!valid())return;
    lenis=new Lenis({duration:1.12,smoothWheel:true,anchors:{offset:-88},prevent:node=>node instanceof HTMLElement&&!!node.closest('dialog,textarea,[data-lenis-prevent]')});
   }catch{/* Native scrolling remains fully functional. */}
   if(!valid())return;
   const frame=(ms:number)=>{
    if(!valid())return;raf=requestAnimationFrame(frame);lenis?.raf(ms);
    const dt=clamp((ms-last)/1000,.001,.05);last=ms;
    const y=scrollY,dy=y-prev;prev=y;
    const target=clamp(y/travel);dive+=(target-dive)*(1-Math.exp(-dt*12));
    const velocity=clamp(dy/(Math.max(dt,.001)*1700),-1,1);
    slosh+=(velocity-slosh)*(1-Math.exp(-dt*5.5));
    const ambient=clamp((y-travel+height*.02)/(height*.68));
    storyDrift=clamp((y-storyTop+height*.6)/height,-1,1)*26;
    if(Math.abs(dive-lastCSS)>.0006||Math.abs(dy)>.01){
     lastCSS=dive;page.style.setProperty('--dive',dive.toFixed(4));
     page.style.setProperty('--hero-out',clamp((dive-.14)/.48).toFixed(4));
     page.style.setProperty('--dive-in',clamp((dive-.55)/.28).toFixed(4));
     page.style.setProperty('--story-drift',storyDrift.toFixed(1)+'px');
     page.dataset.diveMode=dive>.67?'submerged':'surface';
    }
    if(!document.hidden)render(ms,dt,dive,ambient,slosh,dy,y/Math.max(height,1));
   };
   raf=requestAnimationFrame(frame);
   // Browser-only render resources; the server-rendered photograph stays visible
   // until the first successful textured frame.
   try{
    const THREE=await import('three');if(!valid())return;
    const renderer=new THREE.WebGLRenderer({alpha:false,antialias:false,powerPreference:'high-performance'});
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.setClearColor(0x041720);
    const canvas=renderer.domElement;canvas.setAttribute('aria-hidden','true');canvas.style.display='block';host.appendChild(canvas);
    let dead=false;let heroTex:import('three').Texture|undefined,waterTex:import('three').Texture|undefined;
    const releaseRenderer=()=>{if(dead)return;dead=true;render=()=>{};renderer.dispose();canvas.remove();delete page.dataset.water;host.dataset.webgl='fallback'};
    destroyWebGL=releaseRenderer;
    const loader=new THREE.TextureLoader();
    const loadTexture=async(path:string)=>{const tex=await loader.loadAsync(path);tex.colorSpace=THREE.SRGBColorSpace;tex.minFilter=THREE.LinearFilter;tex.magFilter=THREE.LinearFilter;tex.generateMipmaps=false;return tex};
    try{[heroTex,waterTex]=await Promise.all([loadTexture('/images/ocean-hero.webp'),loadTexture('/images/ocean-surface.webp')]);}catch{releaseRenderer();return}
    if(!valid()||dead){heroTex.dispose();waterTex.dispose();releaseRenderer();return}
    const field=new WaterField(width<768?96:144,width<768?56:80);
    const fieldTexture=new THREE.DataTexture(field.pixels,field.width,field.height,THREE.RedFormat,THREE.UnsignedByteType);
    fieldTexture.minFilter=THREE.LinearFilter;fieldTexture.magFilter=THREE.LinearFilter;fieldTexture.generateMipmaps=false;fieldTexture.unpackAlignment=1;fieldTexture.needsUpdate=true;
    const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    const uniforms={uHero:{value:heroTex},uWater:{value:waterTex},uField:{value:fieldTexture},uCell:{value:new THREE.Vector2(1/field.width,1/field.height)},uTime:{value:0},uDive:{value:0},uAmbient:{value:0},uSlosh:{value:0},uScroll:{value:0},uAspect:{value:width/height},uHeroAspect:{value:heroTex.image.width/heroTex.image.height},uWaterAspect:{value:waterTex.image.width/waterTex.image.height}};
    const material=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false});
    const geometry=new THREE.PlaneGeometry(2,2);scene.add(new THREE.Mesh(geometry,material));
    let resolutionScale=1,rendered=0,lastRender=0,lastMetrics=0,lastImpulse=0,accum=0,frames=0,qualitySince=performance.now(),qualityFrames=0,pointerX=0,pointerY=0,pointerPending=false,lastPointerX=-1,lastPointerY=-1,pointerStrength=.34;
    const mobile=matchMedia('(max-width: 767px)').matches;
    const setSize=()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;const targetPixels=mobile?770000:1550000;const ratio=Math.min(devicePixelRatio,1.5,Math.sqrt(targetPixels/(w*h)))*resolutionScale;renderer.setPixelRatio(Math.max(.62,ratio));renderer.setSize(w,h,false);uniforms.uAspect.value=w/h};
    const canvasResize=new ResizeObserver(setSize);canvasResize.observe(host);setSize();
    const pointer=(e:PointerEvent)=>{const x=clamp(e.clientX/innerWidth),y=clamp(1-e.clientY/innerHeight);const distance=Math.hypot(x-lastPointerX,y-lastPointerY);if(distance>.014){pointerX=x;pointerY=y;pointerStrength=clamp(distance*1.7+.22,.22,.65);pointerPending=true;lastPointerX=x;lastPointerY=y}};
    const touch=(e:PointerEvent)=>{pointerX=clamp(e.clientX/innerWidth);pointerY=clamp(1-e.clientY/innerHeight);pointerStrength=.65;pointerPending=true};
    window.addEventListener('pointermove',pointer,{passive:true});window.addEventListener('pointerdown',touch,{passive:true});
    const contextLost=(e:Event)=>{e.preventDefault();destroyWebGL()};
    canvas.addEventListener('webglcontextlost',contextLost);
    destroyWebGL=()=>{
     canvasResize.disconnect();window.removeEventListener('pointermove',pointer);window.removeEventListener('pointerdown',touch);canvas.removeEventListener('webglcontextlost',contextLost);
     material.dispose();geometry.dispose();fieldTexture.dispose();heroTex?.dispose();waterTex?.dispose();releaseRenderer();
    };
    field.disturb(.23,.07,.48,6);field.disturb(.77,.1,-.36,5);
    const started=performance.now();
    render=(ms,dt,p,a,tilt,dy,scroll)=>{
     const baseLevel=.09+1.07*(p*p*(3-2*p));
     if(pointerPending){if(pointerY<=baseLevel+.10||a>.45)field.disturb(pointerX,pointerY,pointerStrength,6);pointerPending=false}
     if(Math.abs(dy)>.7&&ms-lastImpulse>54){
      lastImpulse=ms;
      const strength=clamp(dy*.023,-.6,.6);
      const x=.18+.64*(.5+.5*Math.sin(ms*.0031));
      field.disturb(x,clamp(baseLevel,0.025,.975),strength,7);
      field.disturb(1-x,clamp(baseLevel-.07,.025,.975),-strength*.48,5);
     }
     accum=Math.min(.055,accum+dt);
     const minInterval=mobile?29:14;
     if(ms-lastRender<minInterval)return;
     while(accum>=1/60){field.step();accum-=1/60}
     field.encode();fieldTexture.needsUpdate=true;
     uniforms.uTime.value=(ms-started)*.001;uniforms.uDive.value=p;uniforms.uAmbient.value=a;uniforms.uSlosh.value=tilt;uniforms.uScroll.value=scroll;
     renderer.render(scene,camera);lastRender=ms;frames++;qualityFrames++;
     if(!rendered){rendered=1;page.dataset.water='active';host.dataset.webgl='active';resize()}
     if(ms-lastMetrics>140){host.dataset.scroll=p.toFixed(3);host.dataset.waterLevel=baseLevel.toFixed(3);host.dataset.rippleEnergy=field.energy().toFixed(5);host.dataset.frame=String(frames);lastMetrics=ms}
     if(ms-qualitySince>1800){const fps=qualityFrames*1000/(ms-qualitySince);host.dataset.fps=fps.toFixed(0);if(fps<(mobile?22:34)&&resolutionScale>.71){resolutionScale*=.82;setSize()}qualitySince=ms;qualityFrames=0}
    };
   }catch{destroyWebGL();host.dataset.webgl='fallback';delete page.dataset.water;}
  };
  const onPreference=()=>{++epoch;stop();if(!motion.matches)void start()};
  motion.addEventListener('change',onPreference);void start();
  return()=>{disposed=true;++epoch;motion.removeEventListener('change',onPreference);stop()};
 },[]);
 return <div className="ocean-canvas liquid-viewport" ref={ref} aria-hidden="true"/>;
}
