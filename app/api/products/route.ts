import {getProductsFresh} from '@/lib/products-server';
import {getCollections} from '@/lib/collections-server';
import {NextResponse} from 'next/server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const NO_STORE={'Cache-Control':'no-store'};
export async function GET(){
 try{const [products,collections]=await Promise.all([getProductsFresh(),getCollections()]);return NextResponse.json({products,collections},{headers:NO_STORE})}
 catch{return NextResponse.json({error:'The seafood catalogue is temporarily unavailable. Please try again.'},{status:503,headers:NO_STORE})}
}
