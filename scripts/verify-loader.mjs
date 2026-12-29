import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3010';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const errors=[];
const monitor=p=>p.on('pageerror',e=>errors.push(e.message));

async function instrument(page){
 await page.addInitScript(()=>{
  window.__vt=[];
  const orig=document.startViewTransition?.bind(document);
  document.startViewTransition=function(...args){
   window.__vt.push({types:args[0]?.types||[],t:performance.now()});
   return orig?orig(...args):{ready:Promise.resolve(),finished:Promise.resolve(),updateCallbackDone:Promise.resolve()};
  };
 });
}
const home=async p=>{await p.locator('#marea-home-view[data-ready=true]:not([hidden])').waitFor();assert.equal(new URL(p.url()).pathname,'/')};
const shop=async p=>{await p.locator('#marea-market-view:not([hidden]) .market-page').waitFor();await p.locator('[role=tablist]').first().waitFor();assert.equal(new URL(p.url()).pathname,'/shop')};

async function bounds(p,label){
 const report=await p.evaluate(()=>{
  const vw=document.documentElement.clientWidth;
  const bad=[];
  const sel='.marea-sw,.marea-sw-group,.category-grid,.category-card,.hero-copy,.deep-caption,.scene-inner,.story-grid,.contact-inner,.footer-grid,.nav-frame';
  document.querySelectorAll(sel).forEach(el=>{
   if(el.closest('[hidden]')||el.closest('[inert]'))return;
   const r=el.getBoundingClientRect();
   if(r.width===0||r.height===0)return;
   if(r.right>vw+2||r.left<-2)bad.push({cls:String(el.className).slice(0,70),left:Math.round(r.left),right:Math.round(r.right),vw});
  });
  return {vw,scrollWidth:document.documentElement.scrollWidth,bad};
 });
 assert.equal(report.bad.length,0,'no horizontal overflow at '+label+': '+JSON.stringify(report.bad));
 assert.ok(report.scrollWidth<=report.vw+2,'no document overflow at '+label+': '+JSON.stringify(report));
 return report;
}

try{
 const desktop=await browser.newContext({viewport:{width:1440,height:900}});
 const p=await desktop.newPage();monitor(p);await instrument(p);
 await p.goto(base+'/',{waitUntil:'domcontentloaded'});await home(p);
 assert.equal(await p.evaluate(()=>typeof document.startViewTransition),'function','native View Transitions available');
 assert.equal(await p.locator('#marea-liquid-transition').count(),0,'no legacy curtain');
 const html=await (await fetch(base+'/')).text();
 assert.equal((html.match(/<link[^>]*rel="modulepreload"[^>]*\/landing\/_astro/g)||[]).length,1,'single landing modulepreload');
 await bounds(p,'1440');

 await p.locator('#main-nav a[href="/shop"]').click();await shop(p);
 const vt1=await p.evaluate(()=>window.__vt);
 assert.ok(vt1.length>=1,'View Transition started on home → shop');
 assert.deepEqual(vt1.at(-1).types,['marea-to-shop']);
 assert.equal(await p.getByRole('tab',{name:'Frozen Seafood'}).getAttribute('aria-selected'),'true');

 const countCards=()=>p.locator('.product-card').count();
 const initial=await countCards();assert.ok(initial>0,'catalogue renders');
 await p.getByRole('tab',{name:'Fresh Catch Seafood'}).click();
 await p.waitForFunction(()=>document.querySelector('#market-type-fresh')?.getAttribute('aria-selected')==='true');
 assert.ok(await countCards()<=initial,'supply tab switches catalogue');
 await p.getByRole('tab',{name:'Frozen Seafood'}).click();
 await p.waitForFunction(()=>document.querySelector('#market-type-frozen')?.getAttribute('aria-selected')==='true');
 await p.goto(base+'/shop?category=shrimp',{waitUntil:'domcontentloaded'});await shop(p);
 assert.ok(await countCards()>0&&await countCards()<initial,'category query filters catalogue');
 // Interactive shop filters: collection, format, sort, search, saved, reset.
 await p.goto(base+'/shop',{waitUntil:'domcontentloaded'});await shop(p);
 const all=await countCards();assert.ok(all>0,'catalogue renders');
 await p.getByLabel('Filter by collection').selectOption('shrimp');
 const shrimp=await countCards();assert.ok(shrimp>0&&shrimp<all,'collection selector narrows results');
 assert.equal(await p.getByRole('button',{name:'Shrimp & Prawns'}).getAttribute('aria-pressed'),'true','category tile reflects selector');
 await p.getByRole('button',{name:'Reset all'}).click();
 assert.equal(await countCards(),all,'reset restores full catalogue');
 await p.getByLabel('Filter by format').selectOption('block');
 const blocked=await countCards();assert.ok(blocked>0&&blocked<all,'format selector narrows results');
 await p.getByRole('button',{name:'Reset all'}).click();
 await p.getByLabel('Sort products').selectOption('az');
 const titles=await p.locator('.market-card-title').allTextContents();
 assert.deepEqual(titles,[...titles].sort((a,b)=>a.localeCompare(b)),'A–Z sort orders cards');
 await p.getByLabel('Search seafood').fill('Black Tiger');
 assert.equal(await countCards(),1,'search narrows to matching product');
 await p.getByRole('button',{name:'Clear search'}).click();
 await p.getByRole('button',{name:'Save Black Tiger Prawn'}).first().click();
 await p.getByRole('button',{name:/Show saved seafood/}).click();
 assert.equal(await countCards(),1,'saved filter shows saved items only');
 await p.getByRole('button',{name:'Reset all'}).click();
 assert.equal(await countCards(),all,'reset clears saved filter');
 await p.getByRole('button',{name:'Black Tiger Prawn',exact:true}).first().click();
 const modal=p.getByRole('dialog',{name:'Black Tiger Prawn details'});await modal.waitFor();
 assert.equal(await modal.locator('h2').innerText(),'Black Tiger Prawn');
 await p.getByRole('button',{name:'Close product details'}).click();await modal.waitFor({state:'detached'});
 await p.goto(base+'/shop?type=fresh&inquiry=1',{waitUntil:'domcontentloaded'});await shop(p);
 await p.getByRole('dialog',{name:'Custom seafood inquiry'}).waitFor();
 await p.keyboard.press('Escape');

 await p.goto(base+'/',{waitUntil:'domcontentloaded'});await home(p);
 await p.locator('.hero-actions a[href="/shop"]').click();await shop(p);
 await p.goBack();await home(p);
 await p.goForward();await shop(p);
 await p.getByRole('link',{name:'Home',exact:true}).first().click();await home(p);
 const vt2=await p.evaluate(()=>window.__vt);
 assert.ok(vt2.some(v=>v.types.includes('marea-to-home')),'View Transition started on shop → home');

 const deep=await p.request.get(base+'/shop/shrimp-2',{maxRedirects:0});
 assert.ok([307,308].includes(deep.status()),'legacy product link redirects');
 await desktop.close();

 const mobile=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 const m=await mobile.newPage();monitor(m);await instrument(m);
 await m.goto(base+'/',{waitUntil:'domcontentloaded'});await home(m);
 await bounds(m,'390 mobile');
 await m.locator('#marea-landing-module[data-ready=true]').waitFor({state:'attached'});
 await m.locator('#seafood-types a[href="/shop?type=fresh"]').click();await shop(m);
 assert.equal(await m.getByRole('tab',{name:'Fresh Catch Seafood'}).getAttribute('aria-selected'),'true');
 assert.ok((await m.evaluate(()=>window.__vt)).some(v=>v.types.includes('marea-to-shop')));
 await mobile.close();

 for(const w of [360,390,820,1024,1920]){
  const c=await browser.newContext({viewport:{width:w,height:900}});
  const q=await c.newPage();monitor(q);
  await q.goto(base+'/',{waitUntil:'domcontentloaded'});await home(q);
  await bounds(q,String(w));
  await c.close();
 }

 const reduced=await browser.newContext({reducedMotion:'reduce'});
 const rp=await reduced.newPage();monitor(rp);
 await rp.goto(base+'/',{waitUntil:'domcontentloaded'});await home(rp);
 await rp.locator('#main-nav a[href="/shop"]').click();await shop(rp);
 await reduced.close();

 assert.deepEqual(errors,[]);
 console.log('PASS native View Transitions both directions, filters, history, deep links, responsive bounds, reduced motion, no page errors');
}finally{await browser.close()}
