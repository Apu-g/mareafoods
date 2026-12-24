import type {Metadata} from 'next';
import {cache} from 'react';
import {notFound} from 'next/navigation';
import Link from 'next/link';
import {ArrowLeft,ArrowUpRight,Snowflake} from 'lucide-react';
import {getProducts} from '@/lib/products-server';
import {AddButton,AskProductButton} from '@/components/Cart';
import {supplyType} from '@/components/shop-inquiry';
import ProductImage from '@/components/ProductImage';
import ProductCard from '@/components/ProductCard';
import {formatPrice} from '@/lib/catalog';
export const dynamic='force-dynamic';
const catalog=cache(getProducts);
export async function generateMetadata({params}:{params:Promise<{id:string}>}):Promise<Metadata>{const {id}=await params;let products:Awaited<ReturnType<typeof catalog>>;try{products=await catalog()}catch{return {title:'Seafood catalogue'}}const p=products.find(x=>x.id===id);return p?{title:p.name,description:'Explore '+p.name+' from Marea Foods. Request current pricing, specifications and availability.'}:{title:'Product not found'}}
export default async function ProductPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 let products:Awaited<ReturnType<typeof catalog>>;
 try{products=await catalog()}catch{return <main id="main" className="market-page"><section className="market-loading"><h1>Catalogue temporarily unavailable</h1><p>Please try again shortly or contact our team for seafood details.</p><a href={'/shop/'+encodeURIComponent(id)} className="market-primary">Try again</a><Link href="/shop" className="market-secondary">Back to Sea Shop</Link></section></main>}
 const p=products.find(x=>x.id===id);if(!p)notFound();
 const type=supplyType(p.supplyType),fresh=type==='fresh';
 return <main id="main" className="market-page market-detail"><div className="market-wrap">
  <Link href={'/shop?type='+type} className="market-back"><ArrowLeft size={18}/> All seafood</Link>
  <section className="market-detail-grid">
   <div><div className="market-detail-photo"><ProductImage product={p} priority/></div><p className="market-image-note">Illustrative product photography. Actual appearance and cut may vary.</p></div>
   <div className="market-detail-copy"><p className="market-kicker">{p.categoryName}</p><h1>{p.name}</h1><p className="market-detail-price">{p.price>0?'Starting from '+formatPrice(p.price):'Price on request'}</p><p className="market-detail-description">{p.description}</p>
    <dl className="market-specs"><div><dt>Product format</dt><dd>{p.format||(fresh?'Fresh catch':'Frozen seafood')}</dd></div><div><dt>Storage</dt><dd>{fresh?'Handling confirmed with your quote':<><Snowflake size={16}/> −18°C or below</>}</dd></div><div><dt>Pack size & availability</dt><dd>Confirm with our team</dd></div></dl>
    <div className="market-detail-actions"><AddButton product={p} large/><AskProductButton product={p}/></div>
   </div>
  </section>
  <section className="market-related"><div className="market-section-heading"><div><p className="market-kicker">Discover more</p><h2>From the same collection.</h2></div><Link href={'/shop?type='+type+'&category='+encodeURIComponent(p.category)} className="market-all">View collection <ArrowUpRight size={17}/></Link></div><div className="market-grid">{products.filter(x=>x.category===p.category&&x.id!==p.id&&supplyType(x.supplyType)===type).slice(0,3).map((x,i)=><ProductCard key={x.id} product={x} index={i}/>)}</div></section>
 </div></main>
}
