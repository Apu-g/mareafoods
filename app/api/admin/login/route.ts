import {NextResponse} from 'next/server';
import {ADMIN_COOKIE,adminConfigured,checkPassword,createToken,cookieOptions,isHttps,sameOrigin} from '@/lib/admin-auth';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const g=globalThis as typeof globalThis & {mareaLoginHits?:Map<string,{n:number;until:number}>};
const hits=g.mareaLoginHits??(g.mareaLoginHits=new Map());
function limited(ip:string){
 const now=Date.now(),v=hits.get(ip);
 if(!v||v.until<now){hits.set(ip,{n:1,until:now+5*60_000});return false}
 v.n++;
 return v.n>8;
}
export async function POST(req:Request){
 if(!sameOrigin(req))return NextResponse.json({error:'Invalid origin'},{status:403});
 if(!adminConfigured())return NextResponse.json({error:'Admin is not configured. Set ADMIN_PASSWORD in .env.local and restart.'},{status:503});
 const ip=(req.headers.get('x-forwarded-for')||'local').split(',')[0].trim();
 if(limited(ip))return NextResponse.json({error:'Too many attempts. Wait 5 minutes.'},{status:429});
 let password='';
 try{const body=await req.json();password=typeof body?.password==='string'?body.password:''}catch{return NextResponse.json({error:'Invalid JSON'},{status:400})}
 if(!checkPassword(password))return NextResponse.json({error:'Wrong password.'},{status:401});
 const res=NextResponse.json({ok:true});
 res.cookies.set(ADMIN_COOKIE,createToken(),cookieOptions(isHttps(req)));
 return res;
}
