import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3000';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const errors=[];
const monitor=p=>p.on('pageerror',e=>errors.push(e.message));
const overlay='#marea-water-loader';
const rootURL=page=>assert.equal(new URL(page.url()).pathname+new URL(page.url()).search+new URL(page.url()).hash,'/');
const home=async p=>{await p.locator('#marea-home-view[data-ready=true]:not([hidden])').waitFor();rootURL(p)};
const shop=async p=>{await p.locator('#marea-market-view .market-page').waitFor();await p.locator('[role=tablist]').first().waitFor();rootURL(p)};
async function start(page,selector,direction,minimum){
 const result=await page.locator(selector).first().evaluate(el=>new Promise((resolve,reject)=>{
  window.__docMarker=window.__docMarker||Math.random();
  const marker=window.__docMarker;
  const timeout=setTimeout(()=>{watch.disconnect();reject(new Error('Curtain did not mount'))},15000);
  const watch=new MutationObserver(()=>{
   const node=document.querySelector('#marea-water-loader');
   const field=node?.querySelector('.bubble-curtain__field');
   if(!node||!field?.getAnimations().length)return;
   watch.disconnect();clearTimeout(timeout);
   try{
  window.__originalBubbleNode=node;
  const curtain=node.querySelector('.bubble-curtain__body'),field=node.querySelector('.bubble-curtain__field');
  const particles=[...field.querySelectorAll('.bubble-transition__bubble')];
  const animation=field.getAnimations()[0],t=animation.effect.getTiming();
  const axis=node.dataset.direction==='left-right'?0:1,sign=axis===0?1:-1;
  const w=node.clientWidth,h=node.clientHeight;
  const original=animation.currentTime;animation.pause();
  const point=p=>{animation.currentTime=Number(t.duration)*p;const m=new DOMMatrix(getComputedStyle(field).transform);return [m.m41,m.m42]};
  const samples=Array.from({length:11},(_,i)=>point(.025+i*.095));
  const steps=samples.slice(1).map((p,i)=>(p[axis]-samples[i][axis])*sign);
  point(.6);
  const visible=particles.filter(p=>{const r=p.getBoundingClientRect();return r.x+r.width/2>=0&&r.x+r.width/2<=w&&r.y+r.height/2>=0&&r.y+r.height/2<=h}).length;
  const steady=particles.filter(p=>!p.hasAttribute('data-float'));
  const first=steady[0].getBoundingClientRect(),last=steady[steady.length-1].getBoundingClientRect();
  const gap=axis===0?last.x-first.x:last.y-first.y;
  point(.8);
  const first2=steady[0].getBoundingClientRect(),last2=steady[steady.length-1].getBoundingClientRect();
  const gap2=axis===0?last2.x-first2.x:last2.y-first2.y;
  animation.currentTime=original??0;animation.play();
  window.__bubbleContinuity=null;
  const observer=new MutationObserver(()=>{
   if(document.querySelector('#marea-market-view')){
    const style=getComputedStyle(curtain);
    const full=node.dataset.coverMethod==='feathered-mask'?
      style.maskImage==='none':
      style.clipPath==='inset(0px)';
    window.__bubbleContinuity={same:window.__originalBubbleNode===document.querySelector('#marea-water-loader'),marker:window.__docMarker,
     sameAnimation:field.getAnimations()[0]===animation,covered:full,coverageFlag:node.dataset.covered==='true',time:animation.currentTime,
     phase:node.dataset.phase,mask:style.maskPosition,expected:node.dataset.fullMaskPosition};
    observer.disconnect();
   }
  });
  observer.observe(document.body,{childList:true,subtree:true});
  const originals=particles.filter(p=>p.dataset.base==='true');
  const floating=originals.filter(p=>p.dataset.float==='true');
  const bins=Array(12).fill(0);
  originals.forEach(p=>{const x=parseFloat(p.style.getPropertyValue('--x')),y=parseFloat(p.style.getPropertyValue('--y'));bins[Math.min(3,Math.floor(x/w*4))+4*Math.min(2,Math.floor(y/h*3))]++});
  resolve({marker,count:Number(node.dataset.visibleBubbleCount),floating:floating.length,distinctDrift:new Set(floating.map(p=>p.style.getPropertyValue('--wander-time'))).size,feather:Number(node.dataset.feather),phaseDuration:Number(node.dataset.phaseDuration),bins,direction:node.dataset.direction,steps,visible,gap,gap2,
   water:getComputedStyle(curtain).backgroundImage,easing:t.easing,iterations:t.iterations,texture:particles.every(p=>!p.style.getPropertyValue('--fill')&&!p.style.getPropertyValue('--layer')),
   sizes:particles.map(p=>parseFloat(p.style.getPropertyValue('--size')))});
   }catch(error){reject(error)}
  });
  watch.observe(document.body,{childList:true,subtree:true});
  el.click();
 }));
 assert.ok(result.count>=minimum,'full field of spaced-out glass bubbles');
 assert.ok(result.floating>result.count*.15&&result.floating<result.count*.42,'independent motion on a natural subset');
 assert.ok(result.distinctDrift>10,'independent random bubble phases and speeds');
 assert.ok(Math.min(...result.bins)>0&&Math.max(...result.bins)>Math.min(...result.bins)*1.12,'irregular density without empty quadrants');
 assert.ok(result.feather>=130&&result.phaseDuration>=1400,'slower movement and softer page blend');
 assert.equal(result.direction,direction);
 assert.equal(result.texture,true);
 assert.equal(result.easing,'linear');
 assert.equal(result.iterations,Infinity,'periodic field never stops at the full-cover gate');
 assert.ok(result.steps.every(x=>x>0),'every sampled motion step travels forward');
 assert.ok(Math.max(...result.steps)-Math.min(...result.steps)<1.5,'constant motion speed');
 assert.ok(Math.abs(result.gap-result.gap2)<1.5,'main current remains continuous and does not reorder steady bubbles');
 assert.ok(result.visible>=minimum*.8,'dense particles across both viewport axes');
 assert.ok(result.water.includes('linear-gradient'),'opaque ocean backing between clear bubbles');
 assert.ok(Math.max(...result.sizes)<=(direction==='left-right'?104:77.1));
 await shop(page);
 const evidence=await page.evaluate(()=>window.__bubbleContinuity);
 assert.equal(evidence?.same,true,'same curtain survives view commit '+JSON.stringify(evidence));
 assert.equal(evidence.marker,result.marker,'document never reloads');
 assert.equal(evidence.sameAnimation,true,'same continuously moving glass animation survives the view swap');
 assert.equal(evidence.coverageFlag,true,'page commit waits for full coverage '+JSON.stringify(evidence));
 assert.equal(evidence.covered,true,'entire visible viewport remains covered during the actual page swap '+JSON.stringify(evidence));
 await page.locator(overlay).waitFor({state:'detached',timeout:8000});
 rootURL(page);
 console.log('PASS full-view continuous glass curtain',direction,result.count,'bubbles,',result.visible,'visible at midpoint');
}

try{
 const desktop=await browser.newContext({viewport:{width:1440,height:900}});
 const p=await desktop.newPage();monitor(p);
 await p.goto(base+'/',{waitUntil:'domcontentloaded'});await home(p);
 await p.waitForFunction(()=>getComputedStyle(document.querySelector('#main-nav')).display==='flex');
 assert.equal(await p.locator('#seafood-types h3').allTextContents().then(t=>t.join('|')),'Frozen Seafood|Fresh Catch Seafood');
 await p.locator('#ocean-experience[data-mode="enhanced"]').waitFor({timeout:30000});
 await start(p,'#main-nav a[data-marea-route="/shop"]','left-right',500);
 assert.equal(await p.getByRole('tab',{name:'Frozen Seafood'}).getAttribute('aria-selected'),'true');
 await p.getByRole('tab',{name:'Fresh Catch Seafood'}).click();rootURL(p);
 assert.equal(await p.getByRole('tab',{name:'Fresh Catch Seafood'}).getAttribute('aria-selected'),'true');
 await p.goBack();await home(p);
 await p.goForward();await shop(p);
 assert.equal(await p.getByRole('tab',{name:'Fresh Catch Seafood'}).getAttribute('aria-selected'),'true');
 await p.getByRole('link',{name:'Home',exact:true}).first().click();await home(p);
 await p.locator(overlay).waitFor({state:'detached',timeout:8000});
 await start(p,'#seafood-types a[data-marea-route="/shop?type=frozen"]','left-right',500);
 assert.equal(await p.getByRole('tab',{name:'Frozen Seafood'}).getAttribute('aria-selected'),'true');
 await p.getByRole('link',{name:'Home',exact:true}).first().click();await home(p);await p.locator(overlay).waitFor({state:'detached',timeout:8000});
 await start(p,'#collections a[data-marea-route^="/shop?category="]','left-right',500);
 await desktop.close();

 const mobile=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 const m=await mobile.newPage();monitor(m);await m.goto(base+'/',{waitUntil:'domcontentloaded'});await home(m);
 await m.locator('#marea-landing-module[data-ready=true]').waitFor({state:'attached'});
 await m.locator('#menu-toggle').click();await m.waitForFunction(()=>document.querySelector('#menu-toggle')?.getAttribute('aria-expanded')==='true');
 await m.keyboard.press('Escape');assert.equal(await m.locator('#menu-toggle').getAttribute('aria-expanded'),'false');
 await start(m,'#seafood-types a[data-marea-route="/shop?type=fresh"]','bottom-top',230);
 assert.equal(await m.getByRole('tab',{name:'Fresh Catch Seafood'}).getAttribute('aria-selected'),'true');
 await m.goBack();await home(m);
 await start(m,'#seafood-types a[data-marea-route="/shop?type=fresh&inquiry=1"]','bottom-top',230);
 await m.getByRole('dialog',{name:'Custom seafood inquiry'}).waitFor();rootURL(m);
 await mobile.close();

 const reduced=await browser.newContext({reducedMotion:'reduce'});
 const rp=await reduced.newPage();monitor(rp);await rp.goto(base+'/',{waitUntil:'domcontentloaded'});await home(rp);
 await rp.locator('#main-nav a[data-marea-route="/shop"]').click();await shop(rp);
 assert.equal(await rp.locator(overlay).count(),0);
 await rp.goto(base+'/shop?type=fresh',{waitUntil:'domcontentloaded'});await shop(rp);
 assert.equal(await rp.getByRole('tab',{name:'Fresh Catch Seafood'}).getAttribute('aria-selected'),'true');
 const admin=await rp.request.get(base+'/admin');assert.ok(admin.status()<500);
 await reduced.close();
 assert.deepEqual(errors,[]);
 console.log('PASS clean root URL, original landing, one persistent animation, filters, inquiry, legacy links, history, reduced motion, admin and no page errors');
}finally{await browser.close()}
