import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3000';
await mkdir('test-results',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});const errors=[];
try{
 const desktop=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});desktop.on('pageerror',e=>errors.push(e.message));desktop.on('console',m=>{if(m.type()==='error'&&/hydration|Failed to load resource/i.test(m.text()))errors.push(m.text())});
 await desktop.goto(base+'/shop',{waitUntil:'networkidle'});
 // First visit plays the water splash loader before the shop is interactive.
 await desktop.waitForFunction(()=>!document.querySelector('#marea-water-loader'),null,{timeout:9000});
 await desktop.getByRole('heading',{name:'Premium seafood. More possibilities.'}).waitFor();
 assert.equal(await desktop.locator('.product-card').count(),30);
 assert.equal(await desktop.locator('.market-collection').count(),6);
 assert.equal(await desktop.locator('.market-row').count(),3);
 assert.ok(await desktop.locator('.market-row-grid').first().evaluate(e=>e.scrollWidth<=e.clientWidth+1),'Rows wrap in a grid; no sideways scrolling');
 assert.equal(await desktop.locator('.market-row-nav').count(),0);
 assert.equal(await desktop.locator('.market-row-grid').first().evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),4);
 await desktop.locator('.market-hero-photo[data-water-art="ready"] .water-art-canvas').waitFor({timeout:20000});
 assert.equal(await desktop.locator('canvas').count(),1,'Shop hero has one living water canvas');
 assert.equal(await desktop.locator('.sea-item').first().evaluate(e=>getComputedStyle(e).animationName),'sea-drift');
 assert.ok(await desktop.locator('.market-bubble').count()>10);
 // Wishlist: save a product, view saved only, reset.
 await desktop.getByRole('button',{name:'Save Black Tiger Prawn'}).first().click();
 assert.equal(await desktop.getByRole('button',{name:'Remove Black Tiger Prawn from saved'}).first().getAttribute('aria-pressed'),'true');
 await desktop.getByRole('button',{name:/Show saved seafood/}).click();
 assert.equal(await desktop.locator('.product-card').count(),1);
 await desktop.getByRole('button',{name:'Reset all'}).click();
 assert.equal(await desktop.locator('.product-card').count(),30);
 // Format filter shows a narrower grid.
 await desktop.getByLabel('Filter by format').selectOption('block');
 assert.ok(await desktop.locator('.product-card').count()>0&&await desktop.locator('.product-card').count()<30);
 await desktop.getByRole('button',{name:'Reset all'}).click();
 await desktop.waitForTimeout(900);await desktop.screenshot({path:'test-results/market-desktop.jpg',quality:80,type:'jpeg'});
 await desktop.locator('.market-row-deals').scrollIntoViewIfNeeded();await desktop.waitForTimeout(500);await desktop.screenshot({path:'test-results/market-rows.jpg',quality:80,type:'jpeg'});
 let visible=await desktop.locator('.market-card img').evaluateAll(imgs=>imgs.slice(0,3).every(i=>i.complete&&i.naturalWidth>0));assert.ok(visible);
 // Product opens in place — no route change.
 const before=desktop.url();
 await desktop.getByRole('button',{name:'Black Tiger Prawn',exact:true}).first().click();
 const modal=desktop.getByRole('dialog',{name:'Black Tiger Prawn details'});
 await modal.waitFor();
 assert.equal(desktop.url(),before,'Product dialog must not change the route');
 assert.equal(await modal.locator('h2').innerText(),'Black Tiger Prawn');
 assert.equal(await modal.locator('.market-product-art img').getAttribute('src'),'/images/products/shrimp-2.webp');
 await desktop.waitForTimeout(400);await desktop.screenshot({path:'test-results/market-modal.jpg',quality:80,type:'jpeg'});
 await desktop.getByRole('button',{name:'Close product details'}).click();
 await modal.waitFor({state:'detached'});
 assert.equal(desktop.url(),before);
 // Add to basket from a card.
 await desktop.getByRole('button',{name:'Add Black Tiger Prawn to basket'}).first().click();
 await desktop.getByRole('dialog',{name:'Quote basket'}).waitFor();
 await desktop.getByRole('button',{name:'Increase Black Tiger Prawn'}).click();assert.equal(await desktop.locator('.quantity span').innerText(),'2');
 await desktop.getByRole('button',{name:'Close basket'}).click();
 // Filter, sort, search show the results grid.
 await desktop.getByRole('button',{name:'Shrimp & Prawns',exact:true}).click();
 assert.equal(await desktop.locator('.product-card').count(),4);
 assert.equal(await desktop.locator('.market-grid').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),3);
 await desktop.getByLabel('Sort products').selectOption('az');assert.equal(await desktop.locator('.market-card-title').first().innerText(),'Black Tiger Prawn');
 await desktop.getByLabel('Search seafood').fill('Black Tiger');assert.equal(await desktop.locator('.product-card').count(),1);
 await desktop.locator('.market-grid').first().scrollIntoViewIfNeeded();await desktop.waitForTimeout(300);await desktop.screenshot({path:'test-results/market-grid.jpg',quality:80,type:'jpeg'});
 // List view then back to browse rows.
 await desktop.getByRole('button',{name:'Clear search'}).click();
 await desktop.getByRole('button',{name:'All seafood'}).click();
 await desktop.getByLabel('Sort products').selectOption('catalog');
 await desktop.getByRole('button',{name:'List view'}).click();
 assert.equal(await desktop.locator('.market-grid').getAttribute('data-view'),'list');
 assert.equal(await desktop.locator('.market-grid').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),1);
 await desktop.getByRole('button',{name:'Grid view'}).click();
 await desktop.locator('.market-row').first().waitFor();
 assert.equal(await desktop.locator('.market-row').count(),3);
 assert.equal(await desktop.locator('.product-card').count(),30);
 assert.ok(await desktop.locator('.market-row-grid').first().evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});mobile.on('pageerror',e=>errors.push(e.message));await mobile.goto(base+'/shop',{waitUntil:'networkidle'});
 assert.equal(await mobile.locator('.product-card').count(),30);
 assert.equal(await mobile.locator('.sea-item').first().evaluate(e=>getComputedStyle(e).animationName),'none');
 assert.equal(await mobile.locator('.market-hero-copy').evaluate(e=>getComputedStyle(e).animationName),'none');
 assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await mobile.screenshot({path:'test-results/market-mobile.jpg',quality:80,type:'jpeg'});
 await mobile.locator('.market-row-deals').scrollIntoViewIfNeeded();await mobile.waitForTimeout(300);await mobile.screenshot({path:'test-results/market-mobile-rows.jpg',quality:80,type:'jpeg'});
 await mobile.getByRole('button',{name:'Black Tiger Prawn',exact:true}).first().click();
 await mobile.getByRole('dialog',{name:'Black Tiger Prawn details'}).waitFor();
 await mobile.waitForTimeout(300);await mobile.screenshot({path:'test-results/market-mobile-modal.jpg',quality:80,type:'jpeg'});
 assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.deepEqual(errors,[]);console.log('PASS: 30 product cards in 3 rows, 6 collections, moving sea layer, in-place product dialog (no route change), basket, filter, sort, search, grid/list, reduced motion, no overflow, no page errors.');
}finally{await browser.close()}
