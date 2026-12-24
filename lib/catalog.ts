import data from './catalog.json';
import prices from './prices.json';
import {PRODUCT_COPY} from './product-copy';
export type SupplyType='frozen'|'fresh';
export type Product={id:string;name:string;category:string;categoryName:string;imageIndex:number;supplyType:SupplyType;description:string;format:string;active:boolean;badge?:string;price:number;imageUrl?:string|null};
export const categories=data.map((c,index)=>({...c,imageIndex:index,count:c.products.length}));
const priceMap=prices as Record<string,number>;
export function formatPrice(value:number){return '₹'+new Intl.NumberFormat('en-IN',{maximumFractionDigits:value%1?2:0}).format(value)}
export const products: Product[]=categories.flatMap(c=>c.products.map((name,i)=>{
 const id=c.id+'-'+(i+1),copy=PRODUCT_COPY[id];
 return {id,name,category:c.id,categoryName:c.name,imageIndex:c.imageIndex,supplyType:'frozen',description:copy?.brief??c.description,format:copy?.format??(c.id==='ready'?'Frozen, ready-to-cook':'IQF / block frozen — confirm availability'),badge:copy?.badge,active:true,price:priceMap[id]??0,imageUrl:null};
}));
export {PRODUCT_COPY};
export const byId=new Map(products.map(p=>[p.id,p]));
export const WHATSAPP='918792668343';
export const contactUrl='https://wa.me/'+WHATSAPP;
export function imagePosition(index:number){return (index%3)*50+'% '+(index>=3?100:0)+'%'}
