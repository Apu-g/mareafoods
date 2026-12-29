import 'server-only';
import {randomBytes} from 'node:crypto';
import {revalidatePath} from 'next/cache';
import {query,needsDatabaseMigration} from './db';
import {readCatalogRows} from './catalog-query.mjs';
import type {Product,SupplyType} from './catalog';
import {listCollectionsAdmin,bundledCollections} from './collections-server';
import {PRODUCT_ID_PATTERN,parseStartingPrice} from './product-validation.mjs';
import {putObject,deleteObject,storageConfigured} from './storage';

export type AdminProduct=Product & {imageKey?:string|null};
type Row={id:string;name:string;category:string;category_name:string;image_index:number;supply_type:SupplyType;description:string;format:string;active:boolean;badge:string|null;price:string|number;image_url:string|null;image_key:string|null;sort_order:number;updated_at:string};

const COLUMNS='id,name,category,category_name,image_index,supply_type,description,format,active,badge,price,image_url,image_key,sort_order,updated_at::text as updated_at';
const SELECT='select '+COLUMNS+' from products';
export const IMAGE_TYPES:Record<string,string>={ 'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif' };
export const MAX_IMAGE_BYTES=5*1024*1024;

function mapRow(r:Row):AdminProduct{
 return {id:r.id,name:r.name,category:r.category,categoryName:r.category_name,imageIndex:r.image_index,supplyType:r.supply_type,description:r.description,format:r.format,active:r.active,badge:r.badge||undefined,price:Number(r.price)||0,imageUrl:r.image_url||null,imageKey:r.image_key||null};
}
export async function listProductsAdmin(){
 const order=' order by image_index asc, sort_order asc, id asc';
 return (await readCatalogRows(sql=>query<Row>(sql),SELECT+order)).map(mapRow);
}
function slugify(v:string){return v.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,42)}
function refresh(id:string){
 revalidatePath('/');
 revalidatePath('/shop');
 revalidatePath('/shop/'+id);
}
export type ProductFields={id?:string;name?:string;category?:string;supplyType?:string;price?:string|number;description?:string;format?:string;badge?:string;active?:string|boolean;removeImage?:string|boolean};
export async function upsertProduct(fields:ProductFields,file:File|null){
 const name=String(fields.name??'').trim();
 const category=String(fields.category??'').trim();
 const cat=((await listCollectionsAdmin().catch(()=>bundledCollections()))).find(c=>c.id===category);
 const requestedSupply=fields.supplyType;
 if(requestedSupply!==undefined&&requestedSupply!=='frozen'&&requestedSupply!=='fresh')throw new UserError('Choose a valid supply type: frozen or fresh.');
 const price=parseStartingPrice(fields.price);
 const description=String(fields.description??'').trim();
 const format=String(fields.format??'').trim();
 const badge=String(fields.badge??'').trim();
 const removeImage=fields.removeImage==='true'||fields.removeImage==='on'||fields.removeImage===true;
 const active=fields.active==='false'?false:fields.active==='true'||fields.active==='on'||fields.active===true||fields.active===undefined;
 if(name.length<2||name.length>120)throw new UserError('Name must be 2 to 120 characters.');
 if(!cat)throw new UserError('Choose a valid collection.');
 if(price===null)throw new UserError('Enter a starting price from 0 to 10,000,000 with at most two decimal places.');
 if(description.length>700)throw new UserError('Description must be 700 characters or less.');
 if(format.length>140)throw new UserError('Format must be 140 characters or less.');
 if(badge.length>40)throw new UserError('Badge must be 40 characters or less.');
 let id=String(fields.id??'').trim();
 let existing:Row|undefined;
 if(id){
  if(!PRODUCT_ID_PATTERN.test(id))throw new UserError('Invalid product id.');
  existing=(await query<Row>(SELECT+' where id = $1',[id]))[0];
  if(!existing)throw new UserError('Product not found. Refresh the page and try again.');
 }else{
  // Fail before any image upload if the database has not been upgraded.
  await query('select supply_type from products limit 0');
  if(file&&!storageConfigured())throw new UserError('Image storage is not configured. Set the AWS storage variables first.');
  const base=slugify(name)||cat.id;
  for(let attempt=0;attempt<8&&!id;attempt++){
   const candidate=base.slice(0,44)+'-'+randomBytes(2).toString('hex');
   const hit=await query('select 1 from products where id = $1',[candidate]);
   if(!hit.length)id=candidate;
  }
  if(!id)throw new UserError('Could not create a product id. Try again.');
 }
 // Legacy admin edits that omit supplyType must not silently reclassify products.
 const supplyType:SupplyType=requestedSupply??existing?.supply_type??'frozen';
 if(file&&!storageConfigured())throw new UserError('Image storage is not configured. Set the AWS storage variables first.');
 let uploadedKey:string|null=null,imageUrl=existing?.image_url??null,imageKey=existing?.image_key??null;
 if(file&&file.size>0){
  if(!IMAGE_TYPES[file.type])throw new UserError('Upload a JPG, PNG, WebP or AVIF image.');
  if(file.size>MAX_IMAGE_BYTES)throw new UserError('Image must be 5 MB or smaller.');
  const key='products/'+id+'-'+Date.now()+'-'+randomBytes(3).toString('hex')+'.'+IMAGE_TYPES[file.type];
  try{await putObject(key,new Uint8Array(await file.arrayBuffer()),file.type)}catch{throw new UserError('Image upload failed. Check the storage settings and try again.')}
  uploadedKey=key;imageUrl='/api/media/'+key;imageKey=key;
 }else if(removeImage){
  imageUrl=null;imageKey=null;
 }
 const oldKey=existing?.image_key||null;
 let row:Row|undefined;
 try{
  if(existing){
   [row]=await query<Row>('update products set name=$2,category=$3,category_name=$4,image_index=$5,description=$6,format=$7,badge=$8,price=$9,active=$10,image_url=$11,image_key=$12,supply_type=$13,updated_at=now() where id=$1 and updated_at=$14::timestamptz returning '+COLUMNS,
    [id,name,cat.id,cat.name,cat.imageIndex,description,format,badge||null,price,active,imageUrl,imageKey,supplyType,existing.updated_at]);
   if(!row)throw new UserError('The product changed while you were saving. Refresh and try again.',409);
  }else{
   const next=await query<{n:number}>('select coalesce(max(sort_order),0)+1 as n from products');
   [row]=await query<Row>('insert into products (id,name,category,category_name,image_index,description,format,active,badge,price,image_url,image_key,sort_order,supply_type) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) returning '+COLUMNS,
    [id,name,cat.id,cat.name,cat.imageIndex,description,format,active,badge||null,price,imageUrl,imageKey,next[0]?.n??1,supplyType]);
  }
  if(!row)throw new Error('Missing saved product');
 }catch(err){
  if(uploadedKey)await deleteObject(uploadedKey).catch(()=>{});
  if(err instanceof UserError||needsDatabaseMigration(err))throw err;
  throw new UserError('Could not save the product. Try again.',503);
 }
 if(oldKey&&oldKey!==imageKey)await deleteObject(oldKey).catch(()=>{});
 refresh(id);
 return mapRow(row);
}
export async function setProductActive(id:string,active:boolean){
 if(!PRODUCT_ID_PATTERN.test(id))throw new UserError('Invalid product id.');
 const row=(await query<Row>('update products set active=$2,updated_at=now() where id=$1 returning '+COLUMNS,[id,active]))[0];
 if(!row)throw new UserError('Product not found.',404);
 refresh(id);
 return mapRow(row);
}
export async function removeProduct(id:string){
 if(!PRODUCT_ID_PATTERN.test(id))throw new UserError('Invalid product id.');
 const existing=(await query<{image_key:string|null}>('delete from products where id = $1 returning image_key',[id]))[0];
 if(!existing)throw new UserError('Product not found.',404);
 if(existing.image_key)await deleteObject(existing.image_key).catch(()=>{});
 refresh(id);
 return {ok:true};
}
export class UserError extends Error{
 constructor(message:string,readonly status=400){super(message)}
}
