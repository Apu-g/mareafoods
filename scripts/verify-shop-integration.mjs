import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';

const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3000';
const item=(id,name,price,format,category='shrimp',active=true)=>({id,name,price,format,category,categoryName:category==='shrimp'?'Shrimp & Prawns':'Marine Fish',description:'Premium frozen seafood',imageIndex:0,active,imageUrl:null});
const catalog=[
 item('fixture-a','Black Tiger Prawn',200,'IQF · Block frozen'),
 item('fixture-b','Vannamei Prawn',80,'Individually quick-frozen'),
 item('fixture-c','Quote Prawn',0,'IQF'),
 item('fixture-d','Inactive Prawn',1,'IQF','shrimp',false),
 ...Array.from({length:20},(_,i)=>item('fixture-f'+i,'Ocean Fish '+i,100+i,'Block frozen','marine'))
];
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
async function fixture(page){
 let data=catalog;
 let outage=false;
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/products',route=>route.fulfill({status:outage?503:200,contentType:'application/json',body:JSON.stringify(outage?{error:'Mock unavailable'}:{products:data})}));
 await page.goto(base+'/shop',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!document.querySelector('#marea-water-loader'),null,{timeout:12000});
 await page.getByRole('search',{name:'Filter seafood'}).waitFor();
 const publish=()=>page.evaluate(()=>{if('BroadcastChannel' in window){const c=new BroadcastChannel('marea-catalog-updated');c.postMessage({type:'catalog-updated'});c.close()}else dispatchEvent(new StorageEvent('storage',{key:'marea-catalog-updated',newValue:String(Date.now())}))});
 await page.waitForTimeout(400);
 await publish();
 await page.getByRole('button',{name:'Ocean Fish 19',exact:true}).waitFor();
 return {errors,update:async(next)=>{data=next;await publish()},outage:async(value)=>{outage=value;await publish()}};
}
try{
 const desktop=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 const d=await fixture(desktop);
 assert.equal(await desktop.locator('.market-card').count(),23);
 await desktop.getByLabel('Filter by collection').selectOption('shrimp');
 await desktop.getByLabel('Filter by format').selectOption('iqf');
 await desktop.getByLabel('Search seafood').fill('prawn');
 await desktop.getByLabel('Sort products').selectOption('price-asc');
 await desktop.waitForFunction(()=>document.querySelectorAll('.market-grid .market-card').length===3);
 const names=()=>desktop.locator('.market-grid .market-card-title').allTextContents();
 assert.deepEqual(await names(),['Vannamei Prawn','Black Tiger Prawn','Quote Prawn']);
 await desktop.getByLabel('Sort products').selectOption('price-desc');
 assert.deepEqual(await names(),['Black Tiger Prawn','Vannamei Prawn','Quote Prawn']);
 await desktop.getByLabel('Search seafood').fill('tiger black');
 await desktop.waitForFunction(()=>document.querySelectorAll('.market-grid .market-card').length===1);
 assert.deepEqual(await names(),['Black Tiger Prawn']);
 assert.ok(await desktop.locator('.market-grid').evaluate(e=>Number(getComputedStyle(e).opacity)>0.95),'Filtered grid must not remain hidden');
 await d.update(catalog.map(p=>p.id==='fixture-a'?{...p,name:'Updated Tiger Prawn'}:p));
 await desktop.getByRole('heading',{name:'No matching seafood'}).waitFor();
 await desktop.getByLabel('Search seafood').fill('updated tiger');
 await desktop.getByRole('button',{name:'Updated Tiger Prawn',exact:true}).waitFor();
 await d.outage(true);await desktop.getByText('Could not refresh the catalogue',{exact:true}).waitFor();
 await d.outage(false);await desktop.getByRole('status').filter({hasText:'Could not refresh the catalogue'}).waitFor({state:'detached'});
 assert.deepEqual(d.errors,[]);
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const m=await fixture(mobile);
 await mobile.locator('.market-results').scrollIntoViewIfNeeded();
 await mobile.evaluate(()=>scrollBy(0,500));
 await mobile.waitForTimeout(250);
 const sticky=await mobile.locator('.market-filterbar').evaluate(e=>({position:getComputedStyle(e).position,top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom}));
 assert.equal(sticky.position,'sticky');
 assert.ok(sticky.top>=0&&sticky.top<160&&sticky.bottom<300,'Mobile filter controls stay reachable without consuming the viewport');
 await mobile.getByRole('button',{name:'Filters',exact:true}).click();
 await mobile.getByLabel('Filter by collection').selectOption('shrimp');
 await mobile.getByLabel('Filter by format').selectOption('iqf');
 await mobile.getByRole('button',{name:'Filters',exact:true}).click();
 assert.ok(await mobile.getByRole('button',{name:/Open seafood quote basket/}).isVisible());
 assert.ok(await mobile.getByRole('button',{name:/Show saved seafood/}).isVisible());
 assert.equal(await mobile.locator('.market-card').count(),3);
 assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Mobile no horizontal overflow');
 assert.deepEqual(m.errors,[]);
 console.log('PASS: mock catalogue cross-tab refresh/error recovery, combined filters, sorting, modal-free mobile sticky controls and no runtime errors. No production data changed.');
}finally{await browser.close()}
