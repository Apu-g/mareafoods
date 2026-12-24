import {NextResponse} from 'next/server';
import {isAdmin,sameOrigin} from '@/lib/admin-auth';
import {listProductsAdmin,upsertProduct,UserError} from '@/lib/admin-products';
import {databaseConfigured,needsDatabaseMigration} from '@/lib/db';
import {readLimitedBody,BodyTooLarge} from '@/lib/request-body';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const NO_STORE={'Cache-Control':'no-store'};
export async function GET(){
 if(!(await isAdmin()))return NextResponse.json({error:'Sign in first.'},{status:401,headers:NO_STORE});
 if(!databaseConfigured())return NextResponse.json({error:'Database is not configured.'},{status:503,headers:NO_STORE});
 try{return NextResponse.json({products:await listProductsAdmin()},{headers:NO_STORE})}
 catch(err){return NextResponse.json({error:needsDatabaseMigration(err)?'Database schema is out of date. Run npm run db:migrate.':'Could not load products.'},{status:503,headers:NO_STORE})}
}
export async function POST(req:Request){
 if(!sameOrigin(req))return NextResponse.json({error:'Invalid origin'},{status:403,headers:NO_STORE});
 if(!(await isAdmin()))return NextResponse.json({error:'Sign in first.'},{status:401,headers:NO_STORE});
 if(!databaseConfigured())return NextResponse.json({error:'Database is not configured.'},{status:503,headers:NO_STORE});
 let form:FormData;
 try{
  const contentType=req.headers.get('content-type')||'';
  if(!contentType.toLowerCase().startsWith('multipart/form-data;'))return NextResponse.json({error:'Send the form as multipart data.'},{status:415,headers:NO_STORE});
  const body=await readLimitedBody(req,8*1024*1024);
  form=await new Response(body,{headers:{'Content-Type':contentType}}).formData();
 }catch(err){
  if(err instanceof BodyTooLarge)return NextResponse.json({error:'Upload is too large. Use an image under 5 MB.'},{status:413,headers:NO_STORE});
  return NextResponse.json({error:'Send a valid multipart form.'},{status:400,headers:NO_STORE});
 }
 const file=form.get('image');
 try{
  const product=await upsertProduct({
   id:form.get('id')?.toString(),
   name:form.get('name')?.toString(),
   category:form.get('category')?.toString(),
   supplyType:form.get('supplyType')?.toString(),
   price:form.get('price')?.toString(),
   description:form.get('description')?.toString(),
   format:form.get('format')?.toString(),
   badge:form.get('badge')?.toString(),
   active:form.get('active')?.toString(),
   removeImage:form.get('removeImage')?.toString()
  },file instanceof File&&file.size>0?file:null);
  return NextResponse.json({ok:true,product},{headers:NO_STORE});
 }catch(err){
  if(err instanceof UserError)return NextResponse.json({error:err.message},{status:err.status,headers:NO_STORE});
  if(needsDatabaseMigration(err))return NextResponse.json({error:'Database schema is out of date. Run npm run db:migrate before saving products.'},{status:503,headers:NO_STORE});
  return NextResponse.json({error:'Could not save the product.'},{status:503,headers:NO_STORE});
 }
}
