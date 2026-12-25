import LegacyPublicRoute from '@/components/LegacyPublicRoute';
export default async function Shop({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const incoming=await searchParams;const params=new URLSearchParams();
 for(const key of ['category','type','inquiry','basket']){const value=incoming[key];if(typeof value==='string')params.set(key,value)}
 return <LegacyPublicRoute target={'/shop'+(params.size?'?'+params.toString():'')}/>;
}
