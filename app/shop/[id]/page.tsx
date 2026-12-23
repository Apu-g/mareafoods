import type {Metadata} from 'next';
import {cache} from 'react';
import {notFound} from 'next/navigation';
import Link from 'next/link';
import {ArrowLeft,ArrowUpRight,Snowflake,MessageCircle} from 'lucide-react';
import {getProducts} from '@/lib/products-server';
import {AddButton} from '@/components/Cart';
import ProductImage from '@/components/ProductImage';
import ProductCard from '@/components/ProductCard';
import {WHATSAPP,formatPrice} from '@/lib/catalog';
export const dynamic='force-dynamic';
const catalog=cache(getProducts);
export async function generateMetadata({params}:{params:Promise<{id:string}>}):Promise<Metadata>{const {id}=await params;const p=(await catalog()).find(x=>x.id===id);return p?{title:p.name,description:'Explore '+p.name+' from Marea Foods. Request current pricing, specifications and availability.'}:{title:'Product not found'}}
export default async function ProductPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;const products=await catalog(),p=products.find(x=>x.id===id);if(!p)notFound();
 return <main id="main" className="market-page market-detail"><div className="market-wrap">
  <Link href="/shop" className="market-back"><ArrowLeft size={18}/> All seafood</Link>
  <section className="market-detail-grid">
   <div><div className="market-detail-photo"><ProductImage product={p} priority/></div><p className="market-image-note">Illustrative product photography. Actual appearance and cut may vary.</p></div>
   <div className="market-detail-copy"><p className="market-kicker">{p.categoryName}</p><h1>{p.name}</h1><p className="market-detail-price">{p.price>0?'Starting from '+formatPrice(p.price):'Price on request'}</p><p className="market-detail-description">{p.description}</p>
    <dl className="market-specs"><div><dt>Product format</dt><dd>{p.format}</dd></div><div><dt>Storage</dt><dd><Snowflake size={16}/> −18°C or below</dd></div><div><dt>Pack size & availability</dt><dd>Confirm with our team</dd></div></dl>
    <div className="market-detail-actions"><AddButton product={p} large/><a href={'https://wa.me/'+WHATSAPP+'?text='+encodeURIComponent('Hello Marea Foods, I would like details about '+p.name)} className="market-secondary" target="_blank" rel="noreferrer"><MessageCircle size={18}/> Ask about this product</a></div>
   </div>
  </section>
  <section className="market-related"><div className="market-section-heading"><div><p className="market-kicker">Discover more</p><h2>From the same collection.</h2></div><Link href={'/shop?category='+p.category} className="market-all">View collection <ArrowUpRight size={17}/></Link></div><div className="market-grid">{products.filter(x=>x.category===p.category&&x.id!==p.id).slice(0,3).map((x,i)=><ProductCard key={x.id} product={x} index={i}/>)}</div></section>
 </div></main>
}
