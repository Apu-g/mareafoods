import {NextResponse} from 'next/server';
import {z} from 'zod';
import {isAdmin,sameOrigin} from '@/lib/admin-auth';
import {databaseConfigured,needsDatabaseMigration,query} from '@/lib/db';
import {readLimitedBody,BodyTooLarge} from '@/lib/request-body';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const NO_STORE={'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie'};
function error(message:string,status:number){return NextResponse.json({error:message},{status,headers:NO_STORE})}
const statusSchema=z.object({status:z.enum(['pending','reviewed'])}).strict();
const ID_PATTERN=/^[a-zA-Z0-9-]{8,64}$/;
export async function PATCH(req:Request,{params}:{params:Promise<{requestId:string}>}){
 if(!sameOrigin(req))return error('Invalid origin',403);
 if(!(await isAdmin()))return error('Sign in first.',401);
 if(!databaseConfigured())return error('Database is not configured.',503);
 if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return error('JSON required',415);
 let body:unknown;
 try{body=JSON.parse(new TextDecoder().decode(await readLimitedBody(req,2048)))}
 catch(err){return err instanceof BodyTooLarge?error('Request too large.',413):error('Invalid JSON.',400)}
 const parsed=statusSchema.safeParse(body);
 if(!parsed.success)return error('Send a status of pending or reviewed.',400);
 const {requestId}=await params;
 if(!ID_PATTERN.test(requestId))return error('Invalid enquiry reference.',400);
 try{
  const rows=await query<{requestId:string}>(
   'update inquiries set status=$2 where request_id=$1 returning request_id as "requestId"',
   [requestId,parsed.data.status]
  );
  if(!rows.length)return error('Enquiry not found.',404);
  return NextResponse.json({ok:true,requestId,status:parsed.data.status},{headers:NO_STORE});
 }catch(err){
  if(needsDatabaseMigration(err))return error('Database schema is out of date. Run npm run db:migrate before updating enquiries.',503);
  return error('Could not update the enquiry.',503);
 }
}
