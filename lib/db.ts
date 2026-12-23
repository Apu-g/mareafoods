import 'server-only';
import {Pool, type QueryResultRow} from 'pg';

const g=globalThis as typeof globalThis & {mareaPool?:Pool};
export function databaseConfigured(){return Boolean((process.env.DATABASE_URL||process.env.POSTGRES_URL||'').trim())}
export function pool(){
 const url=(process.env.DATABASE_URL||process.env.POSTGRES_URL||'').trim();
 if(!url)throw new Error('database not configured');
 if(!g.mareaPool){
  g.mareaPool=new Pool({connectionString:url,max:6,idleTimeoutMillis:20_000,connectionTimeoutMillis:4_000,ssl:url.includes('localhost')||url.includes('127.0.0.1')?undefined:{rejectUnauthorized:false}});
  g.mareaPool.on('error',()=>{});
 }
 return g.mareaPool;
}
export async function query<T extends QueryResultRow=QueryResultRow>(text:string,params?:unknown[]){
 const res=await pool().query<T>(text,params as never);
 return res.rows;
}
