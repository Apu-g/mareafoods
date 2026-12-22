import {NextResponse} from 'next/server';
import {inquirySchema} from '@/lib/inquiry.mjs';
import {database,mongoConfigured} from '@/lib/db';

export const runtime='nodejs';
function error(message:string,status:number){return NextResponse.json({error:message},{status})}
export async function POST(req:Request){
 const origin=req.headers.get('origin');
 if(origin && origin!==new URL(req.url).origin)return error('Invalid origin',403);
 if(!req.headers.get('content-type')?.includes('application/json'))return error('JSON required',415);
 let value:unknown;try{const length=Number(req.headers.get('content-length')||0);if(length>25000)return error('Request too large',413);const text=await req.text();if(text.length>25000)return error('Request too large',413);value=JSON.parse(text)}catch{return error('Invalid JSON',400)}
 const parsed=inquirySchema.safeParse(value);
 if(!parsed.success)return error('Check your contact details and requested quantities.',400);
 if(!mongoConfigured())return error('Online requests are not configured yet. Please send your basket via WhatsApp.',503);
 try{
  const data=parsed.data, db=await database();
  const list=await db.collection<{id:string;name:string;active:boolean}>('products').find({id:{$in:data.items.map(item=>item.id)},active:true},{projection:{_id:0,id:1,name:1}}).toArray();
  const map=new Map(list.map(p=>[p.id,p]));
  if(data.items.some(item=>!map.has(item.id)))return error('A product is unavailable. Refresh your basket.',422);
  const collection=db.collection('inquiries');
  await collection.createIndex({requestId:1},{unique:true});
  const items=data.items.map(item=>({...item,name:map.get(item.id)!.name}));
  await collection.updateOne({requestId:data.requestId},{$setOnInsert:{...data,items,status:'new',createdAt:new Date()}},{upsert:true});
  return NextResponse.json({ok:true,reference:data.requestId.slice(0,8).toUpperCase()},{status:201});
 }catch{return error('Unable to save the request. Your basket is still available; please try again or use WhatsApp.',503)}
}
