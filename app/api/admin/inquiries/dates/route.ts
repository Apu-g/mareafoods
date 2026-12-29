import {NextResponse} from 'next/server';
import {isAdmin} from '@/lib/admin-auth';
import {databaseConfigured,needsDatabaseMigration,query} from '@/lib/db';
import {parseInquiryFilters} from '@/lib/inquiry.mjs';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const NO_STORE={'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie'};
function error(message:string,status:number){return NextResponse.json({error:message},{status,headers:NO_STORE})}
function kolkataMonth(){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit'}).formatToParts(new Date());
 const year=parts.find(p=>p.type==='year')?.value,month=parts.find(p=>p.type==='month')?.value;
 return `${year}-${month}`;
}
export async function GET(req:Request){
 if(!(await isAdmin()))return error('Sign in first.',401);
 if(!databaseConfigured())return error('Database is not configured.',503);
 const params=new URL(req.url).searchParams;
 const filters=parseInquiryFilters(params);
 if(!filters)return error('Invalid calendar filter. Use month YYYY-MM and status all/pending/reviewed.',400);
 const month=filters.month||kolkataMonth();
 const where:unknown[]=[month];
 let clause="to_char((created_at at time zone 'Asia/Kolkata'),'YYYY-MM')=$1";
 if(filters.status!=='all'){
  where.push(filters.status);
  clause+=` and (case when status='reviewed' then 'reviewed' else 'pending' end)=$${where.length}`;
 }
 try{
  const rows=await query<{day:string;count:number}>(
   `select to_char((created_at at time zone 'Asia/Kolkata')::date,'YYYY-MM-DD') as day,count(*)::int as count from inquiries where ${clause} group by 1 order by 1 asc`,
   where
  );
  const days:Record<string,number>={};
  for(const row of rows)days[row.day]=row.count;
  return NextResponse.json({month,status:filters.status,days},{headers:NO_STORE});
 }catch(err){
  if(needsDatabaseMigration(err))return error('Database schema is out of date. Run npm run db:migrate before loading enquiry dates.',503);
  return error('Could not load enquiry dates.',503);
 }
}
