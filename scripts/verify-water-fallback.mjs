import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const base=process.env.TEST_BASE_URL||'http://localhost:3002';
const results=process.env.TEST_RESULTS_DIR||'/tmp/marea-water-3002';
await mkdir(results,{recursive:true});
const read=p=>p.locator('.tank-render').evaluate(e=>({...e.dataset}));
const ready=async(p,renderer)=>{await p.locator('#ocean-experience[data-engine="running"][data-renderer="'+renderer+'"]').waitFor({timeout:30000});await p.waitForFunction(()=>Number(document.querySelector('.tank-render')?.dataset.frames)>7);assert.equal(await p.locator('.tank-render canvas').count(),1)};
const errors=[];
const check=p=>{p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})};
const disabled=await chromium.launch({headless:true,args:['--no-sandbox','--disable-webgl','--disable-webgl2']});
try{
 const p=await disabled.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});check(p);await p.goto(base+'/',{waitUntil:'networkidle'});await ready(p,'canvas2d');
 assert.equal(await p.locator('#ocean-experience').getAttribute('data-fallback-reason'),'webgl-unavailable');
 assert.ok(await p.locator('.tank-render').evaluate(e=>getComputedStyle(e).opacity!=='0'));
 const before=await p.locator('.tank-render canvas').evaluate(c=>c.toDataURL());
 await p.screenshot({path:results+'/canvas-before.jpg',quality:78,type:'jpeg'});
 await p.mouse.move(1010,460);await p.mouse.move(1110,620,{steps:12});await p.waitForFunction(()=>Number(document.querySelector('.tank-render').dataset.repulsions)>4&&Number(document.querySelector('.tank-render').dataset.rippleEnergy)>.000005);
 const active=await read(p);const after=await p.locator('.tank-render canvas').evaluate(c=>c.toDataURL());assert.notEqual(before,after);assert.ok(Number(active.pointerPressure)>.4);console.log('Canvas2D pointer and rendered pixels changed:',active);
 await p.screenshot({path:results+'/canvas-pointer.jpg',quality:78,type:'jpeg'});
 const travel=await p.locator('#ocean-experience').evaluate(e=>e.offsetHeight-e.querySelector('.tank-viewport').offsetHeight);
 await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),travel*.80);await p.waitForFunction(()=>document.querySelector('#ocean-experience').dataset.chapter==='2'&&Number(document.querySelector('.tank-render').dataset.level)>.67);console.log('Canvas2D scroll/dive:',await read(p));await p.screenshot({path:results+'/canvas-dive.jpg',quality:78,type:'jpeg'});
 await p.locator('#collections').scrollIntoViewIfNeeded();await p.locator('#ocean-experience[data-engine=paused]').waitFor();assert.equal(await p.locator('.tank-render canvas').count(),0);
 await p.goto(base+'/shop',{waitUntil:'networkidle'});assert.equal(await p.locator('.market-card').count(),30);assert.equal(await p.locator('canvas').count(),0);
 const m=await disabled.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});check(m);await m.goto(base+'/');await ready(m,'canvas2d');await m.touchscreen.tap(310,620);await m.waitForFunction(()=>Number(document.querySelector('.tank-render').dataset.repulsions)>0);assert.ok(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 const reduced=await disabled.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});check(reduced);await reduced.goto(base+'/',{waitUntil:'networkidle'});assert.equal(await reduced.locator('.tank-render canvas').count(),0);await reduced.getByRole('button',{name:'Enable water motion'}).click();await ready(reduced,'canvas2d');await reduced.getByRole('button',{name:'Pause water motion'}).click();assert.equal(await reduced.locator('.tank-render canvas').count(),0);console.log('Touch, reduced-motion voluntary opt-in and opt-out, renderer disposal and lightweight shop passed');
}finally{await disabled.close()}
const gpu=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
try{
 const p=await gpu.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});check(p);await p.goto(base+'/',{waitUntil:'networkidle'});await ready(p,'webgl');await p.screenshot({path:results+'/webgl-before.jpg',quality:78,type:'jpeg'});
 await p.mouse.move(1090,380);await p.mouse.move(1170,590,{steps:12});await p.waitForFunction(()=>Number(document.querySelector('.tank-render').dataset.repulsions)>4);await p.screenshot({path:results+'/webgl-pointer.jpg',quality:78,type:'jpeg'});
 const lost=await p.locator('.tank-render canvas').evaluate(c=>{const ext=c.getContext('webgl2')?.getExtension('WEBGL_lose_context');if(ext){ext.loseContext();return true}return false});assert.equal(lost,true);await ready(p,'canvas2d');assert.equal(await p.locator('#ocean-experience').getAttribute('data-fallback-reason'),'webgl-context-lost');console.log('WebGL rendered water and context loss automatically recovered to Canvas2D.');
 assert.deepEqual(errors,[]);
}finally{await gpu.close()}
