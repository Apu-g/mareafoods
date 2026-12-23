import {NextResponse} from 'next/server';
import {inquirySchema} from '@/lib/inquiry.mjs';
import {query,databaseConfigured} from '@/lib/db';

export const runtime='nodejs';
export const dynamic='force-dynamic';
function error(message:string,status:number){return NextResponse.json({error:message},{status})}
export async function POST(req:Request){
 const origin=req.headers.get('origin');
 if(origin && origin!==new URL(req.url).origin)return error('Invalid origin',403);
 if(!req.headers.get('content-type')?.includes('application/json'))return error('JSON required',415);
 let value:unknown;try{const length=Number(req.headers.get('content-length')||0);if(length>25000)return error('Request too large',413);const text=await req.text();if(text.length>25000)return error('Request too large',413);value=JSON.parse(text)}catch{return error('Invalid JSON',400)}
 const parsed=inquirySchema.safeParse(value);
 if(!parsed.success)return error('Check your contact details and requested quantities.',400);
 if(!databaseConfigured())return error('Online requests are not configured yet. Please send your basket via WhatsApp.',503);
 try{
  const data=parsed.data;
  const list=await query<{id:string;name:string}>('select id,name from products where id = any($1::text[]) and active = true',[data.items.map(item=>item.id)]);
  const map=new Map(list.map(p=>[p.id,p.name]));
  if(data.items.some(item=>!map.has(item.id)))return error('A product is unavailable. Refresh your basket.',422);
  const items=data.items.map(item=>({...item,name:map.get(item.id)}));
  await query(
   'insert into inquiries (request_id,name,business,phone,email,message,items) values ($1,$2,$3,$4,$5,$6,$7::jsonb) on conflict (request_id) do nothing',
   [data.requestId,data.name,data.business||null,data.phone,data.email||null,data.message||null,JSON.stringify(items)]
  );
  return NextResponse.json({ok:true,reference:data.requestId.slice(0,8).toUpperCase()},{status:201});
 }catch{return error('Unable to save the request. Your basket is still available; please try again or use WhatsApp.',503)}
}
