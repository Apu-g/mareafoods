import {sameInquiry} from './inquiry.mjs';
const error=(message,status)=>({status,body:{error:message}});
const success=(requestId,status)=>({status,body:{ok:true,reference:requestId.slice(0,8).toUpperCase()}});
const conflict=()=>error('This request reference is already used for different details. Start a new request.',409);
const existingSql='select name,business,phone,email,message,items,request_type as "requestType",request_text as "requestText",channel from inquiries where request_id=$1';

// Receives validated/normalized data and a parameterized query function.
// Public responses expose only a short reference, never stored contact details.
export async function saveInquiry(query,data){
 const existing=(await query(existingSql,[data.requestId]))[0];
 if(existing)return sameInquiry(existing,data)?success(data.requestId,200):conflict();
 const rows=data.items.length?await query(
  'select id,name,supply_type from products where id = any($1::text[]) and active = true',
  [data.items.map(item=>item.id)]
 ):[];
 const map=new Map(rows.map(p=>[p.id,p]));
 if(data.items.some(item=>!map.has(item.id)))return error('A product is unavailable. Refresh your basket.',422);
 // The server owns product identity, name, and frozen/fresh classification;
 // never persist arbitrary client-supplied names, prices or URLs.
 const items=data.items.map(item=>{
  const product=map.get(item.id);
  return {...item,name:product.name,supplyType:product.supply_type};
 });
 const inserted=await query(
  'insert into inquiries (request_id,name,business,phone,email,message,items,request_type,request_text,channel) values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10) on conflict (request_id) do nothing returning request_id',
  [data.requestId,data.name,data.business||null,data.phone,data.email||null,data.message||null,JSON.stringify(items),data.requestType,data.requestText,data.channel]
 );
 // The INSERT has completed successfully before the caller can open WhatsApp.
 if(inserted.length)return success(data.requestId,201);
 // A concurrent retry may have won this request ID; compare the stored payload.
 const concurrent=(await query(existingSql,[data.requestId]))[0];
 return concurrent&&sameInquiry(concurrent,data)?success(data.requestId,200):conflict();
}
