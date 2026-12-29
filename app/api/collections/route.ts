import {NextResponse} from 'next/server';
import {getCollections} from '@/lib/collections-server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const NO_STORE={'Cache-Control':'no-store'};
export async function GET(){
 try{return NextResponse.json({collections:await getCollections()},{headers:NO_STORE})}
 catch{return NextResponse.json({error:'The seafood collections are temporarily unavailable.'},{status:503,headers:NO_STORE})}
}
