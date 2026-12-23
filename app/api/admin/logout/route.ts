import {NextResponse} from 'next/server';
import {ADMIN_COOKIE,cookieOptions,isHttps,sameOrigin} from '@/lib/admin-auth';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function POST(req:Request){
 if(!sameOrigin(req))return NextResponse.json({error:'Invalid origin'},{status:403});
 const res=NextResponse.json({ok:true});
 res.cookies.set(ADMIN_COOKIE,'',{...cookieOptions(isHttps(req)),maxAge:0});
 return res;
}
