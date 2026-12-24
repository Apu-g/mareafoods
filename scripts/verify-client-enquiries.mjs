import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3099';
const browser=await chromium.launch({headless:true});
const publicBase='https://marea-qa.test';
const records=[],attempts=[],waUrls=[],errors=[];
let rejectNext=true;
function respond(route,status,body){return route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)})}
async function installRoutes(context){
 await context.route('**/api/inquiries',async route=>{
  const request=route.request();
  assert.equal(request.method(),'POST');
  const data=request.postDataJSON();
  attempts.push(data);
  if(rejectNext){rejectNext=false;return respond(route,503,{error:'Temporary test outage'})}
  const existing=records.find(r=>r.requestId===data.requestId);
  if(!existing)records.push({...data,items:(data.items||[]).map(item=>({...item,name:item.id==='shrimp-2'?'Black Tiger Prawn':item.id})),status:'new',createdAt:new Date().toISOString()});
  return respond(route,201,{ok:true,reference:data.requestId.slice(0,8).toUpperCase()});
 });
 // These routes never reach WhatsApp or real admin APIs.
 await context.route('https://wa.me/**',async route=>{waUrls.push(route.request().url());return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>QA WhatsApp intercept</title><p>Navigation intercepted; no message sent.</p>'})});
 await context.route('https://api.whatsapp.com/**',async route=>{waUrls.push(route.request().url());return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>QA WhatsApp intercept</title>'})});
 await context.route('**/api/admin/**',async route=>{
  const path=new URL(route.request().url()).pathname,method=route.request().method();
  if(path.endsWith('/login')&&method==='POST')return respond(route,200,{ok:true});
  if(path.endsWith('/products')&&method==='GET')return respond(route,200,{products:[]});
  if(path.endsWith('/inquiries')&&method==='GET')return respond(route,200,{inquiries:[...records].reverse(),pagination:{limit:25,offset:0,hasMore:false,nextOffset:null}});
  return respond(route,400,{error:'Unexpected QA request; no real backend access'});
 });
}
function track(page){page.on('pageerror',error=>errors.push(error.message))}
async function waitForHandoff(page,count){
 await page.waitForFunction(()=>document.title==='QA WhatsApp intercept',null,{timeout:10000});
 assert.equal(waUrls.length,count,'The confirmed save opens WhatsApp exactly once.');
 const text=new URL(waUrls.at(-1)).searchParams.get('text')||'';
 assert(text.length>0,'WhatsApp URL includes a drafted message');
 return text;
}
try{
 const phone=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await installRoutes(phone);
 const mobile=await phone.newPage();track(mobile);
 await mobile.goto(base+'/shop?type=fresh&inquiry=1',{waitUntil:'domcontentloaded'});
 const dialog=mobile.getByRole('dialog',{name:/Custom seafood inquiry|Quote basket/i});
 await dialog.waitFor();
 const proceed=dialog.getByRole('button',{name:'Continue with WhatsApp',exact:true});
 assert.equal(await proceed.isEnabled(),false,'Invalid details cannot open WhatsApp');
 await dialog.getByLabel('Full name').fill('QA Fresh Customer');
 await dialog.getByLabel('Mobile number').fill('1234');
 await dialog.getByLabel('What seafood are you looking for?').fill('Fresh snapper for tomorrow');
 assert.equal(await proceed.isEnabled(),false,'Invalid phone cannot submit');
 assert.equal(attempts.length,0);
 await dialog.getByLabel('Mobile number').fill('9876500000');
 await dialog.getByLabel('Full name').fill('12345');
 assert.equal(await proceed.isEnabled(),false,'Numeric-only name is invalid');
 await dialog.getByLabel('Full name').fill('QA Fresh Customer');
 await proceed.click();
 await dialog.getByText('Temporary test outage',{exact:false}).waitFor();
 assert.equal(waUrls.length,0,'No WhatsApp redirect if persistence fails');
 assert.equal(records.length,0);
 await proceed.click();
 const freshDraft=await waitForHandoff(mobile,1);
 assert.equal(attempts.length,2);
 assert.equal(attempts[0].requestId,attempts[1].requestId,'Retry reuses idempotency identity');
 assert.equal(records.length,1);
 assert.equal(records[0].channel,'whatsapp');
 assert.equal(records[0].requestType,'fresh');
 assert.match(freshDraft,/QA Fresh Customer/i);
 assert.match(freshDraft,/Fresh snapper for tomorrow/i);
 // Frozen quote basket and image link in the message.
 const desktop=await browser.newContext({viewport:{width:1440,height:900}});
 // Simulate a publicly reachable HTTPS origin; all network stays on the local test preview.
 await desktop.route(publicBase+'/**',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(request.method()!=='GET'&&request.method()!=='HEAD')return respond(route,400,{error:'Unexpected write'});
  const response=await route.fetch({url:new URL(url.pathname+url.search,base).href,maxRedirects:0});
  return route.fulfill({response});
 });
 await installRoutes(desktop);
 const store=await desktop.newPage();track(store);
 await store.goto(new URL('/shop?type=frozen',publicBase).href,{waitUntil:'domcontentloaded'});
 const add=store.getByRole('button',{name:/Add Black Tiger Prawn to basket/i}).first();
 await add.click();
 const basket=store.getByRole('dialog',{name:/Quote basket/i});
 await basket.waitFor();
 await basket.getByLabel('Full name').fill('QA Frozen Customer');
 await basket.getByLabel('Mobile number').fill('9876500001');
 await basket.getByRole('button',{name:'Continue with WhatsApp',exact:true}).click();
 const basketDraft=await waitForHandoff(store,2);
 assert.equal(records.length,2);
 assert.ok(records[1].items.some(item=>item.id==='shrimp-2'),'Canonical product ID included');
 assert.match(basketDraft,/Black Tiger Prawn/i);
 assert.match(basketDraft,/https?:\/\/[^\s]+\/images\/products\/shrimp-2\.webp/i);
 // New records are visible through the integrated admin panel.
 await mobile.goto(base+'/admin',{waitUntil:'domcontentloaded'});
 await mobile.locator('input[type=password]').fill('synthetic-never-sent');
 await mobile.getByRole('button',{name:'Sign in',exact:true}).click();
 await mobile.getByRole('button',{name:'Customer enquiries',exact:true}).click();
 await mobile.getByRole('heading',{name:'QA Fresh Customer',exact:true}).waitFor();
 await mobile.getByRole('heading',{name:'QA Frozen Customer',exact:true}).waitFor();
 assert.ok(await mobile.getByText('Fresh snapper for tomorrow',{exact:true}).count());
 assert.ok(await mobile.getByText('Black Tiger Prawn',{exact:true}).count());
 assert.ok(await mobile.getByText('WhatsApp enquiry',{exact:true}).count()===2);
 assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Mobile enquiry panel must not overflow');
 assert.deepEqual(errors,[]);
 console.log('PASS: invalid contact gating, failed save never navigates, retry identity, fresh availability and frozen basket persistence, WhatsApp text + image link, mobile admin enquiry records. All external requests and writes were mocked.');
}finally{await browser.close()}

