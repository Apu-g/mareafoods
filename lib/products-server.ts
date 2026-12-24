import 'server-only';
import {query,databaseConfigured} from './db';
import {readCatalogRows} from './catalog-query.mjs';
import {products,type Product,type SupplyType,categories} from './catalog';

type Row={id:string;name:string;category:string;category_name:string;image_index:number;supply_type:SupplyType;description:string;format:string;active:boolean;badge:string|null;price:string|number;image_url:string|null};

function mapRow(d:Row):Product{
 return {
  id:d.id,name:d.name,category:d.category,categoryName:d.category_name||categories.find(c=>c.id===d.category)?.name||d.category,
  imageIndex:d.image_index,supplyType:d.supply_type,description:d.description,format:d.format,
  active:d.active,badge:d.badge??undefined,price:Number(d.price)||0,imageUrl:d.image_url||null
 };
}

// The configured database is the source of truth, including an intentionally
// empty catalogue. Never substitute the bundled catalogue on a slow/failed read:
// that would revive deleted/inactive products, old prices and removed badges.
export async function fromDatabase():Promise<Product[]>{
 const columns='id,name,category,category_name,image_index,supply_type,description,format,active,badge,price,image_url';
 const suffix=' from products where active = true order by image_index asc, sort_order asc, id asc';
 return (await readCatalogRows(sql=>query<Row>(sql),'select '+columns+suffix)).map(mapRow);
}

// Only unconfigured/demo installations use the bundled catalogue. Fresh
// configured reads also avoid per-worker cache staleness after admin updates.
export async function getProducts():Promise<Product[]>{
 return databaseConfigured()?fromDatabase():products;
}
export const getProductsFresh=getProducts;
export {categories};
