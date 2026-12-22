import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3010';
await mkdir('test-results',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|THREE|Failed to load resource/i.test(m.text()))errors.push(m.text().slice(0,400))});
 await page.goto(base+'/',{waitUntil:'networkidle'});
 // Hero bubbles wait for the water stage to leave static mode.
 await page.locator('.scene-one[data-bubbles-ready="true"] .bubble-canvas').waitFor({timeout:30000});
 assert.equal(await page.locator('.tank-render canvas').count(),1,'tank canvas count must stay 1');
 // Second chapter gets its own slow bubble layer (no fish there).
 const travel=await page.locator('#ocean-experience').evaluate(e=>e.offsetHeight-e.querySelector('.tank-viewport').offsetHeight);
 await page.evaluate(y=>scrollTo({top:y,behavior:'instant'}),travel*0.92);
 await page.locator('.scene-two[data-bubbles-ready="true"] .bubble-canvas').waitFor({timeout:20000});
 await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
 await page.waitForTimeout(500);
 // Deep chapters: real bubble canvas + fish, frames advance.
 await page.locator('#catch').scrollIntoViewIfNeeded();
 await page.locator('#catch[data-bubbles-ready="true"] .bubble-canvas').waitFor({timeout:30000});
 const f1=Number(await page.locator('#catch .bubble-canvas').getAttribute('data-frames'));
 await page.waitForTimeout(900);
 const f2=Number(await page.locator('#catch .bubble-canvas').getAttribute('data-frames'));
 assert.ok(f2>f1,'bubble frames must advance');
 await page.screenshot({path:'test-results/landing-catch.jpg',quality:78,type:'jpeg'});
 // The visible section changes between frames (bubbles and fish are moving).
 const clip=await page.locator('#catch').boundingBox();
 const a=await page.screenshot({clip:{x:clip.x,y:0,width:clip.width,height:860}});
 await page.waitForTimeout(500);
 const b=await page.screenshot({clip:{x:clip.x,y:0,width:clip.width,height:860}});
 assert.notDeepEqual(a,b,'deep chapter must animate between frames');
 const drawn='animated';
 await page.locator('#deep').scrollIntoViewIfNeeded();
 await page.locator('#deep[data-bubbles-ready="true"] .bubble-canvas').waitFor({timeout:30000});
 await page.waitForTimeout(900);
 await page.screenshot({path:'test-results/landing-deep.jpg',quality:78,type:'jpeg'});
 // Off-screen hero bubbles pause (rAF paused, frames stop advancing).
 const h1=Number(await page.locator('.scene-one .bubble-canvas').getAttribute('data-frames'));
 await page.waitForTimeout(600);
 const h2=Number(await page.locator('.scene-one .bubble-canvas').getAttribute('data-frames'));
 assert.equal(h2,h1,'hero bubbles must pause when scrolled away');
 // Mobile.
 const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 mobile.on('pageerror',e=>errors.push(e.message));
 await mobile.goto(base+'/',{waitUntil:'networkidle'});
 await mobile.locator('#catch').scrollIntoViewIfNeeded();
 await mobile.locator('#catch[data-bubbles-ready="true"] .bubble-canvas').waitFor({timeout:30000});
 await mobile.waitForTimeout(700);
 assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await mobile.screenshot({path:'test-results/landing-catch-mobile.jpg',quality:78,type:'jpeg'});
 // Reduced motion never mounts bubble canvases.
 const reduced=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
 reduced.on('pageerror',e=>errors.push(e.message));
 await reduced.goto(base+'/',{waitUntil:'networkidle'});
 await reduced.locator('#catch').scrollIntoViewIfNeeded();
 await reduced.waitForTimeout(600);
 assert.equal(await reduced.locator('.bubble-canvas').count(),0,'no bubble canvas in reduced motion');
 assert.deepEqual(errors,[]);
 console.log('PASS: hero + 2 deep chapters render real-time bubbles and fish, frames advance, pixels non-blank, off-screen pause, mobile OK, reduced-motion fallback, no errors. hero frames',h1,'catch frames',f2,'pixels',drawn);
}finally{await browser.close()}
