import {NextResponse} from 'next/server';
import {isAdmin} from '@/lib/admin-auth';
import {databaseConfigured,needsDatabaseMigration,query} from '@/lib/db';
import {parseInquiryPagination,parseInquiryFilters} from '@/lib/inquiry.mjs';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const NO_STORE={'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie'};
function error(message:string,status:number){return NextResponse.json({error:message},{status,headers:NO_STORE})}
type Row={requestId:string;name:string;business:string|null;phone:string;email:string|null;message:string|null;items:{id:string;name:string;quantity:number;unit:string;supplyType?:'fresh'|'frozen'}[];requestType:'fresh'|'frozen'|'any';requestText:string;channel:'web'|'whatsapp';status:'pending'|'reviewed';createdAt:Date};
export async function GET(req:Request){
 if(!(await isAdmin()))return error('Sign in first.',401);
 if(!databaseConfigured())return error('Database is not configured.',503);
 const params=new URL(req.url).searchParams;
 const page=parseInquiryPagination(params);
 if(!page)return error('Invalid pagination. Use limit 1–100 and offset 0–100000.',400);
 const filters=parseInquiryFilters(params);
 if(!filters)return error('Invalid enquiry filter. Use status all/pending/reviewed and a valid date.',400);
 const {limit,offset}=page;
 const where:string[]=[],values:unknown[]=[];
 if(filters.status!=='all'){
  values.push(filters.status);
  where.push(`(case when status='reviewed' then 'reviewed' else 'pending' end)=$${values.length}`);
 }
 if(filters.date){
  values.push(filters.date);
  where.push(`(created_at at time zone 'Asia/Kolkata')::date=$${values.length}::date`);
 }
 // Keep old rows that still say "new" visible as pending.
 const statusExpr="case when status='reviewed' then 'reviewed' else 'pending' end as status";
 const whereSql=where.length?' where '+where.join(' and '):'';
 values.push(limit+1,offset);
 const limitParam='$'+(values.length-1),offsetParam='$'+values.length;
 try{
  const rows=await query<Row>(
   `select request_id as "requestId",name,business,phone,email,message,items,request_type as "requestType",request_text as "requestText",channel,${statusExpr},created_at as "createdAt" from inquiries${whereSql} order by created_at desc,request_id desc limit ${limitParam} offset ${offsetParam}`,
   values
  );
  const hasMore=rows.length>limit&&offset+limit<=100_000;
  const inquiries=rows.slice(0,limit);
  const countWhere=filters.date?" where (created_at at time zone 'Asia/Kolkata')::date=$1::date":'';
  const [countRow]=await query<{pending:number;reviewed:number;all:number}>(
   `select count(*) filter (where case when status='reviewed' then 'reviewed' else 'pending' end='pending')::int as pending,count(*) filter (where status='reviewed')::int as reviewed,count(*)::int as all from inquiries${countWhere}`,
   filters.date?[filters.date]:[]
  );
  const counts=countRow||{pending:0,reviewed:0,all:0};
  return NextResponse.json({inquiries,pagination:{limit,offset,hasMore,nextOffset:hasMore?offset+limit:null},counts,filters:{status:filters.status,date:filters.date}},{headers:NO_STORE});
 }catch(err){
  if(needsDatabaseMigration(err))return error('Database schema is out of date. Run npm run db:migrate before loading enquiries.',503);
  return error('Could not load enquiries.',503);
 }
}
