'use client';
import {useCallback,useEffect,useMemo,useRef,useState,useTransition,type CSSProperties} from 'react';
import {Search,SlidersHorizontal,X,Heart,ArrowLeft,ArrowUpRight,LayoutGrid,List,ArrowDown,RotateCcw,Snowflake,Sparkles,ShoppingBag,ChevronDown,MessageCircle,Clock3} from 'lucide-react';
import {categories as bundledCategories,type Product} from '@/lib/catalog';
import ProductCard from './ProductCard';
import ProductModal from './ProductModal';
import SeafoodImage from './SeafoodImage';
import {useCart} from './Cart';
import {FORMATS,SORT_LABELS,filterProducts} from './shop-filter';
import {supplyType as productSupplyType,type SupplyType} from './shop-inquiry';

const FEATURED_IDS=['shrimp-2','marine-3','marine-6','ready-1','shellfish-3','cephalopods-1','marine-11','freshwater-1'];
const FRESH_IDS=['shrimp-3','marine-7','marine-9','ready-3','freshwater-3','shellfish-4','marine-10','ready-5'];
const WISHLIST_KEY='marea-wishlist-v1';

const BUBBLES=[
 {x:'5%',y:'9%',s:20,d:17,delay:-2},{x:'92%',y:'7%',s:28,d:20,delay:-7},{x:'13%',y:'32%',s:13,d:13,delay:-5},{x:'87%',y:'29%',s:16,d:15,delay:-10},
 {x:'3%',y:'54%',s:32,d:23,delay:-12},{x:'95%',y:'57%',s:22,d:18,delay:-4},{x:'11%',y:'73%',s:17,d:14,delay:-8},{x:'89%',y:'81%',s:30,d:21,delay:-15},
 {x:'7%',y:'91%',s:14,d:12,delay:-1},{x:'79%',y:'93%',s:20,d:19,delay:-6},{x:'31%',y:'5%',s:11,d:11,delay:-3},{x:'67%',y:'12%',s:12,d:12,delay:-9},
 {x:'22%',y:'46%',s:9,d:10,delay:-11},{x:'74%',y:'44%',s:10,d:11,delay:-2},{x:'42%',y:'88%',s:9,d:11,delay:-13},{x:'58%',y:'24%',s:8,d:10,delay:-5},
 {x:'16%',y:'18%',s:24,d:19,delay:-14},{x:'83%',y:'17%',s:12,d:12,delay:-7},{x:'2%',y:'40%',s:15,d:16,delay:-3},{x:'97%',y:'44%',s:18,d:17,delay:-9},
 {x:'9%',y:'63%',s:26,d:22,delay:-16},{x:'91%',y:'68%',s:13,d:14,delay:-5},{x:'18%',y:'85%',s:19,d:18,delay:-11},{x:'84%',y:'88%',s:15,d:15,delay:-2},
 {x:'48%',y:'7%',s:10,d:11,delay:-4},{x:'55%',y:'72%',s:11,d:13,delay:-8}
];

const Knife=()=> <svg viewBox="0 0 120 260" role="presentation" aria-hidden="true"><defs><linearGradient id="seaBlade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f6fafc"/><stop offset=".55" stopColor="#c6d6e0"/><stop offset="1" stopColor="#8ea3b2"/></linearGradient></defs><rect x="46" y="98" width="30" height="128" rx="14" fill="#1b2a35"/><rect x="40" y="88" width="42" height="16" rx="5" fill="#cfd9df"/><path d="M30 72 Q24 30 58 14 L58 88 L30 88 Z" fill="url(#seaBlade)" stroke="#edf5fa" strokeWidth="2"/></svg>;
const Lemon=()=> <svg viewBox="0 0 100 100" role="presentation" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#f3c93c"/><circle cx="50" cy="50" r="40" fill="#fff3b0"/><g fill="#f6d34f"><path d="M50 50 L50 12 A38 38 0 0 1 78 24 Z"/><path d="M50 50 L78 24 A38 38 0 0 1 88 50 Z"/><path d="M50 50 L88 50 A38 38 0 0 1 76 78 Z"/><path d="M50 50 L76 78 A38 38 0 0 1 50 88 Z"/><path d="M50 50 L50 88 A38 38 0 0 1 24 76 Z"/><path d="M50 50 L24 76 A38 38 0 0 1 12 50 Z"/><path d="M50 50 L12 50 A38 38 0 0 1 26 22 Z"/><path d="M50 50 L26 22 A38 38 0 0 1 50 12 Z"/></g></svg>;
const Herb=()=> <svg viewBox="0 0 100 120" role="presentation" aria-hidden="true"><g fill="#2f9a5c"><path d="M50 116 C48 80 46 44 54 6 C62 40 60 80 56 116 Z"/><path d="M52 78 C36 68 24 56 18 38 C36 42 48 54 54 70 Z"/><path d="M54 56 C68 44 80 36 86 18 C70 24 58 36 52 50 Z"/><path d="M52 96 C38 90 28 82 20 68 C34 70 46 80 54 90 Z"/><path d="M54 84 C66 76 76 70 84 58 C72 60 60 70 52 80 Z"/></g></svg>;
const Fish=({className}:{className:string})=> <svg className={className} viewBox="0 0 200 70" role="presentation" aria-hidden="true"><path d="M186 35 C164 12 118 6 82 18 C62 25 46 30 34 32 L10 12 L18 34 L4 58 L34 44 C48 47 64 51 84 54 C120 61 164 56 186 35 Z" fill="currentColor"/><circle cx="157" cy="31" r="4.2" fill="#04213f"/><path d="M112 34 C120 24 134 22 144 26 M70 42 C84 50 100 52 112 50" stroke="#ffffff70" strokeWidth="2" fill="none"/></svg>;

function SeaLayer(){
 return <div className="market-sea" aria-hidden="true">
  <div className="sea-glow sea-glow-a"/><div className="sea-glow sea-glow-b"/><div className="sea-glow sea-glow-c"/>
  <div className="sea-photo sea-photo-a"><img src="/images/seafood-1.jpg" alt="" width={680} height={900} loading="lazy" decoding="async"/></div>
  <div className="sea-photo sea-photo-b"><img src="/images/seafood-2.jpg" alt="" width={1000} height={1333} loading="lazy" decoding="async"/></div>
  <div className="sea-layer">
   {BUBBLES.map((b,i)=><span key={i} className="market-bubble" style={{'--x':b.x,'--y':b.y,'--s':b.s,'--d':b.d,'--delay':b.delay} as CSSProperties}/>)}
   <Fish className="sea-fish sea-fish-a"/>
   <Fish className="sea-fish sea-fish-b"/>
   <Fish className="sea-fish sea-fish-c"/>
   <Fish className="sea-fish sea-fish-d"/>
  </div>
  <div className="sea-floor"/>
 </div>;
}

function RowDecor({tone}:{tone:string}){
 return <div className="row-decor" aria-hidden="true">
  <div className={'sea-item row-sea row-sea-1 '+tone}><img src="/images/seafood-1.jpg" alt="" width={190} height={190} loading="lazy" decoding="async"/></div>
  <div className={'sea-item row-sea row-sea-2 '+tone}><img src="/images/seafood-2.jpg" alt="" width={170} height={170} loading="lazy" decoding="async"/></div>
  <div className={'sea-item row-sea row-sea-3 '+tone}><Knife/></div>
  <div className={'sea-item row-sea row-sea-4 '+tone}><Lemon/></div>
  <div className={'sea-item row-sea row-sea-5 '+tone}><Herb/></div>
 </div>;
}

function Row({id,eyebrow,title,note,items,tone,onOpen,saved,onToggleSave}:{id:string;eyebrow:string;title:string;note?:string;items:Product[];tone?:string;onOpen:(p:Product)=>void;saved:string[];onToggleSave:(id:string)=>void}){
 if(!items.length)return null;
 return <section className={'market-row'+(tone?' market-row-'+tone:'')} aria-labelledby={'row-'+id} data-reveal>
  <RowDecor tone={tone||''}/>
  <div className="market-row-head">
   <div><p className="market-kicker">{eyebrow}</p><h3 id={'row-'+id}>{title}</h3>{note&&<p className="market-row-note">{note}</p>}</div>
   <span className="market-row-count">{items.length} picks</span>
  </div>
  <div className="market-row-grid" role="region" aria-label={title+' products'}>{items.map((p,i)=><ProductCard key={p.id} product={p} index={i} onOpen={onOpen} saved={saved.includes(p.id)} onToggleSave={()=>onToggleSave(p.id)}/>)}</div>
 </section>;
}

type CollectionItem={id:string;name:string;tagline?:string;description?:string;imageIndex?:number;count?:number};
const FALLBACK_COLLECTIONS:CollectionItem[]=bundledCategories.map((c,i)=>({id:c.id,name:c.name,tagline:c.tagline,description:c.description,imageIndex:i}));
export default function ShopGrid({products:initialProducts,collections,initialCategory,initialSupplyType='frozen',initialRequestType='any',initialInquiry=false,catalogUnavailable=false,initialProductId,onSelectionChange}:{products:Product[];collections?:CollectionItem[];initialCategory:string;initialSupplyType?:SupplyType;initialRequestType?:SupplyType|'any';initialInquiry?:boolean;catalogUnavailable?:boolean;initialProductId?:string;onSelectionChange?:(category:string,supply:SupplyType)=>void}){
 const [products,setProducts]=useState(initialProducts);
 const [categoryList,setCategoryList]=useState<CollectionItem[]>(collections??FALLBACK_COLLECTIONS);
 useEffect(()=>{if(collections)setCategoryList(collections)},[collections]);
 const [refreshError,setRefreshError]=useState(catalogUnavailable);
 const [refreshing,setRefreshing]=useState(false);
 const [mobileFiltersOpen,setMobileFiltersOpen]=useState(false);
 const {count:cartCount,open:openCart,inquire,reconcile,ready:cartReady}=useCart();
 const [selectedSupply,setSelectedSupply]=useState<SupplyType>(initialSupplyType);
 const openedInquiry=useRef(false);
 const tabRefs=useRef<(HTMLButtonElement|null)[]>([]);
 const [category,setCategory]=useState(initialCategory);
 const [query,setQuery]=useState('');
 const [formatGroup,setFormatGroup]=useState('all');
 const [sort,setSort]=useState('catalog');
 const [view,setView]=useState<'grid'|'list'>('grid');
 const [savedOnly,setSavedOnly]=useState(false);
 const [saved,setSaved]=useState<string[]>([]);
 const [savedReady,setSavedReady]=useState(false);
 const [activeId,setActiveId]=useState<string|null>(initialProductId||null);
 const active=products.find(p=>p.id===activeId&&p.active!==false&&productSupplyType(p.supplyType)===selectedSupply);
 useEffect(()=>{if(activeId&&!active)setActiveId(null)},[activeId,active]);
 const root=useRef<HTMLElement>(null);
 // Server-render category links, and refresh when an admin changes the live catalogue.
 useEffect(()=>{setCategory(initialCategory)},[initialCategory]);
 useEffect(()=>{setSelectedSupply(initialSupplyType);setFormatGroup('all')},[initialSupplyType]);
 useEffect(()=>{
  if(!initialInquiry){openedInquiry.current=false;return}
  if(!cartReady||openedInquiry.current)return;
  openedInquiry.current=true;
  inquire(initialRequestType);
  // Public shell owns navigation state; never publish filter parameters.
 },[initialInquiry,initialRequestType,cartReady,inquire]);
 useEffect(()=>{setProducts(initialProducts);setRefreshError(catalogUnavailable)},[initialProducts,catalogUnavailable]);
 const pending=useRef<AbortController|null>(null);
 const lastRefresh=useRef(0);
 const refresh=useCallback(async(force=false)=>{
  if(!force&&(document.visibilityState==='hidden'||Date.now()-lastRefresh.current<15000))return;
  if(pending.current){if(!force)return;pending.current.abort()}
  const controller=new AbortController();pending.current=controller;
  const timeout=window.setTimeout(()=>controller.abort(),10000);
  setRefreshing(true);
  try{
   const res=await fetch('/api/products',{cache:'no-store',signal:controller.signal});
   if(!res.ok)throw new Error('Catalogue unavailable');
   const data=await res.json();
   if(!Array.isArray(data.products))throw new Error('Invalid catalogue');
   if(pending.current!==controller)return;
   setProducts(data.products.filter((p:Product)=>p.active!==false));
   if(Array.isArray(data.collections))setCategoryList(data.collections);
   setRefreshError(false);lastRefresh.current=Date.now();
  }catch{
   if(pending.current===controller)setRefreshError(true);
  }finally{
   window.clearTimeout(timeout);
   if(pending.current===controller){pending.current=null;setRefreshing(false)}
  }
 },[]);
 useEffect(()=>{
  const onRefresh=()=>{void refresh()};
  const forceRefresh=()=>{void refresh(true)};
  const onStorage=(e:StorageEvent)=>{if(e.key==='marea-catalog-updated')forceRefresh()};
  let channel:BroadcastChannel|undefined;
  try{if('BroadcastChannel' in window){channel=new BroadcastChannel('marea-catalog-updated');channel.addEventListener('message',forceRefresh)}}catch{}
  window.addEventListener('focus',onRefresh);document.addEventListener('visibilitychange',onRefresh);
  window.addEventListener('storage',onStorage);
  const timer=window.setInterval(onRefresh,60000);
  if(catalogUnavailable)forceRefresh();else lastRefresh.current=Date.now();
  return ()=>{const req=pending.current;pending.current=null;req?.abort();channel?.close();window.removeEventListener('focus',onRefresh);document.removeEventListener('visibilitychange',onRefresh);window.removeEventListener('storage',onStorage);window.clearInterval(timer)};
 },[catalogUnavailable,refresh]);
 const openProduct=useCallback((p:Product)=>setActiveId(p.id),[]);
 const closeProduct=useCallback(()=>setActiveId(null),[]);

 // Saved items live in localStorage so they survive visits.
 useEffect(()=>{
  try{const raw=JSON.parse(localStorage.getItem(WISHLIST_KEY)||'[]');if(Array.isArray(raw))setSaved([...new Set(raw.filter((x):x is string=>typeof x==='string'))].slice(0,300))}catch{}
  setSavedReady(true);
 },[]);
 useEffect(()=>{if(savedReady)try{localStorage.setItem(WISHLIST_KEY,JSON.stringify(saved))}catch{}},[saved,savedReady]);
 const toggleSaved=useCallback((id:string)=>{setSaved(s=>s.includes(id)?s.filter(x=>x!==id):[...s,id].slice(-300))},[]);

 const allAvailable=useMemo(()=>products.filter(p=>p.active!==false),[products]);
 useEffect(()=>{if(cartReady&&!refreshError)reconcile(allAvailable)},[cartReady,refreshError,allAvailable,reconcile]);
 const available=useMemo(()=>allAvailable.filter(p=>productSupplyType(p.supplyType)===selectedSupply),[allAvailable,selectedSupply]);
 const supplyCounts=useMemo(()=>({fresh:allAvailable.filter(p=>productSupplyType(p.supplyType)==='fresh').length,frozen:allAvailable.filter(p=>productSupplyType(p.supplyType)==='frozen').length}),[allAvailable]);
 const visibleSaved=useMemo(()=>{const ids=new Set(available.map(p=>p.id));return saved.filter(id=>ids.has(id))},[saved,available]);
 const displayed=useMemo(()=>filterProducts(available,{category,query,formatGroup,sort,savedOnly,saved}),[available,category,query,formatGroup,sort,savedOnly,saved]);
 const rows=useMemo(()=>{
  const pick=(ids:string[])=>ids.map((id:string)=>available.find(p=>p.id===id)).filter((p):p is Product=>Boolean(p));
  const featured=pick(FEATURED_IDS),fresh=pick(FRESH_IDS);
  const used=new Set([...featured,...fresh].map(p=>p.id));
  return {featured,fresh,popular:available.filter(p=>!used.has(p.id))};
 },[available]);
 const categoryCounts=useMemo(()=>available.reduce<Record<string,number>>((counts,p)=>{counts[p.category]=(counts[p.category]||0)+1;return counts},{}),[available]);
 const activeCollection=categoryList.find(c=>c.id===category);
 const inCollectionPage=category!=='all';
 const searching=Boolean(query.trim());
 const browse=selectedSupply==='frozen'&&!searching&&category==='all'&&formatGroup==='all'&&sort==='catalog'&&view==='grid'&&!savedOnly;
 const dirty=category!=='all'||searching||formatGroup!=='all'||sort!=='catalog'||view!=='grid'||savedOnly;
 const resetAll=()=>{setCategory('all');setQuery('');setFormatGroup('all');setSort('catalog');setView('grid');setSavedOnly(false);setMobileFiltersOpen(false);window.scrollTo({top:0,behavior:'smooth'})};
 const openCollection=(id:string)=>{setCategory(id);setSavedOnly(false);setMobileFiltersOpen(false);window.scrollTo({top:0,behavior:'smooth'})};
 // Frozen and Fresh are separate catalogues; switch them directly in a React
 // transition so filters and results stay responsive with no opaque overlay.
 const [,startSupplySwitch]=useTransition();
 const switchSupply=(next:SupplyType)=>{
  if(next===selectedSupply)return;
  startSupplySwitch(()=>{setSelectedSupply(next);resetAll();setActiveId(null)});
 };

 useEffect(()=>{onSelectionChange?.(category,selectedSupply)},[category,selectedSupply,onSelectionChange]);

 // Grouped fade-in on scroll. Only enabled after JS starts, so content stays visible without it.
 useEffect(()=>{
  const el=root.current;if(!el)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.motionOptIn!=='true';
  const targets=Array.from(el.querySelectorAll<HTMLElement>('[data-reveal]'));
  if(reduced||!('IntersectionObserver' in window)){targets.forEach(t=>t.classList.add('is-inview'));return}
  el.classList.add('reveal-ready');
  const io=new IntersectionObserver(entries=>{
   for(const entry of entries){if(entry.isIntersecting){entry.target.classList.add('is-inview');io.unobserve(entry.target)}}
  },{threshold:.08,rootMargin:'0px 0px -6% 0px'});
  targets.forEach(t=>io.observe(t));
  return ()=>io.disconnect();
 },[browse,available.length,category,formatGroup,sort,view,savedOnly,selectedSupply]);

 // Pause the ambient sea layer while the catalogue is off screen.
 useEffect(()=>{
  const el=root.current;if(!el)return;
  if(!('IntersectionObserver' in window))return;
  const io=new IntersectionObserver(entries=>{el.dataset.seaPaused=String(!entries[0].isIntersecting)}, {rootMargin:'120px 0px'});
  io.observe(el);
  let raf=0;
  const onScroll=()=>{
   if(raf||el.dataset.seaPaused==='true'||matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.motionOptIn!=='true')return;
   raf=requestAnimationFrame(()=>{raf=0;const r=el.getBoundingClientRect();const y=Math.max(-140,Math.min(140,-r.top*.055));el.style.setProperty('--sea-y',y.toFixed(1)+'px')});
  };
  addEventListener('scroll',onScroll,{passive:true});
  return ()=>{io.disconnect();removeEventListener('scroll',onScroll);if(raf)cancelAnimationFrame(raf)};
 },[]);

 return <section id="collection" className="market-catalog" ref={root}>
  <SeaLayer/>
  <div className="market-wrap market-catalog-wrap">
   {!inCollectionPage&&<div className="market-section-heading market-catalog-heading" data-reveal>
    <div><p className="market-kicker">The Marea sea market</p><h2>Find your favourite catch.</h2></div>
    <p>Browse our frozen seafood range or request the fresh catch you need. Pricing and availability are confirmed by our team.</p>
   </div>}

   {!inCollectionPage&&<div className="market-type-switch" role="tablist" aria-label="Seafood type">
    {(['frozen','fresh'] as const).map((type,i)=><button key={type} type="button" role="tab" ref={el=>{tabRefs.current[i]=el}} id={'market-type-'+type} aria-selected={selectedSupply===type} aria-label={type==='frozen'?'Frozen Seafood':'Fresh Catch Seafood'} aria-controls="market-type-panel" tabIndex={selectedSupply===type?0:-1} onClick={()=>switchSupply(type)} onKeyDown={e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const index=e.key==='Home'?0:e.key==='End'?1:1-i;const next=index===0?'frozen':'fresh';switchSupply(next);tabRefs.current[index]?.focus()}}}><span className="market-type-icon">{type==='frozen'?<Snowflake size={23}/>:<Sparkles size={23}/>}</span><span><strong>{type==='frozen'?'Frozen Seafood':'Fresh Catch Seafood'}</strong><small>{type==='frozen'?'IQF · Block frozen':'Sourced to your request'}</small></span><b aria-hidden="true">{supplyCounts[type]}</b></button>)}
   </div>}
   <div id="market-type-panel" role="tabpanel" aria-labelledby={'market-type-'+selectedSupply}>
    {!inCollectionPage&&<div className="market-procurement"><Clock3 size={21}/><div><strong>One-day advance procurement</strong><p>Please contact us at least one day in advance. Our team will confirm the catch, availability, pricing and delivery.</p></div><button type="button" className="market-primary" onClick={()=>inquire(selectedSupply)}><MessageCircle size={18}/> Request availability &amp; pricing <ArrowUpRight size={16}/></button></div>}
   <div className="market-filterbar" role="search" aria-label="Filter seafood" data-expanded={mobileFiltersOpen}>
    <div className="market-filterbar-row">
     <label className="market-filter-field market-filter-search">
      <Search size={19}/>
      <input aria-label="Search seafood" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search fish, prawns, squid…"/>
      {query&&<button type="button" aria-label="Clear search" onClick={()=>setQuery('')}><X size={17}/></button>}
     </label>
     <button type="button" className="market-mobile-filters" aria-expanded={mobileFiltersOpen} aria-controls="market-filter-options" onClick={()=>setMobileFiltersOpen(v=>!v)}><SlidersHorizontal size={18}/> Filters <ChevronDown size={14}/></button>
     <div className="market-filter-options" id="market-filter-options">
     <label className="market-filter-field">
      <span>Collection</span>
      <select aria-label="Filter by collection" value={category} onChange={e=>{const val=e.target.value;if(val==='all')resetAll();else openCollection(val)}}>
       <option value="all">All collections</option>
       {categoryList.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
     </label>
     {selectedSupply==='frozen'&&<label className="market-filter-field">
      <span>Format</span>
      <select aria-label="Filter by format" value={formatGroup} onChange={e=>setFormatGroup(e.target.value)}>
       {FORMATS.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}
      </select>
     </label>}
     <div className="market-filter-field market-filter-sort">
      <span><SlidersHorizontal size={14}/> Sort</span>
      <select aria-label="Sort products" value={sort} onChange={e=>setSort(e.target.value)}>
       <option value="catalog">Featured</option><option value="price-asc">Price: starting low</option><option value="price-desc">Price: high to low</option><option value="az">Name A–Z</option><option value="za">Name Z–A</option><option value="category">By collection</option>
      </select>
     </div>
     </div>
     <button type="button" className="market-filter-saved" aria-pressed={savedOnly} aria-label={'Show saved seafood, '+visibleSaved.length+' saved'} onClick={()=>setSavedOnly(v=>!v)}>
      <Heart size={17} fill={savedOnly?'currentColor':'none'}/> <span>Saved</span> <b>{visibleSaved.length}</b>
     </button>
     <div className="market-view" aria-label="Product layout">
      <button type="button" aria-label="Grid view" aria-pressed={view==='grid'} onClick={()=>setView('grid')}><LayoutGrid size={18}/></button>
      <button type="button" aria-label="List view" aria-pressed={view==='list'} onClick={()=>setView('list')}><List size={20}/></button>
     </div>
     <button type="button" className="market-filter-basket" aria-label={'Open seafood quote basket, '+cartCount+' products'} onClick={openCart}><ShoppingBag size={18}/><span>Basket</span><b>{cartCount}</b></button>
     {dirty&&<button type="button" className="market-filter-reset" aria-label="Reset all" onClick={resetAll}><RotateCcw size={15}/><span>Reset all</span></button>}
    </div>
   </div>

   {refreshError&&<div className="market-catalog-status" role="status"><div><strong>{available.length?'Could not refresh the catalogue':'The catalogue is temporarily unavailable'}</strong><p>{available.length?'These are the last loaded products. Please confirm current availability with our team.':'Please try again in a moment or contact our team for seafood availability.'}</p></div><button type="button" className="market-primary" disabled={refreshing} onClick={()=>void refresh(true)}>{refreshing?'Refreshing…':'Try again'}</button></div>}
   {inCollectionPage&&activeCollection&&<div className="market-collection-hero">
    <div className="market-collection-hero-top">
     <button type="button" className="market-back-btn" onClick={resetAll}><ArrowLeft size={16}/> Back to Sea Shop</button>
     <nav className="market-collection-crumb" aria-label="Collection breadcrumb">
      <button type="button" onClick={resetAll}>Sea Shop</button>
      <span aria-hidden="true">/</span>
      <span>{activeCollection.name}</span>
     </nav>
    </div>
    <div className="market-collection-hero-body">
     <div className="market-collection-hero-media" aria-hidden="true">
      <SeafoodImage index={activeCollection.imageIndex??Math.max(0,categoryList.findIndex(c=>c.id===activeCollection.id))} label=""/>
     </div>
     <div className="market-collection-hero-copy">
      <p className="market-kicker">Collection · {selectedSupply==='fresh'?'Fresh Catch':'Frozen Range'}</p>
      <h1>{activeCollection.name}</h1>
      {activeCollection.tagline&&<p className="market-collection-hero-tagline">{activeCollection.tagline}</p>}
      {activeCollection.description&&<p className="market-collection-hero-desc">{activeCollection.description}</p>}
      <div className="market-collection-hero-meta">
       <span>{displayed.length} {displayed.length===1?'item':'items'} in {activeCollection.name}</span>
       <span>Cold chain −18°C / Advance fresh</span>
      </div>
     </div>
    </div>
    <div className="market-collection-pills" role="navigation" aria-label="Switch collection">
     <button type="button" className="market-collection-pill" onClick={resetAll}>All Collections</button>
     {categoryList.map(c=><button key={c.id} type="button" className="market-collection-pill" aria-current={c.id===category?'page':undefined} onClick={()=>openCollection(c.id)}>{c.name} <b>{categoryCounts[c.id]||0}</b></button>)}
    </div>
   </div>}
   <div className="market-results" id="products">
    {!inCollectionPage&&categoryList.length>0&&<div className="market-collections" aria-label="Product categories" data-reveal>
     {categoryList.map((c,i)=><button className="market-collection" key={c.id} aria-pressed={category===c.id} aria-label={'Open '+c.name+' collection'} onClick={()=>openCollection(c.id)}>
      <div className="market-collection-photo" aria-hidden="true"><SeafoodImage index={c.imageIndex??i} label=""/><span><ArrowUpRight size={17}/></span></div>
      <span className="market-collection-name">{c.name}</span><span className="market-collection-count">{categoryCounts[c.id]||0} products</span>
     </button>)}
    </div>}

    {!inCollectionPage&&<>
     <div className="market-results-heading" data-reveal>
      <div><p className="market-kicker">{savedOnly?'Saved for later':'The full catalogue'}</p><h2>{savedOnly?'Your saved seafood':(selectedSupply==='fresh'?'Fresh catch':'All frozen seafood')}</h2></div>
      <div className="market-results-tools">
       <button className="market-all" aria-pressed={category==='all'} onClick={resetAll}>All seafood <ArrowUpRight size={16}/></button>
      </div>
     </div>
     <div className="market-active-filters" aria-live="polite">
      {formatGroup!=='all'&&<span className="market-filter-chip"><b>{FORMATS.find(f=>f.id===formatGroup)?.label||formatGroup}</b><button type="button" onClick={()=>setFormatGroup('all')} aria-label="Clear format filter">×</button></span>}
      {searching&&<span className="market-filter-chip"><b>"{query.trim()}"</b><button type="button" onClick={()=>setQuery('')} aria-label="Remove search filter">×</button></span>}
      {savedOnly&&<span className="market-filter-chip"><b>Saved only</b><button type="button" onClick={()=>setSavedOnly(false)} aria-label="Clear saved filter">×</button></span>}
      {sort!=='catalog'&&<span className="market-filter-chip"><b>Sort: {SORT_LABELS[sort]||sort}</b><button type="button" onClick={()=>setSort('catalog')} aria-label="Clear sort">×</button></span>}
      {(formatGroup!=='all'||searching||savedOnly||sort!=='catalog')?null:<span className="market-filter-chip empty">No active filters</span>}
     </div>
    </>}
    <div className="market-result-line"><span aria-live="polite">{browse?available.length:displayed.length} products</span><span>{selectedSupply==='fresh'?<Sparkles size={13}/>:<Snowflake size={13}/>} {selectedSupply==='fresh'?'Fresh catch · Availability and pricing on request':'Frozen at −18°C or below · Pricing on request'}</span></div>

    {!available.length? <div className="market-empty">{selectedSupply==='fresh'?<Sparkles size={34}/>:<Snowflake size={34}/>}<h3>{refreshError?'Catalogue unavailable':selectedSupply==='fresh'?'Fresh catch, sourced for you':'No seafood listed right now'}</h3><p>{refreshError?'Try refreshing the catalogue above, or submit a custom enquiry.':selectedSupply==='fresh'?'No fresh catch is currently listed online. Tell us the species, quantity and delivery date you need. We will confirm availability and pricing with at least one day’s advance notice.':'Please check back soon or send us your seafood requirements.'}</p><button type="button" className="market-primary" onClick={()=>inquire(selectedSupply)}>Request a custom quote <ArrowUpRight size={17}/></button></div>:browse
     ?<div className="market-rows">
       <Row id="deals" eyebrow="This week's picks" title="Today's sea market deals" note="Popular cuts and value packs chosen by our team." items={rows.featured} tone="deals" onOpen={openProduct} saved={saved} onToggleSave={toggleSaved}/>
       <div className="market-promo" data-reveal>
        <div className="market-promo-copy"><p className="market-kicker">Cook it together</p><h3>From our kitchen to yours.</h3><p>Ask for cut sizes, recipe ideas or a mix of products for your menu. Our team replies with availability and a quote.</p></div>
        <button type="button" className="market-promo-btn" onClick={()=>inquire(selectedSupply)}><Sparkles size={17}/> Request a custom quote <ArrowUpRight size={16}/></button>
        <div className="market-promo-decor" aria-hidden="true"><span className="sea-item sea-knife"><Knife/></span><span className="sea-item sea-lemon"><Lemon/></span><span className="sea-item sea-herb"><Herb/></span></div>
       </div>
       <Row id="new" eyebrow="Just landed" title="New in the cold room" note="Fresh additions to the Marea range." items={rows.fresh} tone="new" onOpen={openProduct} saved={saved} onToggleSave={toggleSaved}/>
       <Row id="popular" eyebrow="Loved by kitchens" title="Popular right now" note="The seafood our customers ask for most." items={rows.popular} tone="popular" onOpen={openProduct} saved={saved} onToggleSave={toggleSaved}/>
      </div>
     :displayed.length
      ?<div className="market-grid" data-view={view}>{displayed.map((p,i)=><ProductCard product={p} key={p.id} index={i} onOpen={openProduct} saved={saved.includes(p.id)} onToggleSave={()=>toggleSaved(p.id)}/>)}</div>
      :<div className="market-empty">
        {savedOnly?<Heart size={34}/>:<Search size={33}/>}
        <h3>{savedOnly&&visibleSaved.length===0?'No saved seafood yet':'No matching seafood'}</h3>
        <p>{savedOnly&&visibleSaved.length===0?'Tap the heart on any product to keep it here for your next visit.':'Try another search or choose a different collection.'}</p>
        <button type="button" className="market-primary" onClick={resetAll}>{savedOnly?'Browse all products':'Show all products'} <ArrowDown size={17}/></button><button type="button" className="market-secondary market-empty-inquire" onClick={()=>inquire(selectedSupply)}>Request a custom quote <ArrowUpRight size={16}/></button>
       </div>}
    <p className="market-image-note">Product imagery is illustrative, not a representation of current stock. Ask the Marea team to confirm specifications, pack size, availability and pricing.</p>
   </div>
   </div>
  </div>
  {active&&<ProductModal product={active} onClose={closeProduct} saved={saved.includes(active.id)} onToggleSave={()=>toggleSaved(active.id)}/>}
 </section>;
}
