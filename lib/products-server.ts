import 'server-only';
import {query,databaseConfigured} from './db';
import {products,type Product,categories,PRODUCT_COPY} from './catalog';

// The catalogue page must never wait on the database. If the database does not
// answer quickly, use the bundled catalogue so /shop stays fast.
const g=globalThis as typeof globalThis & {mareaProducts?:{at:number;data:Promise<Product[]>}};
const TTL=5_000;
const DB_BUDGET=500;

type Row={id:string;name:string;category:string;category_name:string;image_index:number;description:string;format:string;active:boolean;badge:string|null;price:string|number;image_url:string|null};

function mapRow(d:Row):Product{
 const copy=PRODUCT_COPY[d.id];
 const price=Number(d.price)||0;
 return {
  id:d.id,name:d.name,category:d.category,categoryName:d.category_name||categories.find(c=>c.id===d.category)?.name||d.category,
  imageIndex:d.image_index,description:d.description||copy?.brief||'',format:d.format||copy?.format||'IQF / block frozen',
  active:d.active,badge:d.badge??copy?.badge,price,imageUrl:d.image_url||null
 };
}

export async function fromDatabase():Promise<Product[]>{
 const rows=await query<Row>('select id,name,category,category_name,image_index,description,format,active,badge,price,image_url from products where active = true order by image_index asc, sort_order asc, id asc limit 300');
 if(!rows.length)return products;
 return rows.map(mapRow);
}

export function invalidateProductsCache(){if(g.mareaProducts)delete g.mareaProducts}
export async function getProducts():Promise<Product[]>{
 if(!databaseConfigured())return products;
 const now=Date.now();
 if(g.mareaProducts&&now-g.mareaProducts.at<TTL)return g.mareaProducts.data;
 const data=(async()=>{
  try{
   return await Promise.race([fromDatabase(),new Promise<Product[]>(res=>setTimeout(()=>res(products),DB_BUDGET))]);
  }catch{return products}
 })();
 g.mareaProducts={at:now,data};
 // A failed or late database read should not stay cached as a fallback.
 data.then(r=>{if(r===products&&g.mareaProducts?.data===data)g.mareaProducts.at=now-TTL+5_000}).catch(()=>{});
 return data;
}
export async function getProductsFresh():Promise<Product[]>{
 if(!databaseConfigured())return products;
 return fromDatabase();
}
export {categories};
