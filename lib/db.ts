import 'server-only';
import { MongoClient, type Db } from 'mongodb';
const g=globalThis as typeof globalThis & {mareaMongo?:Promise<MongoClient>};
export function mongoConfigured(){return Boolean(process.env.MONGODB_URI?.trim())}
export async function database():Promise<Db>{
 const uri=process.env.MONGODB_URI?.trim();
 if(!uri)throw new Error('database not configured');
 if(!g.mareaMongo){
  const client=new MongoClient(uri,{serverSelectionTimeoutMS:900,connectTimeoutMS:900,maxPoolSize:10});
  g.mareaMongo=client.connect().catch(async error=>{delete g.mareaMongo;await client.close().catch(()=>{});throw error});
 }
 return (await g.mareaMongo).db(process.env.MONGODB_DB||'marea_foods');
}
