import 'server-only';
import { database,mongoConfigured } from './db';
import { products,type Product,categories,PRODUCT_COPY } from './catalog';

// The catalogue page must never wait on the database. If the database does not
// answer quickly, use the bundled catalogue so /shop stays fast.
const g=globalThis as typeof globalThis & {mareaProducts?:{at:number;data:Promise<Product[]>}};
const TTL=30_000;
const DB_BUDGET=450;
async function fromDatabase():Promise<Product[]>{
 const db=await database();
 const docs=await db.collection<Product>('products').find({active:true},{projection:{_id:0,id:1,name:1,category:1,categoryName:1,imageIndex:1,description:1,format:1,active:1,badge:1}}).sort({imageIndex:1,id:1}).limit(200).toArray();
 const catDesc=new Map(categories.map(c=>[c.id,c.description]));
 if(!docs.length)return (await db.collection('products').estimatedDocumentCount())?[]:products;
 return docs.map(d=>{
  const copy=PRODUCT_COPY[d.id];
  const description=copy&&d.description===catDesc.get(d.category)?copy.brief:d.description;
  const format=copy&&(!d.format||d.format.startsWith('IQF / block frozen'))?copy.format:(d.format||copy?.format||'IQF / block frozen');
  return {...d,badge:d.badge??copy?.badge,description,format};
 });
}
export async function getProducts():Promise<Product[]>{
 if(!mongoConfigured())return products;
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
export {categories};
