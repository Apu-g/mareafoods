import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3099';
const browser=await chromium.launch({headless:true});
let products=[
 {id:'qa-salmon-a1b2',name:'QA Salmon',category:'marine',categoryName:'Marine Fish',imageIndex:1,description:'Test item',format:'IQF',active:true,price:1200},
 {id:'qa-prawn-b2c3',name:'QA Prawn',category:'shrimp',categoryName:'Prawns & Shrimp',imageIndex:0,description:'Test item',format:'Peeled',active:false,price:0}
];
let patches=0, writes=0, deletes=0, rejectLogout=true;
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 page.on('pageerror',error=>errors.push(error.message));
 let catalogUpdated=false;
 await page.exposeFunction('catalogEventSeen',()=>{catalogUpdated=true});
 await page.addInitScript(()=>{try{const ch=new BroadcastChannel('marea-catalog-updated');ch.addEventListener('message',()=>window.catalogEventSeen());}catch{}});
 await page.route('**/api/admin/**',async route=>{
  const req=route.request(), path=new URL(req.url()).pathname, method=req.method();
  const send=(status,data)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
  if(path.endsWith('/login')&&method==='POST')return send(200,{ok:true});
  if(path.endsWith('/logout')&&method==='POST')return send(rejectLogout?503:200,rejectLogout?{error:'Unavailable'}:{ok:true});
  if(path.endsWith('/products')&&method==='GET')return send(200,{products});
  if(path.endsWith('/products')&&method==='POST'){
   writes++;
   assert.match(req.postData()||'',/QA Tuna/);
   assert.match(req.postData()||'',/name="supplyType"[\s\S]*?fresh/);
   const saved={id:'qa-tuna-d4e5',name:'QA Tuna',category:'marine',categoryName:'Marine Fish',imageIndex:1,supplyType:'fresh',description:'Browser-only mocked data',format:'IQF',price:800,active:true};
   products=[...products,saved];return send(200,{ok:true,product:saved});
  }
  const id=decodeURIComponent(path.split('/').pop()||'');
  if(method==='PATCH'){
   patches++;
   const body=req.postDataJSON();
   assert.deepEqual(Object.keys(body),['active']);
   const item=products.find(p=>p.id===id);
   assert(item);
   const saved={...item,active:body.active};
   products=products.map(p=>p.id===id?saved:p);
   return send(200,{ok:true,product:saved});
  }
  if(method==='DELETE'){
   deletes++;products=products.filter(p=>p.id!==id);
   return send(200,{ok:true});
  }
  // Never forward a write to a real backend.
  return send(400,{error:'Unmocked QA request'});
 });
 await page.goto(base+'/admin',{waitUntil:'domcontentloaded'});
 await page.locator('input[type=password]').fill('mock-only-never-sent-to-server');
 const signIn=page.getByRole('button',{name:'Sign in',exact:true});
 assert.equal(await signIn.isEnabled(),true,'Test server must have synthetic admin configuration.');
 await signIn.click();
 await page.getByRole('heading',{name:'2 products',exact:true}).waitFor();
 await page.getByRole('heading',{name:'QA Salmon',exact:true}).waitFor();
 assert.equal(await page.getByRole('heading',{name:'QA Prawn',exact:true}).count(),1);
 await page.getByRole('combobox',{name:'Visibility'}).selectOption('hidden');
 assert.equal(await page.getByRole('heading',{name:'QA Salmon',exact:true}).count(),0);
 await page.getByRole('combobox',{name:'Visibility'}).selectOption('all');
 const prawn=page.locator('.admin-item').filter({has:page.getByRole('heading',{name:'QA Prawn',exact:true})});
 await prawn.getByRole('button',{name:'Edit QA Prawn'}).click();
 assert.equal(await page.getByRole('spinbutton',{name:'Starting price (₹)'}).inputValue(),'0');
 await prawn.getByRole('button',{name:'Hidden',exact:true}).click();
 await prawn.getByRole('button',{name:'Live',exact:true}).waitFor();
 assert.equal(patches,1);
 assert.equal(await page.getByRole('checkbox',{name:'Show this product on the shop'}).isChecked(),true);
 await page.getByRole('button',{name:'New',exact:true}).click();
 await page.getByRole('textbox',{name:'Product name'}).fill('QA Tuna');
 await page.getByRole('combobox',{name:'Collection'}).selectOption('marine');
 await page.locator('#product-form').getByRole('combobox',{name:'Seafood type'}).selectOption('fresh');
 await page.getByRole('spinbutton',{name:'Starting price (₹)'}).fill('800');
 await page.getByRole('button',{name:'Add product',exact:true}).click();
 await page.getByRole('heading',{name:'3 products',exact:true}).waitFor();
 assert.equal(writes,1);
 assert.ok(await page.locator('.admin-item').filter({has:page.getByRole('heading',{name:'QA Tuna',exact:true})}).getByText(/Fresh Catch/).count());
 await page.getByRole('button',{name:'Refresh catalogue'}).click();
 await page.getByRole('heading',{name:'3 products',exact:true}).waitFor();
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'Delete QA Tuna'}).click();
 await page.getByRole('heading',{name:'2 products',exact:true}).waitFor();
 assert.equal(deletes,1);
 assert.equal(catalogUpdated,true,'Mutation must notify open storefront tabs');
 const widths=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth}));
 assert(widths.scroll<=widths.viewport+1,'Mobile dashboard must not overflow');
 await page.getByRole('button',{name:'Sign out'}).click();
 await page.getByRole('alert').filter({hasText:'Could not sign out'}).waitFor();
 rejectLogout=false;
 await page.getByRole('button',{name:'Sign out'}).click();
 await page.getByRole('button',{name:'Sign in',exact:true}).waitFor();
 assert.deepEqual(errors,[]);
 console.log('PASS: mobile dashboard login, live/hidden filter, zero price, visibility-only PATCH, cross-tab signal, save, refresh, delete, failed and successful logout; all writes mocked.');
}finally{await browser.close()}

