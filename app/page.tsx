import Link from 'next/link';
import {ArrowDown,ArrowRight,ArrowUpRight,Download,Snowflake,PackageCheck,Layers3,MessageCircle,Fish,ChefHat} from 'lucide-react';
import Ocean from '@/components/Ocean';
import SeafoodImage from '@/components/SeafoodImage';
import ProductCard from '@/components/ProductCard';
import {categories,getProducts} from '@/lib/products-server';
import './home-motion.css';

export const dynamic='force-dynamic';
export default async function Home(){
 const products=await getProducts().catch(()=>null),featuredIds=['shrimp-2','marine-1','shellfish-3','ready-1'];
 const featured=featuredIds.map(id=>products?.find(p=>p.id===id)).filter(p=>p!==undefined);
 return <main id="main" className="home-page">
 <Ocean/>
 <section className="hero-stage" aria-label="The Marea ocean experience">
  <div className="hero">
   <div className="hero-photo"/><div className="hero-overlay"/>
   <div className="wrap hero-content">
    <div className="hero-copy">
     <div className="hero-kicker"><span/> Frozen seafood &amp; fresh catch</div>
     <h1><span className="hero-line"><span>The ocean,</span></span>{' '}<span className="hero-line"><span>beautifully</span></span>{' '}<span className="hero-line"><em>preserved.</em></span></h1>
     <p className="hero-intro">Discover premium frozen seafood and fresh catch options, from succulent prawns to favourite coastal fish, for your kitchen or business.</p>
     <div className="hero-actions"><Link className="button gold" href="/shop">Explore the collection <ArrowRight size={20}/></Link><a className="button ghost" href="#seafood-types">Explore our seafood <ArrowDown size={18}/></a></div>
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
 <section id="seafood-types" className="home-offerings wrap immersive-section" aria-labelledby="home-types-title">
 <div className="section-head"><div><p className="eyebrow">Two ways to enjoy the ocean</p><h2 id="home-types-title">Seafood, on<br/>your terms.</h2></div><p>Choose our frozen range or enquire about fresh catch. Availability and handling details are confirmed for every order.</p></div>
 <div className="home-offering-grid">
  <article><div className="home-offering-image"><SeafoodImage index={0} label="Seafood selection on ice"/></div><div className="home-offering-body"><p className="eyebrow">IQF &amp; block frozen</p><h3>Frozen Seafood</h3><p>Discover frozen prawns, fish, shellfish and ready-to-cook favourites. Keep frozen seafood at −18°C or below.</p><Link className="button gold" href="/shop?type=frozen">Explore frozen seafood <ArrowRight size={18}/></Link></div></article>
  <article><div className="home-offering-image home-offering-fresh"/><div className="home-offering-body"><p className="eyebrow">Advance procurement</p><h3>Fresh Catch Seafood</h3><p>Allow at least one day’s advance notice for procurement. Our team will confirm sourcing, availability, packing and handling for your request.</p><div className="home-offering-links"><Link className="button gold" href="/shop?type=fresh">Explore fresh catch <ArrowRight size={18}/></Link><Link className="button outline" href="/shop?type=fresh&amp;inquiry=1">Enquire about fresh catch <ArrowRight size={18}/></Link></div></div></article>
 </div>
 </section>
 <section id="collections" className="collections wrap immersive-section">
  <div className="section-head" data-reveal="text"><div><p className="eyebrow">Explore the Marea collection</p><h2>Six ways to<br/> taste the ocean.</h2></div><p>From everyday coastal favourites to seafood made for extraordinary menus. Discover our complete range.</p></div>
  <div className="category-grid">{categories.map((c,i)=><Link href={'/shop?category='+c.id} className={'category-card category-'+i} key={c.id}><SeafoodImage index={i} label={c.name}/><div className="category-shade"/><div className="category-copy"><h3>{c.name}</h3><p>{c.tagline}</p></div><div className="category-arrow"><ArrowUpRight size={24}/></div></Link>)}</div>
  <div className="center" data-reveal="text"><Link className="button outline" href="/shop">Browse all seafood <ArrowRight size={18}/></Link></div>
 </section>
 <section id="about" className="story immersive-section"><div className="story-current"/>
  <div className="wrap story-grid">
   <div className="story-visual" data-reveal="liquid"><div className="story-image"><SeafoodImage index={0} label="Premium prawns on ice"/></div><div className="story-badge"><div className="brand-emblem" aria-label="Marea Foods"/><span>Seafood is our craft.</span></div><div className="story-orbit"/></div>
   <div className="story-copy" data-reveal="text"><p className="eyebrow">Meet Marea Foods</p><h2>Bringing the<br/> ocean closer.</h2><p className="lead">Marea Foods brings together premium IQF and block-frozen seafood, with fresh catch seafood available by advance enquiry.</p><p>Our collection spans marine and freshwater favourites, prawns, cephalopods, shellfish, and convenient value-added products. Whether you're planning a menu or sourcing for your business, discover seafood options that meet your needs.</p><div className="story-tags"><span><Fish size={20}/> Whole &amp; cut seafood</span><span><ChefHat size={20}/> Ready-to-cook options</span></div><a href="/catalog.pdf" download className="button ghost">View product catalog <Download size={18}/></a></div>
  </div>
 </section>
 <section className="featured wrap immersive-section"><div className="section-head" data-reveal="text"><div><p className="eyebrow">Discover something exceptional</p><h2>Seafood favourites.</h2></div><Link className="text-link" href="/shop">Shop all seafood <ArrowRight size={18}/></Link></div><div className="product-grid featured-grid">{featured.map(p=><ProductCard key={p.id} product={p}/>)}</div>{featured.length===0&&<p className="home-featured-empty">{products===null?"The seafood collection is temporarily unavailable. Please try the Sea Shop again in a moment.":"Explore the Sea Shop for the latest seafood availability."}</p>}</section>
 <section id="quality" className="quality-section immersive-section"><div className="wrap quality-inner"><div className="quality-heading" data-reveal="text"><p className="eyebrow">From source to your kitchen</p><h2>Handled with care.</h2><p>We confirm sourcing, preparation, storage guidance and delivery details for every order.</p></div><div className="quality-grid home-quality-grid"><article><Fish size={34}/><h3>Sourcing &amp; procurement</h3><p>Share your requirements at least one day in advance. We confirm availability and format before proceeding.</p></article><article><PackageCheck size={34}/><h3>Preparation &amp; packing</h3><p>We confirm your requested seafood format and packing details.</p></article><article><Snowflake size={34}/><h3>Storage &amp; handling</h3><p>Keep frozen seafood at −18°C or below. Fresh catch guidance is confirmed for the order.</p></article><article><Layers3 size={34}/><h3>Temperature-handled delivery</h3><p>We discuss temperature-handling needs, delivery arrangements and timing before confirming your order.</p></article></div></div></section>
 <section className="contact-cta immersive-section"><div className="wrap cta-inner" data-reveal="text"><div><p className="eyebrow">Let's talk seafood</p><h2>Your next great<br/> seafood menu awaits.</h2><p>Request availability, product specifications and a personalised quote from Marea Foods.</p></div><div className="cta-buttons"><Link href="/shop?inquiry=1" className="button gold">Send an enquiry <ArrowRight size={19}/></Link><Link href="/shop" className="button outline"><MessageCircle size={19}/> Build your basket</Link></div></div></section>
 </main>
}
