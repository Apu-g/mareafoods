import 'server-only';
import {Pool, type QueryResultRow} from 'pg';

const g=globalThis as typeof globalThis & {mareaPool?:Pool};
export function databaseConfigured(){return Boolean((process.env.DATABASE_URL||process.env.POSTGRES_URL||'').trim())}
export function pool(){
 const url=(process.env.DATABASE_URL||process.env.POSTGRES_URL||'').trim();
 if(!url)throw new Error('database not configured');
 if(!g.mareaPool){
  g.mareaPool=new Pool({connectionString:url,max:6,idleTimeoutMillis:20_000,connectionTimeoutMillis:4_000,statement_timeout:7_000,query_timeout:9_000,ssl:url.includes('localhost')||url.includes('127.0.0.1')?undefined:{rejectUnauthorized:false}});
  g.mareaPool.on('error',()=>{});
 }
 return g.mareaPool;
}
export async function query<T extends QueryResultRow=QueryResultRow>(text:string,params?:unknown[]){
 const res=await pool().query<T>(text,params as never);
 return res.rows;
}


// PostgreSQL undefined-column/table codes; report safe upgrade instructions
// to admins without returning driver messages, SQL, credentials or PII.
export function needsDatabaseMigration(error:unknown):boolean{
 if(!error||typeof error!=='object'||!('code' in error))return false;
 return error.code==='42703'||error.code==='42P01';
}
