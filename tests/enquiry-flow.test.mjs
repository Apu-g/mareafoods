import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inquirySchema,normalizePhone,parseInquiryPagination,sameInquiry} from '../lib/inquiry.mjs';
import {saveInquiry} from '../lib/inquiry-service.mjs';
import {readCatalogRows} from '../lib/catalog-query.mjs';
import {migrateCatalogTables} from '../lib/catalog-migration.mjs';

const requestId='a4041ee2-6370-4010-8f49-d7da81c6e6cd';
const base={requestId,name:'Demo Customer',phone:'99999 99999'};
const fresh={...base,requestType:'fresh',requestText:'Fresh red snapper, 5 kg',channel:'whatsapp'};
const basket={...base,items:[{id:'marine-1',quantity:2,unit:'kg'},{id:'new-fish-1a2b',quantity:1,unit:'packs'}]};
const parse=value=>inquirySchema.parse(value);

test('normalize Indian national and explicit international phone numbers before persistence',()=>{
 for(const [value,expected] of [
  ['99999 99999','+919999999999'],['(+91) 99999-99999','+919999999999'],['0091 9999999999','+919999999999'],['+44 (20) 7123-4567','+442071234567']
 ])assert.equal(normalizePhone(value),expected);
 for(const invalid of ['','12345678','+0 999999999','++919999999999','+91ab9999999999','999999999','5999999999','+123','+1234567890123456'])assert.equal(normalizePhone(invalid),null);
 for(const value of [{...fresh,name:' '},{...fresh,name:'123'},{...fresh,phone:'12345'},{...fresh,phone:''}])assert.equal(inquirySchema.safeParse(value).success,false);
 assert.equal(parse(fresh).phone,'+919999999999');
});
test('fresh and frozen custom requests, old basket requests, and mixed forms validate without inventing stock',()=>{
 assert.deepEqual({...parse(fresh)}, {...fresh,phone:'+919999999999',items:[]});
 assert.equal(parse({...fresh,requestType:'frozen'}).requestType,'frozen');
 assert.deepEqual(parse(basket).items,basket.items);
 assert.equal(parse(basket).channel,'web');
 assert.equal(parse(basket).requestType,'any');
 assert.equal(parse({...basket,requestText:'Also quote kingfish'}).requestText,'Also quote kingfish');
 for(const invalid of [{...base},{...base,items:[],requestText:'   '},{...fresh,channel:'other'},{...fresh,requestType:'live'},{...basket,items:[{...basket.items[0],name:'Fake client name'}]}])assert.equal(inquirySchema.safeParse(invalid).success,false);
});
function fakeStore({products=[{id:'marine-1',name:'Marine fish',supply_type:'frozen'},{id:'new-fish-1a2b',name:'Fresh snapper',supply_type:'fresh'}],failInsert=false,beforeInsert}={}){
 const state={saved:new Map(),queries:[],insertions:0};
 const query=async(sql,params)=>{
  state.queries.push(sql);
  if(sql.startsWith('select name,business'))return state.saved.has(params[0])?[state.saved.get(params[0])]:[];
  if(sql.startsWith('select id,name,supply_type from products'))return products.filter(p=>params[0].includes(p.id));
  if(sql.startsWith('insert into inquiries')){
   if(beforeInsert)await beforeInsert();
   if(failInsert)throw new Error('simulated storage failure');
   if(state.saved.has(params[0]))return [];
   state.insertions++;
   state.saved.set(params[0],{name:params[1],business:params[2],phone:params[3],email:params[4],message:params[5],items:JSON.parse(params[6]),requestType:params[7],requestText:params[8],channel:params[9]});
   return [{request_id:params[0]}];
  }
  throw new Error('unexpected query');
 };
 return {state,query};
}
test('WhatsApp continuation receives success ONLY after the custom lead has been persisted',async()=>{
 let unblock;const blocked=new Promise(resolve=>{unblock=resolve});
 const {state,query}=fakeStore({beforeInsert:()=>blocked});
 let completed=false;
 const task=saveInquiry(query,parse(fresh)).then(result=>{completed=true;return result});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(completed,false);
 assert.equal(state.insertions,0);
 unblock();
 assert.deepEqual(await task,{status:201,body:{ok:true,reference:'A4041EE2'}});
 assert.equal(state.insertions,1);
 const saved=state.saved.get(requestId);
 assert.equal(saved.phone,'+919999999999');
 assert.equal(saved.requestType,'fresh');
 assert.equal(saved.channel,'whatsapp');
 assert.equal(saved.requestText,fresh.requestText);
 assert.deepEqual(saved.items,[]);
 assert.equal(state.queries.some(q=>q.startsWith('select id,name,supply_type from products')),false);
});
test('basket uses server canonical names and supply types, unavailable items fail without insertion',async()=>{
 const {state,query}=fakeStore();
 assert.equal((await saveInquiry(query,parse(basket))).status,201);
 assert.deepEqual(state.saved.get(requestId).items,[
  {...basket.items[0],name:'Marine fish',supplyType:'frozen'},
  {...basket.items[1],name:'Fresh snapper',supplyType:'fresh'}
 ]);
 const unavailable=fakeStore({products:[]});
 assert.equal((await saveInquiry(unavailable.query,parse(basket))).status,422);
 assert.equal(unavailable.state.insertions,0);
});
test('idempotent retry preserves reference and resists modified request/channel/contacts',async()=>{
 const {state,query}=fakeStore();
 const first=await saveInquiry(query,parse(fresh));
 const retry=await saveInquiry(query,parse({...fresh,phone:'+91 9999999999'}));
 assert.deepEqual(retry.body,first.body);assert.equal(retry.status,200);
 for(const changed of [{...fresh,requestType:'frozen'},{...fresh,requestText:'Different catch'},{...fresh,channel:'web'},{...fresh,name:'Other Customer'}]){
  assert.equal((await saveInquiry(query,parse(changed))).status,409);
 }
 assert.equal(state.insertions,1);
 assert.equal(sameInquiry({...basket,phone:'+91 9999999999'},parse(basket)),true);
});
test('storage failure cannot be mistaken for saved lead; concurrent retries are single insert',async()=>{
 const failure=fakeStore({failInsert:true});
 await assert.rejects(saveInquiry(failure.query,parse(fresh)),/simulated storage failure/);
 assert.equal(failure.state.insertions,0);
 const {state,query}=fakeStore();
 const results=await Promise.all([saveInquiry(query,parse(fresh)),saveInquiry(query,parse(fresh))]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,201]);
 assert.equal(state.insertions,1);
 assert.equal(results[0].body.reference,results[1].body.reference);
});
test('admin pagination has deterministic bounded inputs',()=>{
 assert.deepEqual(parseInquiryPagination(new URLSearchParams()),{limit:50,offset:0});
 assert.deepEqual(parseInquiryPagination(new URLSearchParams('limit=100&offset=100000')),{limit:100,offset:100000});
 for(const invalid of ['limit=0','limit=101','limit=Infinity','limit=1.5','limit=-1','offset=-1','offset=100001','offset=0;delete'])assert.equal(parseInquiryPagination(new URLSearchParams(invalid)),null);
});
test('only missing-column errors permit read-only old-schema frozen catalogue; emptiness and network failures stay authoritative',async()=>{
 const sql='select id,supply_type from products where active=true';
 const calls=[];
 const result=await readCatalogRows(async statement=>{
  calls.push(statement);
  if(calls.length===1)throw Object.assign(new Error('missing column'),{code:'42703'});
  return [{id:'old-fish',supply_type:'frozen'}];
 },sql);
 assert.deepEqual(result,[{id:'old-fish',supply_type:'frozen'}]);
 assert.equal(calls.length,2);assert.ok(calls[1].includes("'frozen'::text as supply_type"));assert.ok(calls[1].includes('active=true'));
 assert.deepEqual(await readCatalogRows(async()=>[],sql),[]);
 let attempts=0;
 await assert.rejects(readCatalogRows(async()=>{attempts++;throw Object.assign(new Error('connection'),{code:'08006'})},sql),/connection/);
 assert.equal(attempts,1);
});
test('additive migration applies defaults, enum guards and inquiry index on existing empty database without reseeding',async()=>{
 const sql=[];
 const client={async query(statement){
  sql.push(statement.trim());
  if(statement.includes('to_regclass'))return {rows:[{already_created:true}]};
  if(statement.startsWith('select count(*)'))return {rows:[{n:0}]};
  return {rows:[]};
 }};
 assert.deepEqual(await migrateCatalogTables(client,[{id:'test',name:'Test',products:['No seed']}],{},{}),{seeded:0,total:0});
 for(const field of ['supply_type','request_type','request_text','channel'])assert.ok(sql.some(s=>s.includes('add column if not exists '+field)));
 assert.ok(sql.some(s=>s.includes("supply_type text not null default 'frozen' check (supply_type in ('frozen','fresh'))")));
 assert.ok(sql.some(s=>s.includes("request_type text not null default 'any' check")));
 assert.ok(sql.some(s=>s.includes("channel text not null default 'web' check")));
 assert.ok(sql.some(s=>s.includes('inquiries_created_idx')));
 assert.equal(sql.some(s=>s.startsWith('insert into products')),false);
 assert.equal(sql.at(-1),'commit');
});
