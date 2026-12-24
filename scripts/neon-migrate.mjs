// Create the Marea tables in Neon Postgres and seed only when the product
// table is first created. Existing products, edits and deletions are preserved.
// Run: npm run db:migrate
import {Client} from 'pg';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {migrateCatalogTables} from '../lib/catalog-migration.mjs';

if(!process.env.DATABASE_URL&&existsSync('.env.local'))process.loadEnvFile('.env.local');
const url=process.env.DATABASE_URL_UNPOOLED||process.env.DATABASE_URL;
if(!url){console.error('DATABASE_URL is not set. Run "neon deploy" first.');process.exit(1)}

const categories=JSON.parse(await readFile(new URL('../lib/catalog.json',import.meta.url),'utf8'));
const prices=JSON.parse(await readFile(new URL('../lib/prices.json',import.meta.url),'utf8'));
let PRODUCT_COPY={};
try{({PRODUCT_COPY}=await import('../lib/product-copy.ts'))}catch{}

const client=new Client({connectionString:url,ssl:url.includes('localhost')||url.includes('127.0.0.1')?undefined:{rejectUnauthorized:false}});
await client.connect();
try{
 const {seeded,total}=await migrateCatalogTables(client,categories,prices,PRODUCT_COPY);
 console.log('Marea schema ready. Seeded '+seeded+' catalogue rows; products table has '+total+' rows. Existing edits and deletions were kept.');
}finally{
 await client.end();
}
