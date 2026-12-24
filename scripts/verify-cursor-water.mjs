import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3015';await mkdir('test-results',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const errors=[];const watch=p=>{p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|THREE|hydration|Failed to load resource/i.test(m.text()))errors.push(m.text())})};
const read=p=>p.locator('.tank-render').evaluate(e=>({...e.dataset}));
const ready=async p=>{await p.locator('#ocean-experience[data-engine=running]').waitFor({timeout:30000});await p.waitForFunction(()=>Number(document.querySelector('.tank-render')?.dataset.frames)>6)};
try{
 const p=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});watch(p);
 await p.goto(base+'/',{waitUntil:'networkidle'});await ready(p);
 await p.waitForTimeout(1600);const before=await read(p);assert.equal(Number(before.repulsions),0);console.log('Idle',before);
 await p.screenshot({path:'test-results/ripple-before.png'});
 // No clicks or scroll: continuous mouse movement must create a local wake.
 await p.mouse.move(1030,350);await p.mouse.move(1160,455,{steps:9});await p.mouse.move(1070,595,{steps:8});await p.mouse.move(1100,665,{steps:5});
 await p.waitForFunction(()=>Number(document.querySelector('.tank-render').dataset.repulsions)>6&&Number(document.querySelector('.tank-render').dataset.rippleEnergy)>.00001,{timeout:6000});
 const active=await read(p);console.log('Mouse only',active);assert.ok(Number(active.pointerPressure)>.40);assert.ok(Math.abs(Number(active.pointerX)-1100/1440)<.07);assert.ok(Number(active.rippleEnergy)>.00001);
 await p.screenshot({path:'test-results/ripple-active.png'});
 // Cursor on the bulk free surface, for pressure bowl + reflected crest.
 await p.mouse.move(1110,635);await p.mouse.move(1140,650,{steps:4});await p.waitForTimeout(150);await p.screenshot({path:'test-results/ripple-waterline.png'});
 await p.mouse.move(700,40);await p.waitForFunction(()=>Number(document.querySelector('.tank-render').dataset.pointerPressure)<.08,{timeout:6000});
 const released=await read(p);await p.waitForTimeout(2800);const settled=await read(p);console.log('Released',released,'settled',settled);assert.ok(Number(settled.rippleEnergy)<Number(active.rippleEnergy));
 // Second screen remains interactive.
 const travel=await p.locator('#ocean-experience').evaluate(e=>e.offsetHeight-e.querySelector('.tank-viewport').offsetHeight);
 await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),travel*.78);await p.waitForFunction(()=>document.querySelector('#ocean-experience').dataset.chapter==='2'&&Number(document.querySelector('.tank-render').dataset.level)>.6);
 const r0=Number((await read(p)).repulsions);await p.mouse.move(1150,420);await p.mouse.move(1030,540,{steps:10});await p.waitForFunction(n=>Number(document.querySelector('.tank-render').dataset.repulsions)>n+2,r0);
 console.log('Second chapter interaction',await read(p));await p.screenshot({path:'test-results/ripple-second.png'});
 await p.locator('#collections').scrollIntoViewIfNeeded();await p.locator('#ocean-experience[data-engine=paused]').waitFor();assert.equal(await p.locator('.tank-render canvas').count(),0);
 await p.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Sea Shop',exact:true}).click();await p.locator('.product-card').first().waitFor();assert.equal(await p.locator('.product-card').count(),30);assert.equal(await p.locator('.tank-render').count(),0);
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});watch(mobile);await mobile.goto(base+'/');await ready(mobile);await mobile.touchscreen.tap(320,660);await mobile.waitForFunction(()=>Number(document.querySelector('.tank-render').dataset.repulsions)>0&&Number(document.querySelector('.tank-render').dataset.rippleEnergy)>.000005);console.log('Touch',await read(mobile));assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await mobile.screenshot({path:'test-results/ripple-mobile.png'});
 assert.deepEqual(errors,[]);console.log('Mouse wake, repulsion, release/decay, second scene, touch, GPU disposal and shop passed.');
}finally{await browser.close()}
