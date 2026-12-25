import LegacyPublicRoute from '@/components/LegacyPublicRoute';
export default async function ProductPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;return <LegacyPublicRoute target={'/shop/'+encodeURIComponent(id)}/>;
}
