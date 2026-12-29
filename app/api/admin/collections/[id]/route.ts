import {NextResponse} from 'next/server';
import {isAdmin,sameOrigin} from '@/lib/admin-auth';
import {databaseConfigured,needsDatabaseMigration} from '@/lib/db';
import {updateCollection,removeCollection,CollectionError} from '@/lib/collections-server';
import {readLimitedBody,BodyTooLarge} from '@/lib/request-body';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const NO_STORE={'Cache-Control':'no-store'};
function error(message:string,status:number){return NextResponse.json({error:message},{status,headers:NO_STORE})}
async function authorize(req:Request){
 if(!sameOrigin(req))return error('Invalid origin',403);
 if(!(await isAdmin()))return error('Sign in first.',401);
 if(!databaseConfigured())return error('Database is not configured.',503);
 return null;
}
export async function PATCH(req:Request,{params}:{params:Promise<{id:string}>}){
 const denied=await authorize(req);if(denied)return denied;
 if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return error('JSON required',415);
 let body:Record<string,unknown>;
 try{body=JSON.parse(new TextDecoder().decode(await readLimitedBody(req,8192)))}
 catch(err){return err instanceof BodyTooLarge?error('Request too large.',413):error('Invalid JSON.',400)}
 if(!body||typeof body!=='object'||Array.isArray(body))return error('Invalid request body.',400);
 const {id}=await params;
 try{
  const collection=await updateCollection(id,{
   name:typeof body.name==='string'?body.name:'',
   tagline:typeof body.tagline==='string'?body.tagline:'',
   description:typeof body.description==='string'?body.description:''
  });
  return NextResponse.json({ok:true,collection},{headers:NO_STORE});
 }catch(err){
  if(err instanceof CollectionError)return error(err.message,err.status);
  if(needsDatabaseMigration(err))return error('Database schema is out of date. Run npm run db:migrate before updating collections.',503);
  return error('Could not update the collection.',503);
 }
}
export async function DELETE(req:Request,{params}:{params:Promise<{id:string}>}){
 const denied=await authorize(req);if(denied)return denied;
 const {id}=await params;
 try{await removeCollection(id);return NextResponse.json({ok:true},{headers:NO_STORE})}
 catch(err){
  if(err instanceof CollectionError)return error(err.message,err.status);
  if(needsDatabaseMigration(err))return error('Database schema is out of date. Run npm run db:migrate.',503);
  return error('Could not delete the collection.',503);
 }
}
