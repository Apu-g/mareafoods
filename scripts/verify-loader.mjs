import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const BASE=process.env.TEST_BASE_URL||'http://127.0.0.1:3010';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const errors=[];
const monitor=page=>page.on('pageerror',e=>errors.push(e.message));
const overlay='#marea-water-loader';

async function watchArrival(context){
 await context.addInitScript(()=>{
  window.__mareaArrivalEvidence=null;
  const observer=new MutationObserver(()=>{
   const el=document.querySelector('.bubble-transition--arrival');
   if(!el||window.__mareaArrivalEvidence)return;
   const css=getComputedStyle(el);
   window.__mareaArrivalEvidence={direction:el.dataset.direction,
    particles:el.querySelectorAll('.bubble-transition__bubble').length,
    transparent:css.backgroundColor==='rgba(0, 0, 0, 0)'&&css.backgroundImage==='none',
    pointerEvents:css.pointerEvents,children:el.children.length};
  });
  observer.observe(document,{childList:true,subtree:true});
 });
}

async function checkTransition(page,link,direction){
 const started=Date.now();
 const seen=await page.locator(link).first().evaluate(async el=>{
  el.click();
  const node=document.querySelector('#marea-water-loader');
  if(!node)return {departure:false};
  const css=getComputedStyle(node);
  const bubbles=[...node.querySelectorAll('.bubble-transition__bubble')];
  const evidence={departure:node.classList.contains('bubble-transition--departure'),
   bubbles:bubbles.length,direction:node.dataset.direction,children:node.children.length,
   target:el.getAttribute('href'),mainOpacity:getComputedStyle(document.querySelector('#main')).opacity,
   transparent:css.backgroundColor==='rgba(0, 0, 0, 0)'&&css.backgroundImage==='none',
   pointerEvents:css.pointerEvents,fullViewport:node.clientWidth===innerWidth&&node.clientHeight===innerHeight,
   sizes:new Set(bubbles.map(b=>b.style.getPropertyValue('--size'))).size,
   laneMin:Math.min(...bubbles.map(b=>parseFloat(b.style.getPropertyValue('--lane')))),
   laneMax:Math.max(...bubbles.map(b=>parseFloat(b.style.getPropertyValue('--lane')))),
   noPanel:!node.querySelector('canvas, .ocean-wipe__water, .ocean-wipe__foam')};
  // Read computed transforms at controlled points in the *real CSS
  // animation*. A busy WebGL landing page may drop the first rAF in headless
  // Chromium, so a fixed 72ms sleep cannot reliably measure its trajectory.
  // Scrubbing its browser-native Animation timeline proves direction and
  // viewport traversal independently of frame delivery; restore it afterward.
  const b=bubbles.find(el=>el.getAnimations().length>0);
  const animation=b?.getAnimations()[0];
  if(!animation)return {...evidence,animationPresent:false};
  const timing=animation.effect.getTiming();
  const original=animation.currentTime;
  evidence.animationPresent=true;
  evidence.animationName=animation.animationName;
  evidence.playState=animation.playState;
  animation.pause();
  const point=progress=>{
   animation.currentTime=Number(timing.delay)+Number(timing.duration)*progress;
   const m=new DOMMatrix(getComputedStyle(b).transform);
   return {x:m.m41,y:m.m42};
  };
  const first=point(0),middle=point(.43),last=point(1);
  animation.currentTime=original??0;
  animation.play();
  evidence.dx=last.x-first.x;
  evidence.dy=last.y-first.y;
  evidence.middleDx=middle.x-first.x;
  evidence.middleDy=middle.y-first.y;
  evidence.endDx=last.x-middle.x;
  evidence.endDy=last.y-middle.y;
  evidence.viewportWidth=innerWidth;
  evidence.viewportHeight=innerHeight;
  return evidence;
 });
 assert.equal(seen.departure,true);
 assert.equal(seen.direction,direction);
 assert.ok(seen.bubbles>=28&&seen.bubbles<=44);
 assert.equal(seen.children,seen.bubbles);
 assert.equal(seen.transparent,true);
 assert.equal(seen.pointerEvents,'none');
 assert.equal(seen.fullViewport,true);
 assert.equal(seen.noPanel,true);
 assert.equal(seen.mainOpacity,'1');
 assert.ok(seen.sizes>18&&seen.laneMin<8&&seen.laneMax>92);
 assert.equal(seen.animationPresent,true,'the actual browser CSS animation must exist');
 assert.equal(seen.playState,'running','particle animation must be running before timeline sampling');
 if(direction==='left-right'){
  assert.equal(seen.animationName,'bubble-stream-horizontal');
  assert.ok(seen.dx>seen.viewportWidth&&seen.middleDx>0&&seen.endDx>0&&Math.abs(seen.dy)<seen.viewportHeight*.25,'particles must cross the full viewport left to right; '+JSON.stringify(seen));
 }else{
  assert.equal(seen.animationName,'bubble-stream-vertical');
  assert.ok(seen.dy < -seen.viewportHeight&&seen.middleDy<0&&seen.endDy<0&&Math.abs(seen.dx)<seen.viewportWidth*.25,'particles must cross the full viewport bottom to top; '+JSON.stringify(seen));
 }
 await page.waitForURL('**/shop**',{waitUntil:'domcontentloaded',timeout:15000});
 await page.waitForFunction(()=>!!window.__mareaArrivalEvidence,null,{timeout:5000});
 const arrival=await page.evaluate(()=>window.__mareaArrivalEvidence);
 assert.equal(arrival.direction,direction);
 assert.equal(arrival.particles,seen.bubbles);
 assert.equal(arrival.children,arrival.particles);
 assert.equal(arrival.transparent,true);
 assert.equal(arrival.pointerEvents,'none');
 await page.waitForFunction(()=>!document.querySelector('#marea-water-loader'),null,{timeout:4000});
 assert.equal(await page.locator('#main').evaluate(el=>getComputedStyle(el).opacity),'1');
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('marea-ocean-arrival-v1')),null);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.equal(new URL(page.url()).pathname,'/shop');
 const requested=new URL(seen.target,BASE).searchParams;
 const actual=new URL(page.url()).searchParams;
 for(const [key,value] of requested)assert.equal(actual.get(key),value,'destination retains explicitly requested '+key);
 // The unified catalogue now canonicalizes its implicit default to frozen.
 // This is the sole permitted extra query parameter.
 for(const [key,value] of actual)if(!requested.has(key))assert.ok(key==='type'&&value==='frozen','unexpected destination parameter '+key+'='+value);
 console.log('Glass bubble transition',direction,seen.bubbles,'particles',Math.round(seen.dx),Math.round(seen.dy),'px',seen.target,Date.now()-started,'ms');
}

try{
 const desk=await browser.newContext({viewport:{width:1440,height:900}});
 await watchArrival(desk);
 const p=await desk.newPage();monitor(p);
 await p.goto(BASE+'/',{waitUntil:'domcontentloaded'});
 assert.equal(await p.locator('#main-nav').evaluate(el=>getComputedStyle(el).display),'flex');
 assert.equal(await p.locator('#seafood-types h3').allTextContents().then(t=>t.join('|')),'Frozen Seafood|Fresh Catch Seafood');
 assert.ok((await p.locator('#quality').innerText()).includes('at least one day in advance'));
 assert.equal(await p.locator('a[href*="wa.me"]').count(),0,'enquiries must use the contact form');
 // Normal shopping link, type-specific route, enquiry route, and repeated category navigation.
 await checkTransition(p,'#main-nav a[href="/shop"]','left-right');
 await p.goto(BASE+'/',{waitUntil:'domcontentloaded'});
 await checkTransition(p,'#seafood-types a[href="/shop?type=frozen"]','left-right');
 await p.goto(BASE+'/',{waitUntil:'domcontentloaded'});
 await checkTransition(p,'#collections a[href^="/shop?category="]','left-right');
 await p.goBack({waitUntil:'domcontentloaded'});
 assert.equal(await p.locator(overlay).count(),0);
 await p.goForward({waitUntil:'domcontentloaded'});
 assert.equal(await p.locator(overlay).count(),0,'forward history never replays an intro');
 await desk.close();

 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 await watchArrival(mobile);
 const m=await mobile.newPage();monitor(m);
 await m.goto(BASE+'/',{waitUntil:'domcontentloaded'});
 assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.equal(await m.locator('.seafood-type-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),1);
 await m.locator('#menu-toggle').click();
 assert.equal(await m.locator('#menu-toggle').getAttribute('aria-expanded'),'true');
 await m.keyboard.press('Escape');
 assert.equal(await m.locator('#menu-toggle').getAttribute('aria-expanded'),'false');
 await checkTransition(m,'#seafood-types a[href="/shop?type=fresh"]','bottom-top');
 await m.goto(BASE+'/',{waitUntil:'domcontentloaded'});
 await checkTransition(m,'#seafood-types a[href="/shop?type=fresh&inquiry=1"]','bottom-top');
 await m.goto(BASE+'/shop',{waitUntil:'domcontentloaded'});
 assert.equal(await m.locator(overlay).count(),0,'direct visits do not trigger an intro');
 await mobile.close();

 const reduced=await browser.newContext({reducedMotion:'reduce'});
 const rp=await reduced.newPage();monitor(rp);
 await rp.goto(BASE+'/',{waitUntil:'domcontentloaded'});
 const didMount=await rp.locator('#main-nav a[href="/shop"]').evaluate(el=>{el.click();return !!document.querySelector('#marea-water-loader')});
 assert.equal(didMount,false);
 await rp.waitForURL('**/shop',{waitUntil:'domcontentloaded'});
 assert.equal(await rp.locator(overlay).count(),0);
 assert.equal(await rp.locator('#main').evaluate(el=>getComputedStyle(el).opacity),'1');
 await reduced.close();

 assert.deepEqual(errors,[]);
 console.log('PASS: transparent glass bubbles, actual L→R and bottom→top motion, responsive menu and offers, fresh/frozen/category/enquiry query, repeat/direct/back/forward navigation, reduced motion, no page errors.');
}finally{await browser.close()}
