import 'server-only';
import {createHmac,createHash,timingSafeEqual} from 'node:crypto';
import {cookies} from 'next/headers';

export const ADMIN_COOKIE='marea_admin';
const MAX_AGE=7*24*60*60;

function key(){const s=process.env.ADMIN_SESSION_SECRET||process.env.ADMIN_PASSWORD||'marea-dev-only';return createHash('sha256').update('marea-admin:'+s).digest()}
function sign(payload:string){return createHmac('sha256',key()).update(payload).digest('base64url')}
function safe(a:string,b:string){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)}

export function adminConfigured(){return Boolean(process.env.ADMIN_PASSWORD)}
export function adminSetupHint(){
 return process.env.VERCEL
  ? 'Admin is not set up yet. Add ADMIN_PASSWORD and ADMIN_SESSION_SECRET in Vercel Project Settings → Environment Variables, then redeploy.'
  : 'Admin is not set up yet. Add ADMIN_PASSWORD to .env.local and restart the server.';
}
export function checkPassword(input:string){
 const expected=process.env.ADMIN_PASSWORD||'';
 if(!expected||!input)return false;
 const a=createHash('sha256').update(input).digest('hex'),b=createHash('sha256').update(expected).digest('hex');
 return safe(a,b);
}
export function createToken(){
 const exp=Date.now()+MAX_AGE*1000;
 const payload='v1.'+exp;
 return payload+'.'+sign(payload);
}
export function verifyToken(token:string|undefined|null){
 if(!token)return false;
 const parts=token.split('.');
 if(parts.length!==3||parts[0]!=='v1')return false;
 if(!safe(sign(parts[0]+'.'+parts[1]),parts[2]))return false;
 return Number(parts[1])>Date.now();
}
export async function isAdmin(){
 const store=await cookies();
 return verifyToken(store.get(ADMIN_COOKIE)?.value);
}
export function isHttps(req:Request){
 const proto=req.headers.get('x-forwarded-proto');
 return proto?proto.split(',')[0].trim()==='https':new URL(req.url).protocol==='https:';
}
export function cookieOptions(secure=false){
 return {httpOnly:true,sameSite:'lax' as const,secure,path:'/',maxAge:MAX_AGE};
}
export function sameOrigin(req:Request){
 const origin=req.headers.get('origin');
 if(!origin)return true;
 const host=req.headers.get('x-forwarded-host')||req.headers.get('host')||new URL(req.url).host;
 try{
  const expected=new URL((isHttps(req)?'https:':'http:')+'//'+host.split(',')[0].trim());
  return new URL(origin).origin===expected.origin;
 }catch{return false}
}
