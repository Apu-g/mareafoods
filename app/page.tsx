import Link from 'next/link';
import {ArrowDown,ArrowRight,ArrowUpRight,Download,Snowflake,PackageCheck,Layers3,MessageCircle,Fish,ChefHat} from 'lucide-react';
import Ocean from '@/components/Ocean';
import SeafoodImage from '@/components/SeafoodImage';
import ProductCard from '@/components/ProductCard';
import {categories,getProducts} from '@/lib/products-server';
import './home-motion.css';

export const dynamic='force-dynamic';
export default async function Home(){
 const products=await getProducts(),featuredIds=['shrimp-2','marine-1','shellfish-3','ready-1'];
 const featured=featuredIds.map(id=>products.find(p=>p.id===id)).filter(p=>p!==undefined);
 return <main id="main" className="home-page">
 <Ocean/>
 <section className="hero-stage" aria-label="The Marea ocean experience">
  <div className="hero">
   <div className="hero-photo"/><div className="hero-overlay"/>
   <div className="wrap hero-content">
    <div className="hero-copy">
     <div className="hero-kicker"><span/> India's premium frozen seafood</div>
     <h1><span className="hero-line"><span>The ocean,</span></span>{' '}<span className="hero-line"><span>beautifully</span></span>{' '}<span className="hero-line"><em>preserved.</em></span></h1>
     <p className="hero-intro">Discover a carefully curated world of frozen seafood. From the finest prawns to ocean-fresh favourites and ready-to-cook delights.</p>
     <div className="hero-actions"><Link className="button gold" href="/shop">Explore the collection <ArrowRight size={20}/></Link><a className="button ghost" href="#about">Discover Marea <ArrowDown size={18}/></a></div>
    </div>
    <div className="dive-caption">
     <p className="dive-brand">MAREA FOODS</p>
     <h2>Ocean to table.<br/><em>Discover more.</em></h2>
     <a className="button gold" href="#collections">Dive into the collection <ArrowDown size={19}/></a>
    </div>
    <div className="hero-caption"><span className="caption-line"/> Made for the love of seafood.</div>
   </div>
   <div className="hero-bottom"><span><Snowflake size={16}/> IQF &amp; block frozen</span><a href="#collections" aria-label="Scroll to collections" className="dive-trigger"><span className="dive-track"><i/></span><span>Scroll to dive</span><ArrowDown size={19}/></a><span>−18°C or below</span></div>
   <div className="wave-mask"/>
  </div>
 </section>
 <section id="collections" className="collections wrap immersive-section">
  <div className="section-head" data-reveal="text"><div><p className="eyebrow">Explore the Marea collection</p><h2>Six ways to<br/> taste the ocean.</h2></div><p>From everyday coastal favourites to seafood made for extraordinary menus. Discover our complete range.</p></div>
  <div className="category-grid">{categories.map((c,i)=><Link href={'/shop?category='+c.id} className={'category-card category-'+i} key={c.id}><SeafoodImage index={i} label={c.name}/><div className="category-shade"/><div className="category-copy"><span>{products.filter(p=>p.category===c.id).length} products</span><h3>{c.name}</h3><p>{c.tagline}</p></div><div className="category-arrow"><ArrowUpRight size={24}/></div></Link>)}</div>
  <div className="center" data-reveal="text"><Link className="button outline" href="/shop">Browse all seafood <ArrowRight size={18}/></Link></div>
 </section>
 <section id="about" className="story immersive-section"><div className="story-current"/>
  <div className="wrap story-grid">
   <div className="story-visual" data-reveal="liquid"><div className="story-image"><SeafoodImage index={0} label="Premium prawns on ice"/></div><div className="story-badge"><div className="brand-emblem" aria-label="Marea Foods"/><span>Seafood is our craft.</span></div><div className="story-orbit"/></div>
   <div className="story-copy" data-reveal="text"><p className="eyebrow">Meet Marea Foods</p><h2>Bringing the<br/> ocean closer.</h2><p className="lead">Marea Foods brings together a premium range of IQF and block-frozen seafood for the Indian market.</p><p>Our collection spans marine and freshwater favourites, prawns, cephalopods, shellfish, and convenient value-added products. Whether you're planning a menu or sourcing for your business, discover seafood options that meet your needs.</p><div className="story-tags"><span><Fish size={20}/> Whole &amp; cut seafood</span><span><ChefHat size={20}/> Ready-to-cook options</span></div><a href="/catalog.pdf" download className="button ghost">View product catalog <Download size={18}/></a></div>
  </div>
 </section>
 <section className="featured wrap immersive-section"><div className="section-head" data-reveal="text"><div><p className="eyebrow">Discover something exceptional</p><h2>Seafood favourites.</h2></div><Link className="text-link" href="/shop">Shop all seafood <ArrowRight size={18}/></Link></div><div className="product-grid featured-grid">{featured.map(p=><ProductCard key={p.id} product={p}/>)}</div></section>
 <section id="quality" className="quality-section immersive-section"><div className="wrap quality-inner"><div className="quality-heading" data-reveal="text"><p className="eyebrow">From ocean to kitchen</p><h2>Quality, kept cold.</h2><p>Premium frozen formats and clear storage guidance for confident seafood sourcing.</p></div><div className="quality-grid"><article><Snowflake size={36}/><h3>Frozen at its best</h3><p>Explore individually quick-frozen and block-frozen options. Confirm the exact format for your selected product.</p></article><article><PackageCheck size={36}/><h3>Cold-chain storage</h3><p>Keep frozen seafood stored at −18°C or below as indicated in our catalog.</p></article><article><Layers3 size={36}/><h3>Options for your kitchen</h3><p>Choose across six seafood categories, including value-added and ready-to-cook products.</p></article></div></div></section>
 <section className="contact-cta immersive-section"><div className="wrap cta-inner" data-reveal="text"><div><p className="eyebrow">Let's talk seafood</p><h2>Your next great<br/> seafood menu awaits.</h2><p>Request availability, product specifications and a personalised quote from Marea Foods.</p></div><div className="cta-buttons"><Link href="/shop" className="button gold">Build your basket <ArrowRight size={19}/></Link><a href="https://wa.me/918792668343" target="_blank" rel="noreferrer" className="button outline"><MessageCircle size={19}/> Chat with Marea</a></div></div></section>
 </main>
}
