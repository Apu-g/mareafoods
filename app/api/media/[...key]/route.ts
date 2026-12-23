import {NextResponse} from 'next/server';
import {getObject,storageConfigured} from '@/lib/storage';
export const runtime='nodejs';
export async function GET(_req:Request,{params}:{params:Promise<{key:string[]}>}){
 const {key:parts}=await params;
 const key=parts.join('/');
 if(!key.startsWith('products/')||key.includes('..')||key.includes('\\'))return NextResponse.json({error:'Not found'},{status:404});
 if(!storageConfigured())return NextResponse.json({error:'Storage is not configured.'},{status:503});
 try{
  const {bytes,contentType}=await getObject(key);
  return new Response(bytes as unknown as BodyInit,{headers:{'Content-Type':contentType,'Content-Length':String(bytes.byteLength),'Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'}});
 }catch{
  return NextResponse.json({error:'Image not found'},{status:404});
 }
}
