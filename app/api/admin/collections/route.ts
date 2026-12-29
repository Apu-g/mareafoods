import {NextResponse} from 'next/server';
import {isAdmin,sameOrigin} from '@/lib/admin-auth';
import {databaseConfigured,needsDatabaseMigration} from '@/lib/db';
import {listCollectionsAdmin,createCollection,CollectionError} from '@/lib/collections-server';
import {readLimitedBody,BodyTooLarge} from '@/lib/request-body';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const NO_STORE={'Cache-Control':'no-store'};
function error(message:string,status:number){return NextResponse.json({error:message},{status,headers:NO_STORE})}
export async function GET(){
 if(!(await isAdmin()))return error('Sign in first.',401);
 if(!databaseConfigured())return error('Database is not configured.',503);
 try{return NextResponse.json({collections:await listCollectionsAdmin()},{headers:NO_STORE})}
 catch(err){return error(needsDatabaseMigration(err)?'Database schema is out of date. Run npm run db:migrate.':'Could not load collections.',503)}
}
export async function POST(req:Request){
 if(!sameOrigin(req))return error('Invalid origin',403);
 if(!(await isAdmin()))return error('Sign in first.',401);
 if(!databaseConfigured())return error('Database is not configured.',503);
 if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return error('JSON required',415);
 let body:Record<string,unknown>;
 try{body=JSON.parse(new TextDecoder().decode(await readLimitedBody(req,8192)))}
 catch(err){return err instanceof BodyTooLarge?error('Request too large.',413):error('Invalid JSON.',400)}
 if(!body||typeof body!=='object'||Array.isArray(body))return error('Invalid request body.',400);
 try{
  const collection=await createCollection({
   name:typeof body.name==='string'?body.name:'',
   tagline:typeof body.tagline==='string'?body.tagline:'',
   description:typeof body.description==='string'?body.description:''
  });
  return NextResponse.json({ok:true,collection},{headers:NO_STORE});
 }catch(err){
  if(err instanceof CollectionError)return error(err.message,err.status);
  if(needsDatabaseMigration(err))return error('Database schema is out of date. Run npm run db:migrate before adding collections.',503);
  return error('Could not add the collection.',503);
 }
}
