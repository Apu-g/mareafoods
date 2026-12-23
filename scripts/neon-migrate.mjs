// Create the Marea tables in Neon Postgres and seed the catalogue once.
// Existing product edits are preserved. Run: npm run db:migrate
import {Client} from 'pg';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';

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
 await client.query(`
  create table if not exists products (
   id text primary key,
   name text not null,
   category text not null,
   category_name text not null,
   image_index integer not null default 0,
   description text not null default '',
   format text not null default '',
   active boolean not null default true,
   badge text,
   price numeric(10,2) not null default 0 check (price >= 0),
   image_url text,
   image_key text,
   sort_order integer not null default 0,
   created_at timestamptz not null default now(),
   updated_at timestamptz not null default now()
  )`);
 await client.query(`create table if not exists inquiries (
  request_id text primary key,
  name text not null,
  business text,
  phone text not null,
  email text,
  message text,
  items jsonb not null,
  status text not null default 'new',
  created_at timestamptz not null default now()
 )`);
 await client.query('create index if not exists products_category_idx on products(category)');
 await client.query('create index if not exists products_active_idx on products(active)');
 let count=0;
 for(const [imageIndex,c] of categories.entries()){
  for(const [i,name] of c.products.entries()){
   const id=c.id+'-'+(i+1),copy=PRODUCT_COPY[id];
   const description=copy?.brief??c.description;
   const format=copy?.format??(c.id==='ready'?'Frozen, ready-to-cook':'IQF / block frozen — confirm availability');
   await client.query(
    `insert into products (id,name,category,category_name,image_index,description,format,active,badge,price,sort_order)
     values ($1,$2,$3,$4,$5,$6,$7,true,$8,$9,$10)
     on conflict (id) do nothing`,
    [id,name,c.id,c.name,imageIndex,description,format,copy?.badge??null,prices[id]??0,(imageIndex+1)*100+i]
   );
   count++;
  }
 }
 const total=await client.query('select count(*)::int as n from products');
 console.log('Marea schema ready. Seeded '+count+' catalogue rows; products table has '+total.rows[0].n+' rows. Existing edits were kept.');
}finally{
 await client.end();
}
