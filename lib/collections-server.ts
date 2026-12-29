import 'server-only';
import {randomBytes} from 'node:crypto';
import {revalidatePath} from 'next/cache';
import {query,databaseConfigured,needsDatabaseMigration} from './db';
import {categories as bundled} from './catalog';
import {PRODUCT_ID_PATTERN} from './product-validation.mjs';

export type Collection={id:string;name:string;tagline:string;description:string;imageIndex:number;count?:number};

type Row={id:string;name:string;tagline:string;description:string;image_index:number;count:number};

export function bundledCollections():Collection[]{
 return bundled.map((c,i)=>({id:c.id,name:c.name,tagline:c.tagline||'',description:c.description||'',imageIndex:i}));
}

function mapRow(r:Row):Collection{
 return {id:r.id,name:r.name,tagline:r.tagline||'',description:r.description||'',imageIndex:r.image_index,count:r.count};
}

// Collections live in the database when one is configured. Before the
// collections migration is applied we keep the bundled list so the shop and
// admin stay usable; once migrated, the database (including an empty list) is
// authoritative.
export async function getCollections():Promise<Collection[]>{
 if(!databaseConfigured())return bundledCollections();
 try{
  const rows=await query<Row>(
   'select id,name,tagline,description,image_index,(select count(*)::int from products p where p.category=c.id and p.active=true) as count from collections c order by sort_order asc, image_index asc, id asc'
  );
  return rows.map(mapRow);
 }catch(err){
  if(needsDatabaseMigration(err))return bundledCollections();
  throw err;
 }
}

export async function listCollectionsAdmin():Promise<Collection[]>{
 if(!databaseConfigured())return bundledCollections();
 try{
  const rows=await query<Row>(
   'select id,name,tagline,description,image_index,(select count(*)::int from products p where p.category=c.id) as count from collections c order by sort_order asc, image_index asc, id asc'
  );
  return rows.map(mapRow);
 }catch(err){
  if(needsDatabaseMigration(err))return bundledCollections();
  throw err;
 }
}

export class CollectionError extends Error{
 constructor(message:string,readonly status=400){super(message)}
}

function slugify(value:string){
 return value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,42);
}
function refresh(){
 revalidatePath('/');
 revalidatePath('/shop');
}
type Fields={name?:string;tagline?:string;description?:string};
function clean(fields:Fields){
 const name=String(fields.name??'').trim();
 const tagline=String(fields.tagline??'').trim();
 const description=String(fields.description??'').trim();
 if(name.length<2||name.length>60)throw new CollectionError('Collection name must be 2 to 60 characters.');
 if(tagline.length>140)throw new CollectionError('Tagline must be 140 characters or less.');
 if(description.length>500)throw new CollectionError('Description must be 500 characters or less.');
 if([name,tagline,description].some(v=>v.includes('\u0000')))throw new CollectionError('Invalid characters.');
 return {name,tagline,description};
}

export async function createCollection(fields:Fields){
 const {name,tagline,description}=clean(fields);
 if(!databaseConfigured())throw new CollectionError('Database is not configured.',503);
 try{await query('select id from collections limit 0')}
 catch(err){
  if(needsDatabaseMigration(err))throw new CollectionError('Database schema is out of date. Run npm run db:migrate before adding collections.',503);
  throw err;
 }
 const base=slugify(name)||'collection';
 let id='';
 for(let attempt=0;attempt<8&&!id;attempt++){
  const candidate=(attempt?base.slice(0,44)+'-'+randomBytes(2).toString('hex'):base).slice(0,60);
  if(!PRODUCT_ID_PATTERN.test(candidate))continue;
  const hit=await query('select 1 from collections where id = $1',[candidate]);
  if(!hit.length)id=candidate;
 }
 if(!id)throw new CollectionError('Could not create a collection id. Try again.');
 const next=await query<{n:number}>('select coalesce(max(sort_order),0)+100 as n from collections');
 const imageIndex=(await query<{n:number}>('select count(*)::int as n from collections')).at(0)?.n??0;
 const rows=await query<Row>(
  'insert into collections (id,name,tagline,description,image_index,sort_order) values ($1,$2,$3,$4,$5,$6) returning id,name,tagline,description,image_index,0::int as count',
  [id,name,tagline,description,imageIndex,next[0]?.n??100]
 );
 refresh();
 return mapRow(rows[0]);
}

export async function updateCollection(id:string,fields:Fields){
 if(!PRODUCT_ID_PATTERN.test(id))throw new CollectionError('Invalid collection id.');
 const {name,tagline,description}=clean(fields);
 if(!databaseConfigured())throw new CollectionError('Database is not configured.',503);
 const rows=await query<Row>(
  'update collections set name=$2,tagline=$3,description=$4,updated_at=now() where id=$1 returning id,name,tagline,description,image_index,(select count(*)::int from products p where p.category=collections.id) as count',
  [id,name,tagline,description]
 );
 if(!rows.length)throw new CollectionError('Collection not found.',404);
 // Keep the denormalised product label in sync with the collection name.
 await query('update products set category_name=$2 where category=$1',[id,name]);
 refresh();
 return mapRow(rows[0]);
}

export async function removeCollection(id:string){
 if(!PRODUCT_ID_PATTERN.test(id))throw new CollectionError('Invalid collection id.');
 if(!databaseConfigured())throw new CollectionError('Database is not configured.',503);
 const used=(await query<{n:number}>('select count(*)::int as n from products where category=$1',[id])).at(0)?.n??0;
 if(used>0)throw new CollectionError('This collection still has products. Move or delete them first.',409);
 const rows=await query<{id:string}>('delete from collections where id=$1 returning id',[id]);
 if(!rows.length)throw new CollectionError('Collection not found.',404);
 refresh();
 return {ok:true};
}
