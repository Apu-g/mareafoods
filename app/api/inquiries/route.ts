import {NextResponse} from 'next/server';
import {inquirySchema} from '@/lib/inquiry.mjs';
import {saveInquiry} from '@/lib/inquiry-service.mjs';
import {query,databaseConfigured,needsDatabaseMigration} from '@/lib/db';
import {sameOrigin} from '@/lib/admin-auth';
import {readLimitedBody,BodyTooLarge} from '@/lib/request-body';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const NO_STORE={'Cache-Control':'no-store'};
function error(message:string,status:number){return NextResponse.json({error:message},{status,headers:NO_STORE})}
export async function POST(req:Request){
 if(!sameOrigin(req))return error('Invalid origin',403);
 if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return error('JSON required',415);
 let value:unknown;
 try{value=JSON.parse(new TextDecoder().decode(await readLimitedBody(req,25000)))}
 catch(err){return err instanceof BodyTooLarge?error('Request too large',413):error('Invalid JSON',400)}
 const parsed=inquirySchema.safeParse(value);
 if(!parsed.success)return error('Enter a name, valid mobile/contact number and at least one product or a seafood enquiry.',400);
 if(!databaseConfigured())return error('The enquiry service is not available yet. Please try again later before continuing to WhatsApp.',503);
 try{
  const outcome=await saveInquiry(query,parsed.data);
  return NextResponse.json(outcome.body,{status:outcome.status,headers:NO_STORE});
 }catch(err){
  if(needsDatabaseMigration(err))return error('The enquiry service needs a database upgrade. Please try again later; no request has been confirmed.',503);
  return error('Unable to save the request. Please retry before continuing to WhatsApp.',503);
 }
}
