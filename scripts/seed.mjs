import {MongoClient} from 'mongodb';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
if(!process.env.MONGODB_URI&&existsSync('.env.local'))process.loadEnvFile('.env.local');
const uri=process.env.MONGODB_URI;
if(!uri)throw new Error('Set MONGODB_URI in .env.local first');
const categories=JSON.parse(await readFile(new URL('../lib/catalog.json',import.meta.url),'utf8'));
const {PRODUCT_COPY}=await import('../lib/product-copy.ts').catch(()=>({PRODUCT_COPY:{}}));
const client=new MongoClient(uri,{serverSelectionTimeoutMS:5000});
try{await client.connect();const db=client.db(process.env.MONGODB_DB||'marea_foods');const collection=db.collection('products');await collection.createIndex({id:1},{unique:true});let count=0;
for(const [imageIndex,c] of categories.entries())for(const [i,name] of c.products.entries()){const id=c.id+'-'+(i+1),copy=PRODUCT_COPY[id];await collection.updateOne({id},{$setOnInsert:{id,name,category:c.id,categoryName:c.name,imageIndex,description:copy?.brief??c.description,format:copy?.format??(c.id==='ready'?'Frozen, ready-to-cook':'IQF / block frozen — confirm availability'),badge:copy?.badge,active:true}},{upsert:true});count++}
await db.collection('inquiries').createIndex({requestId:1},{unique:true});console.log('Catalog ready: '+count+' items. Existing product edits preserved.');}
finally{await client.close()}
