import {MongoMemoryServer} from 'mongodb-memory-server-core';
import {MongoClient} from 'mongodb';
import {spawn,execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const mongod=await MongoMemoryServer.create({instance:{ip:'127.0.0.1'},binary:{version:'8.0.5'}});
const uri=mongod.getUri(),dbName='marea_integration',env={...process.env,MONGODB_URI:uri,MONGODB_DB:dbName};
const client=new MongoClient(uri);let next;
try{
 await client.connect();execFileSync(process.execPath,['scripts/seed.mjs'],{env,stdio:'inherit'});
 const db=client.db(dbName);assert.equal(await db.collection('products').countDocuments(),30);
 next=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','3011'],{env,stdio:'inherit'});
 const host='http://127.0.0.1:3011';let ready=false;
 for(let i=0;i<80;i++){try{if((await fetch(host+'/api/products')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,150))}
 assert.ok(ready,'Next production server started');
 let result=await(await fetch(host+'/api/products')).json();assert.equal(result.products.length,30);
 await db.collection('products').updateOne({id:'marine-1'},{$set:{active:false}});
 result=await(await fetch(host+'/api/products')).json();assert.equal(result.products.length,29);
 const post=async body=>fetch(host+'/api/inquiries',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 const data={name:'Integration Fixture',phone:'9999999999',items:[{id:'shrimp-1',quantity:2,unit:'kg'}],requestId:crypto.randomUUID()};
 assert.equal((await post({...data,items:[{id:'marine-1',quantity:1,unit:'kg'}]})).status,422);
 assert.equal((await post(data)).status,201);assert.equal((await post(data)).status,201);
 const saved=await db.collection('inquiries').findOne({requestId:data.requestId});assert.equal(saved.items[0].name,'Vannamei (Whiteleg Shrimp)');assert.equal(saved.items[0].quantity,2);assert.equal(await db.collection('inquiries').countDocuments(),1);
 console.log('PASS: real MongoDB seed, dynamic catalog update, unavailable product rejection, saved inquiry and idempotency');
}finally{if(next){next.kill('SIGTERM');await new Promise(resolve=>{if(next.exitCode!==null)return resolve();next.once('exit',resolve);setTimeout(resolve,2500)})}await client.close();await mongod.stop()}
