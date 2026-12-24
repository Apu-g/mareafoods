import {getProductsFresh} from '@/lib/products-server';
import {NextResponse} from 'next/server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const NO_STORE={'Cache-Control':'no-store'};
export async function GET(){
 try{return NextResponse.json({products:await getProductsFresh()},{headers:NO_STORE})}
 catch{return NextResponse.json({error:'The seafood catalogue is temporarily unavailable. Please try again.'},{status:503,headers:NO_STORE})}
}
