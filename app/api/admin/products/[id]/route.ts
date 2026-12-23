import {NextResponse} from 'next/server';
import {isAdmin,sameOrigin} from '@/lib/admin-auth';
import {removeProduct,UserError} from '@/lib/admin-products';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function DELETE(req:Request,{params}:{params:Promise<{id:string}>}){
 if(!sameOrigin(req))return NextResponse.json({error:'Invalid origin'},{status:403});
 if(!(await isAdmin()))return NextResponse.json({error:'Sign in first.'},{status:401});
 const {id}=await params;
 try{await removeProduct(id);return NextResponse.json({ok:true},{headers:{'Cache-Control':'no-store'}})}
 catch(err){
  if(err instanceof UserError)return NextResponse.json({error:err.message},{status:404});
  return NextResponse.json({error:'Could not delete the product.'},{status:503});
 }
}
