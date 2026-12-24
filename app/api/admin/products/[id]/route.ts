import {NextResponse} from 'next/server';
import {isAdmin,sameOrigin} from '@/lib/admin-auth';
import {removeProduct,setProductActive,UserError} from '@/lib/admin-products';
import {databaseConfigured,needsDatabaseMigration} from '@/lib/db';
import {readLimitedBody,BodyTooLarge} from '@/lib/request-body';
import {z} from 'zod';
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
const activeSchema=z.object({active:z.boolean()}).strict();
export async function PATCH(req:Request,{params}:{params:Promise<{id:string}>}){
 const denied=await authorize(req);
 if(denied)return denied;
 if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return error('JSON required',415);
 let value:unknown;
 try{value=JSON.parse(new TextDecoder().decode(await readLimitedBody(req,4096)))}
 catch(err){return err instanceof BodyTooLarge?error('Request too large.',413):error('Invalid JSON.',400)}
 const parsed=activeSchema.safeParse(value);
 if(!parsed.success)return error('Send only a boolean active field.',400);
 const {id}=await params;
 try{
  const product=await setProductActive(id,parsed.data.active);
  return NextResponse.json({ok:true,product},{headers:NO_STORE});
 }catch(err){
  if(err instanceof UserError)return error(err.message,err.status);
  if(needsDatabaseMigration(err))return error('Database schema is out of date. Run npm run db:migrate before updating products.',503);
  return error('Could not update product availability.',503);
 }
}
export async function DELETE(req:Request,{params}:{params:Promise<{id:string}>}){
 const denied=await authorize(req);
 if(denied)return denied;
 const {id}=await params;
 try{await removeProduct(id);return NextResponse.json({ok:true},{headers:NO_STORE})}
 catch(err){
  if(err instanceof UserError)return error(err.message,err.status);
  if(needsDatabaseMigration(err))return error('Database schema is out of date. Run npm run db:migrate.',503);
  return error('Could not delete the product.',503);
 }
}
