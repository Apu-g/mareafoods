import {NextResponse} from 'next/server';
import {isAdmin} from '@/lib/admin-auth';
import {databaseConfigured,needsDatabaseMigration,query} from '@/lib/db';
import {parseInquiryPagination} from '@/lib/inquiry.mjs';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const NO_STORE={'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie'};
function error(message:string,status:number){return NextResponse.json({error:message},{status,headers:NO_STORE})}
type Row={requestId:string;name:string;business:string|null;phone:string;email:string|null;message:string|null;items:{id:string;name:string;quantity:number;unit:string;supplyType?:'fresh'|'frozen'}[];requestType:'fresh'|'frozen'|'any';requestText:string;channel:'web'|'whatsapp';status:string;createdAt:Date};
export async function GET(req:Request){
 if(!(await isAdmin()))return error('Sign in first.',401);
 if(!databaseConfigured())return error('Database is not configured.',503);
 const page=parseInquiryPagination(new URL(req.url).searchParams);
 if(!page)return error('Invalid pagination. Use limit 1–100 and offset 0–100000.',400);
 const {limit,offset}=page;
 try{
  const rows=await query<Row>(
   'select request_id as "requestId",name,business,phone,email,message,items,request_type as "requestType",request_text as "requestText",channel,status,created_at as "createdAt" from inquiries order by created_at desc,request_id desc limit $1 offset $2',
   [limit+1,offset]
  );
  const hasMore=rows.length>limit&&offset+limit<=100_000;
  const inquiries=rows.slice(0,limit);
  return NextResponse.json({inquiries,pagination:{limit,offset,hasMore,nextOffset:hasMore?offset+limit:null}},{headers:NO_STORE});
 }catch(err){
  if(needsDatabaseMigration(err))return error('Database schema is out of date. Run npm run db:migrate before loading enquiries.',503);
  return error('Could not load enquiries.',503);
 }
}
