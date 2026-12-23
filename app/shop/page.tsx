import type {Metadata} from 'next';
import {Download,ArrowDown,ArrowRight,Snowflake} from 'lucide-react';
import ShopGrid from '@/components/ShopGrid';
import WaterArt from '@/components/WaterArt';
import {getProductsFresh,categories} from '@/lib/products-server';
export const metadata:Metadata={title:'Shop premium seafood'};
export const revalidate=300;
export default async function Shop(){
 const products=await getProductsFresh();
 const category='all';
 return <main id="main" className="market-page">
  <section className="market-hero">
   <div className="market-hero-sea" aria-hidden="true"><span/><span/><span/><span/><span/><span/></div>
   <div className="market-hero-float" aria-hidden="true">
    <div className="hero-float hero-float-1"><img src="/images/products/shellfish-3.webp" alt="" width={220} height={220} loading="lazy" decoding="async"/></div>
    <div className="hero-float hero-float-2"><img src="/images/products/shrimp-2.webp" alt="" width={180} height={180} loading="lazy" decoding="async"/></div>
    <div className="hero-float hero-float-3"><img src="/images/products/cephalopods-1.webp" alt="" width={180} height={180} loading="lazy" decoding="async"/></div>
   </div>
   <div className="market-wrap market-hero-inner">
    <div className="market-hero-copy">
     <nav className="market-crumb" aria-label="Breadcrumb"><a href="/">Home</a><ArrowRight size={13}/><span>Seafood collection</span></nav>
     <p className="market-kicker">The Marea sea market</p>
     <h1>Premium seafood.<br/><em>More possibilities.</em></h1>
     <p className="market-intro">Freshly frozen fish, prawns, shellfish and ready-to-cook favourites — picked at the source and kept cold all the way to your kitchen.</p>
     <div className="market-hero-actions"><a className="market-primary" href="#products">Shop the catch <ArrowDown size={19}/></a><a className="market-download" href="/catalog.pdf" download><Download size={17}/> Download catalogue</a></div>
     <div className="market-hero-meta"><span><Snowflake size={17}/> Premium frozen seafood</span><span>{products.length} products</span><span>{categories.length} collections</span></div>
    </div>
    <div className="market-hero-card">
     <WaterArt className="market-hero-photo" src="/images/seafood-1.jpg" alt="Premium seafood selection from Marea" waterline={0.6} strength={0.85} priority/>
     <div className="market-hero-card-row">
      <div><small>Cold chain</small><strong>−18°C</strong></div>
      <div><small>Order type</small><strong>Quote basket</strong></div>
      <div><small>Formats</small><strong>IQF · Block</strong></div>
     </div>
    </div>
   </div>
  </section>
  <ShopGrid products={products} initialCategory={category}/>
 </main>
}
