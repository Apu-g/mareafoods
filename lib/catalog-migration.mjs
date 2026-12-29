export async function migrateCatalogTables(client,categories,prices,productCopy={}){
 const PRODUCT_COPY=productCopy;
try{
 await client.query('begin');
 // Serialize first-time schema creation across simultaneous deployments. Check
 // table existence before creation so even an intentionally emptied catalogue
 // is recognized as initialized. If the first seed fails, roll back everything.
 await client.query('select pg_advisory_xact_lock(18511102)');
 const {rows:[state]}=await client.query("select to_regclass('products') is not null as already_created, to_regclass('collections') is not null as collections_created");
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
 await client.query(`create table if not exists collections (
  id text primary key,
  name text not null,
  tagline text not null default '',
  description text not null default '',
  image_index integer not null default 0,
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
 // Additive, idempotent upgrade: all previously offered products were frozen.
 // Existing inquiries keep their original web/basket semantics; no old PII changes.
 await client.query("alter table products add column if not exists supply_type text not null default 'frozen' check (supply_type in ('frozen','fresh'))");
 await client.query("alter table inquiries add column if not exists request_type text not null default 'any' check (request_type in ('frozen','fresh','any'))");
 await client.query("alter table inquiries add column if not exists request_text text not null default ''");
 await client.query("alter table inquiries add column if not exists channel text not null default 'web' check (channel in ('whatsapp','web'))");
 // Enquiry follow-up state: pending by default, reviewed once the team follows up.
 await client.query("alter table inquiries alter column status set default 'pending'");
 await client.query("update inquiries set status='pending' where status='new'");
 await client.query("update inquiries set status='pending' where status is null or status=''");
 await client.query('create index if not exists products_category_idx on products(category)');
 await client.query('create index if not exists products_active_idx on products(active)');
 await client.query('create index if not exists inquiries_created_idx on inquiries(created_at desc,request_id desc)');
 await client.query('create index if not exists inquiries_status_idx on inquiries(status)');
 // Seed dynamic collections once, when the table is first created.
 if(state.collections_created===false)for(const [i,c] of categories.entries()){
  await client.query(
   `insert into collections (id,name,tagline,description,image_index,sort_order) values ($1,$2,$3,$4,$5,$6) on conflict (id) do nothing`,
   [c.id,c.name,c.tagline||'',c.description||'',i,(i+1)*100]
  );
 }
 let count=0;
 if(!state.already_created)for(const [imageIndex,c] of categories.entries()){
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
 await client.query('commit');
 return {seeded:count,total:total.rows[0].n};
}catch(err){
 await client.query('rollback').catch(()=>{});
 throw err;
}
}
