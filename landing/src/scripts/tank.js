import {WebGLRenderer,Scene,OrthographicCamera,ShaderMaterial,PlaneGeometry,Mesh,TextureLoader,DataTexture,RGBAFormat,UnsignedByteType,LinearFilter,SRGBColorSpace,Vector3} from 'three';
import {TankSolver} from './tank-solver.mjs';
import {RippleField} from './ripple-field.mjs';
const vertex=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const fragment=`
varying vec2 vUv;
uniform sampler2D uHero,uOcean,uProfile,uRipple;
uniform float uTime,uLevel,uAspect,uHeroAspect,uOceanAspect,uDive,uTilt,uPixel;
uniform vec3 uPointer;
vec2 cover(vec2 uv,float ar){return (uv-.5)*vec2(min(1.,uAspect/ar),min(1.,ar/uAspect))+.5;}
float signedByte(float v){return (v-128./255.)*(255./127.);}
float h(float x){vec2 p=texture2D(uProfile,vec2(clamp(x,0.,1.),.5)).rg;return (dot(p,vec2(65280.,255.))/65535.-.5)*.96;}
float bulkSurface(float x){return uLevel+h(x)+sin(x*19.-uTime*1.35+uTilt*9.)*(.017+abs(uTilt)*.045)+sin(x*43.+uTime*2.1)*.0038;}
// A localized pressure bowl with raised shoulders: the free surface bends
// away from a cursor, instead of moving as a single rigid diagonal plane.
float pointerPressure(float x,float line){
 float dx=(x-uPointer.x)*uAspect;float dy=uPointer.y-line;float q=dx*dx/.013;
 float contact=.42+.58*exp(-dy*dy/.028);
 return uPointer.z*contact*.170*(q*2.1-1.)*exp(-q*2.1);
}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
void main(){
 vec2 uv=vUv;
 float baseLine=bulkSurface(uv.x);
 vec4 boundaryWave=texture2D(uRipple,vec2(uv.x,clamp(baseLine,.015,.985)));
 float line=baseLine+signedByte(boundaryWave.r)*.105+pointerPressure(uv.x,baseLine);
 float dist=line-uv.y;
 float d=max(dist,0.);
 float slope=(bulkSurface(uv.x+.006)-bulkSurface(uv.x-.006))/.012+signedByte(boundaryWave.g)*.82;
 slope+=(pointerPressure(uv.x+.006,baseLine)-pointerPressure(uv.x-.006,baseLine))/.012;
 float aa=max(uPixel*1.8,.002);
 float submerged=smoothstep(-aa,aa,dist);
 float dive=smoothstep(.46,.91,uDive);
 // The two-dimensional simulated wave field supplies height and normals
 // in one texture sample. Normal gradients refract the photographic scene.
 vec4 wave=texture2D(uRipple,uv);
 float elevation=signedByte(wave.r);
 vec2 gradient=vec2(signedByte(wave.g),signedByte(wave.b));
 vec2 delta=uv-uPointer.xy;
 vec2 physical=delta*vec2(uAspect,1.);
 float local=exp(-dot(physical,physical)/.015);
 // Water is pushed away under the pointer. This immediate optical lens
 // is combined with the physically propagated pressure field behind it.
 vec2 pressureLens=-delta*.60*local*uPointer.z;
 vec2 wake=gradient*vec2(.052/max(uAspect,.4),.052)+pressureLens;
 vec2 hp=cover(uv+wake*.81,uHeroAspect);
 vec2 op=cover(uv,uOceanAspect);
 vec3 hero=texture2D(uHero,clamp(hp,.001,.999)).rgb;
 vec2 flow=vec2(sin(uv.y*13.+uv.x*4.-uTime*.60),cos(uv.x*9.-uv.y*7.+uTime*.5));
 vec3 sea=texture2D(uOcean,clamp(op+flow*.018+vec2(uTilt*.06,0.)+wake*.62,.002,.998)).rgb;
 vec3 air=mix(hero,sea*.60+vec3(.004,.020,.025),dive);
 float waveLight=dot(gradient,vec2(.64,-.54));
 float ridge=max(0.,elevation);
 // Light follows signed surface normals; no painted neon circles.
 vec3 reflectedLight=vec3(.045,.20,.23)*max(0.,waveLight)*(.5+ridge*.5);
 vec3 shadow=vec3(.019,.056,.067)*max(0.,-waveLight);
 air=clamp(air+reflectedLight*.64-shadow*.65,0.,1.);
 if(dist<-.12){gl_FragColor=vec4(air,1.);
 #include <colorspace_fragment>
 return;}
 vec2 fine=vec2(sin(uv.y*31.+uv.x*7.+uTime*1.1),cos(uv.x*32.-uv.y*13.-uTime*.83));
 float nearSurface=exp(-d*5.);
 vec2 bend=vec2(slope*.027*nearSurface+uTilt*.018,-.009-d*.038)+flow*.009+fine*.0045+wake*1.12;
 bend=clamp(bend,vec2(-.105,-.105),vec2(.105,.105));
 vec3 through=texture2D(uHero,clamp(cover(uv+bend,uHeroAspect),.002,.998)).rgb;
 vec3 oceanThrough=texture2D(uOcean,clamp(cover(uv+bend+flow*.009,uOceanAspect),.002,.998)).rgb;
 through=mix(through,oceanThrough*.66,dive);
 // Transparent depth absorption and turquoise scattered light.
 vec3 absorb=exp(-vec3(1.78,.48,.22)*(d+.08));
 vec3 tint=vec3(.008,.142,.175);
 vec3 water=through*absorb+tint*(1.-absorb);
 float caustic=max(0.,luma(sea)-.20);
 water=mix(water,sea*vec3(.41,.86,.98),.19+.17*dive);
 water+=vec3(.019,.101,.12)*pow(caustic,1.5)*max(0.,1.-d*.8);
 water+=reflectedLight*1.18-shadow;
 float crestWidth=.026+min(abs(slope)*.020,.041);
 float face=exp(-abs(dist+.003)/crestWidth);
 vec2 reflected=vec2(uv.x-slope*.012,line+max(d,0.)*.75+.014);
 vec3 reflection=texture2D(uHero,clamp(cover(reflected+wake*.36,uHeroAspect),.002,.998)).rgb;
 reflection=mix(reflection,sea,dive);
 float fresnel=.07+.49*pow(clamp(abs(slope)*.60,0.,1.),2.);
 vec3 interfaceColor=mix(water,reflection,.39+fresnel*.36);
 vec3 surfaceDetail=texture2D(uOcean,clamp(vec2(op.x+uTilt*.03,.50+dist*4.8+flow.x*.048)+wake*.5,.002,.998)).rgb;
 float band=smoothstep(-.034,-.007,dist)*(1.-smoothstep(.015,.058,dist));
 interfaceColor=mix(interfaceColor,surfaceDetail*vec3(.65,.98,1.04),band*.76);
 vec3 result=mix(air,water,submerged);
 result=mix(result,interfaceColor,face*.94);
 float lip=exp(-abs(dist)*200.);
 float glow=exp(-abs(dist-.006)*78.);
 float crest=max(0.,sin(uv.x*87.+uTime*2.8+sin(uv.x*14.-uTime*1.1)));
 float sparkle=smoothstep(.24,.79,luma(surfaceDetail)+crest*.18);
 float highlights=lip*(.20+.43*sparkle)+glow*(.09+.28*sparkle)*(.35+min(abs(slope),1.));
 result=mix(result,vec3(.64,.96,.92),clamp(highlights,0.,.68));
 float bubbles=pow(max(0.,sin(uv.x*137.+sin(uv.y*64.+uTime*.65)*3.)),17.)*pow(max(0.,sin(uv.y*93.+uTime*.80)),19.);
 result+=vec3(.005,.041,.048)*bubbles*submerged*exp(-d*3.);
 result=mix(result,vec3(.006,.032,.043),smoothstep(.80,1.,dive)*.05);
 gl_FragColor=vec4(clamp(result,0.,1.),1.);
 #include <colorspace_fragment>
}
`;
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const ease=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
export async function makeTank(host,{signal,mobile=false,onLost}={}){
 const canvasElement=document.createElement('canvas');
 const options={alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:false};
 const context=canvasElement.getContext('webgl2',options);
 if(!context)throw new Error('WebGL2 unavailable');
 const renderer=new WebGLRenderer({canvas:canvasElement,context,...options});
 renderer.outputColorSpace=SRGBColorSpace;renderer.setClearColor(0x041720);
 const loader=new TextureLoader();let hero,ocean,profile,material,geometry,disposed=false,ro;
 const resources=[];
 const dispose=()=>{if(disposed)return;disposed=true;ro?.disconnect();for(const resource of resources)resource.dispose();renderer.domElement.removeEventListener('webglcontextlost',lost);renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();};
 const lost=e=>{e.preventDefault();onLost?.();};
 const abort=()=>dispose();signal?.addEventListener('abort',abort,{once:true});
 if(signal?.aborted){dispose();throw new Error('Aborted')}
 try{
  const fetchTexture=async path=>{const tex=await loader.loadAsync(path);if(disposed){tex.dispose();throw new Error('Aborted')}tex.colorSpace=SRGBColorSpace;tex.minFilter=LinearFilter;tex.magFilter=LinearFilter;tex.generateMipmaps=false;resources.push(tex);return tex};
  [hero,ocean]=await Promise.all([fetchTexture(mobile?'/images/phone.jpg':'/images/ocean-hero.webp'),fetchTexture('/images/ocean-surface.webp')]);
  if(disposed)throw new Error('Aborted');
  const tank=new TankSolver(160);tank.level=.40;
  const ripple=new RippleField(mobile?64:112,mobile?96:64);
  const rippleTexture=new DataTexture(ripple.pixels,ripple.width,ripple.height,RGBAFormat,UnsignedByteType);rippleTexture.minFilter=LinearFilter;rippleTexture.magFilter=LinearFilter;rippleTexture.generateMipmaps=false;rippleTexture.needsUpdate=true;resources.push(rippleTexture);
  profile=new DataTexture(tank.pixels,tank.count,1,RGBAFormat,UnsignedByteType);profile.minFilter=LinearFilter;profile.magFilter=LinearFilter;profile.generateMipmaps=false;profile.needsUpdate=true;resources.push(profile);
  const uniforms={uHero:{value:hero},uOcean:{value:ocean},uProfile:{value:profile},uRipple:{value:rippleTexture},uPointer:{value:new Vector3(.5,.5,0)},uTime:{value:0},uLevel:{value:tank.level},uAspect:{value:1},uHeroAspect:{value:hero.image.width/hero.image.height},uOceanAspect:{value:ocean.image.width/ocean.image.height},uDive:{value:0},uTilt:{value:0},uPixel:{value:1/720}};
  material=new ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,depthTest:false,depthWrite:false});geometry=new PlaneGeometry(2,2);resources.push(material,geometry);
  const scene=new Scene(),camera=new OrthographicCamera(-1,1,1,-1,0,1);scene.add(new Mesh(geometry,material));
  const canvas=renderer.domElement;canvas.setAttribute('aria-hidden','true');canvas.addEventListener('webglcontextlost',lost);host.appendChild(canvas);
  let scale=1,frames=0,windowStart=performance.now(),sampleFrames=0,drawn=0,accumulator=0,elapsed=0,quality=1,lastTime=0,lastMetrics=0;
  let px=.5,py=.5,traceX=-1,traceY=-1,pointerActive=false,pending=false,pressed=false,pressure=0,lastSplat=0,interactionDirty=false;
  const budget=mobile?350000:660000;
  const pointer=(x,y,down=false)=>{px=clamp(x);py=clamp(y);pointerActive=true;pending=true;pressed=pressed||down;};
  const releasePointer=()=>{pointerActive=false;if(!pressed){pending=false;traceX=-1;traceY=-1;}};
  const updatePointer=(now,dt)=>{
   if(pending&&(now-lastSplat>12||pressed)){
    const dx=traceX<0?0:px-traceX,dy=traceY<0?0:py-traceY;
    const distance=Math.hypot(dx*ripple.aspect,dy);
    if(traceX<0||distance>.005||pressed){
      const count=traceX<0?1:Math.max(1,Math.min(7,Math.ceil(distance/.032)));
      const strength=pressed?.53:clamp(.15+distance*.62,.18,.37);
      for(let i=1;i<=count;i++){const t=i/count;const x=traceX<0?px:traceX+dx*t;const y=traceY<0?py:traceY+dy*t;ripple.repel(x,y,strength/Math.sqrt(count),pressed?.080:.061);}
      // An impulse at the projected free surface reinforces displacement
      // even if the user moves a pointer high above the waterline.
      if(Math.abs(py-tank.level)>.07)ripple.repel(px,clamp(tank.level,.05,.95),strength*.36,.055);
      traceX=px;traceY=py;lastSplat=now;interactionDirty=true;
    }
    pressed=false;pending=false;if(!pointerActive){traceX=-1;traceY=-1;}
   }
   const desired=pointerActive?.91:0;
   pressure+=(desired-pressure)*(1-Math.exp(-dt*21));
   uniforms.uPointer.value.set(px,py,pressure);
  };
  const size=()=>{if(disposed)return;const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);const ratio=Math.max(.48,Math.min(1.35,devicePixelRatio,Math.sqrt(budget/(w*h)))*scale);renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);uniforms.uAspect.value=w/h;ripple.setAspect(w/h);uniforms.uPixel.value=1/Math.max(1,renderer.domElement.height)};
  ro=new ResizeObserver(size);ro.observe(host);size();
  const paint=(now,dt,progress,force)=>{
   if(disposed)return;
   elapsed+=Math.min(dt,.05);updatePointer(now,dt);accumulator=Math.min(.05,accumulator+dt);
   // First chapter keeps an approximately constant volume. In chapter two
   // the free surface rises; direction comes from actual scroll acceleration.
   const level=.40+.45*ease(.18,.87,progress);
   const step=1/120;
   while(accumulator>=step){tank.step(step,level,force);if(ripple.active>.002){ripple.step();interactionDirty=true}accumulator-=step}
   const targetInterval=quality===0?32:mobile?22:14;
   if(now-lastTime<targetInterval)return;
   lastTime=now;tank.updateProfile();profile.needsUpdate=true;if(interactionDirty){ripple.encode();rippleTexture.needsUpdate=true;interactionDirty=false;}
   uniforms.uTime.value=elapsed;uniforms.uLevel.value=tank.level;uniforms.uDive.value=progress;uniforms.uTilt.value=tank.modes[0];
   renderer.render(scene,camera);drawn++;sampleFrames++;
   if(!frames++){host.dataset.firstFrame='true'}
   if(now-lastMetrics>160){host.dataset.frames=String(drawn);host.dataset.level=tank.level.toFixed(3);host.dataset.left=(tank.level+tank.height[0]).toFixed(3);host.dataset.right=(tank.level+tank.height[tank.count-1]).toFixed(3);host.dataset.energy=tank.energy().toFixed(5);host.dataset.pixels=String(canvas.width*canvas.height);host.dataset.rippleEnergy=ripple.energy().toFixed(7);host.dataset.repulsions=String(ripple.events);host.dataset.pointerPressure=pressure.toFixed(3);host.dataset.pointerX=px.toFixed(3);host.dataset.pointerY=py.toFixed(3);lastMetrics=now;}
   if(now-windowStart>=2000){const fps=sampleFrames*1000/(now-windowStart);host.dataset.fps=fps.toFixed(0);if(fps<(mobile?27:45)&&scale>.64){scale*=.81;size()}else if(fps<24&&scale<=.64)quality=0;sampleFrames=0;windowStart=now}
  };
  return {paint,pointer,releasePointer,impulse:(v,x)=>tank.impulse(v,x),dispose:()=>{signal?.removeEventListener('abort',abort);dispose();},resetClock:()=>{accumulator=0;lastTime=0;windowStart=performance.now();sampleFrames=0}};
 }catch(e){signal?.removeEventListener('abort',abort);dispose();throw e}
}
