import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PRODUCT_ID_PATTERN,parseStartingPrice} from '../lib/product-validation.mjs';
import {inquirySchema,sameInquiry} from '../lib/inquiry.mjs';
import {BodyTooLarge,readLimitedBody} from '../lib/request-body.ts';
import {migrateCatalogTables} from '../lib/catalog-migration.mjs';

const id='wild-caught-snapper-2f3a';
const request={requestId:'a4041ee2-6370-4010-8f49-d7da81c6e6cd',name:'Test Customer',phone:'+91 9999999999',items:[{id,quantity:2,unit:'kg'},{id:'marine-1',quantity:1,unit:'packs'}]};
test('seeded and admin-created product IDs are both valid for quotes',()=>{
 for(const productId of ['marine-1',id,'ready-6','fish123-1a2b'])assert.equal(PRODUCT_ID_PATTERN.test(productId),true);
 assert.equal(inquirySchema.safeParse(request).success,true);
 for(const productId of ['../../etc','A-1','fish/123','a','fish'+ 'x'.repeat(60)])assert.equal(inquirySchema.safeParse({...request,items:[{id:productId,quantity:1,unit:'kg'}]}).success,false);
});
test('validate exact decimal starting prices without coercion surprises',()=>{
 for(const [value,expected] of [['',0],['0',0],['10.05',10.05],['10000000',10000000],[42,42]])assert.equal(parseStartingPrice(value),expected);
 for(const value of ['Infinity','NaN','0x20','1e3','1.234','-2','10000000.01','1,000'])assert.equal(parseStartingPrice(value),null);
});
test('phone numbers must contain enough actual digits',()=>{
 for(const phone of ['++++++++','--------','1234567','1234567890123456'])assert.equal(inquirySchema.safeParse({...request,phone}).success,false);
});
test('idempotency compares canonical contact and item contents, not product display names or ordering',()=>{
 const saved={...request,business:null,email:null,message:'',items:request.items.map(item=>({...item,name:'Old catalog name'})).reverse()};
 assert.equal(sameInquiry(saved,request),true);
 assert.equal(sameInquiry(saved,{...request,phone:'+91 8888888888'}),false);
 assert.equal(sameInquiry(saved,{...request,items:[{...request.items[0],quantity:8},request.items[1]]}),false);
 assert.equal(sameInquiry(saved,{...request,items:[request.items[0]]}),false);
});
test('body size limit is enforced on declared lengths and actual chunked/multibyte bytes',async()=>{
 const declared=new Request('http://localhost/api',{method:'POST',headers:{'content-length':'10'},body:'x'});
 await assert.rejects(readLimitedBody(declared,5),BodyTooLarge);
 const encoded=new TextEncoder();
 const stream=new ReadableStream({start(controller){controller.enqueue(encoded.encode('ab'));controller.enqueue(encoded.encode('€'));controller.close()}});
 await assert.rejects(readLimitedBody(new Request('http://localhost/api',{method:'POST',body:stream,duplex:'half'}),4),BodyTooLarge);
 const valid=await readLimitedBody(new Request('http://localhost/api',{method:'POST',body:'€x'}),4);
 assert.equal(new TextDecoder().decode(valid),'€x');
});

const categories=[{id:'marine',name:'Marine',description:'Fish',products:['Fish']}];
function fakeDatabase(existing=false,failInsert=false){
 const state={exists:existing,rows:existing?0:undefined,statements:[],inserts:0};
 return {state,async query(sql,params){
  state.statements.push(sql);
  const normalized=sql.trim();
  if(normalized.startsWith('select to_regclass'))return {rows:[{already_created:state.exists}]};
  if(normalized.startsWith('create table if not exists products')){if(!state.exists){state.exists=true;state.rows=0;}return {rows:[]};}
  if(normalized.startsWith('insert into products')){if(failInsert)throw new Error('injected insert failure');state.rows++;state.inserts++;return {rows:[]};}
  if(normalized.startsWith('select count(*)'))return {rows:[{n:state.rows}]};
  return {rows:[]};
 }};
}
test('migration seeds only when product table is initially absent, not when emptied',async()=>{
 const client=fakeDatabase();
 assert.deepEqual(await migrateCatalogTables(client,categories,{},{}),{seeded:1,total:1});
 assert.equal(client.state.inserts,1);
 client.state.rows=0; // staff intentionally deleted all products
 assert.deepEqual(await migrateCatalogTables(client,categories,{},{}),{seeded:0,total:0});
 assert.equal(client.state.inserts,1);
 assert.deepEqual(await migrateCatalogTables(fakeDatabase(true),categories,{},{}),{seeded:0,total:0});
});
test('migration rolls back failed first-time initialization instead of committing half a seed',async()=>{
 const client=fakeDatabase(false,true);
 await assert.rejects(migrateCatalogTables(client,categories,{},{}),/injected insert failure/);
 assert.equal(client.state.statements[0],'begin');
 assert.ok(client.state.statements.some(sql=>sql.includes('pg_advisory_xact_lock')));
 assert.equal(client.state.statements.at(-1),'rollback');
 assert.equal(client.state.statements.includes('commit'),false);
});
