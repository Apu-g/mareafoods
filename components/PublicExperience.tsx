'use client';
import {useEffect,useLayoutEffect,useRef,useState,useCallback,useMemo,startTransition} from 'react';
import {addTransitionType} from 'react';
import {ViewTransition} from 'react';
import dynamic from 'next/dynamic';
import {usePathname,useRouter} from 'next/navigation';
import Header from './Header';
import Footer from './Footer';
import MotionPill from './MotionPill';
import {useCart} from './Cart';
import {categories,type Product} from '@/lib/catalog';
import {initHomeEffects} from './text-effects/home-effects';
import {cancelLiquidDrag,liquidMotionAllowed,LIQUID_DURATION,playLiquidDrag} from './liquid-drag';

const MarketView=dynamic(()=>import('./MarketView'),{ssr:false});
type View={view:'home'|'shop';category:string;supply:'fresh'|'frozen';requestType:'fresh'|'frozen'|'any';inquiry?:boolean;basket?:boolean;anchor?:string;productId?:string};
const HOME:View={view:'home',category:'all',supply:'frozen',requestType:'any'};
const TO_SHOP='marea-to-shop',TO_HOME='marea-to-home';

function parseRoute(isShop:boolean,search:string):View{
 if(!isShop){
  const hash=typeof window==='undefined'?'':window.location.hash.slice(1);
  return {...HOME,anchor:hash||undefined};
 }
 const params=new URLSearchParams(search);
 const type=params.get('type'),category=params.get('category')||'all';
 const productId=params.get('product')||undefined;
 return {view:'shop',supply:type==='fresh'?'fresh':'frozen',requestType:type==='fresh'||type==='frozen'?type:'any',
  category:categories.some(c=>c.id===category)?category:'all',inquiry:params.get('inquiry')==='1',
  basket:params.get('basket')==='open',anchor:params.get('anchor')||undefined,
  productId:productId&&/^[\w-]{1,100}$/.test(productId)?productId:undefined};
}

type CollectionItem={id:string;name:string;tagline?:string;description?:string;imageIndex?:number;count?:number};
type Catalog={products:Product[];collections:CollectionItem[];unavailable:boolean};
const bundledCollections:CollectionItem[]=categories.map((c,i)=>({id:c.id,name:c.name,tagline:c.tagline,description:c.description,imageIndex:i}));
const escapeHtml=(value:string)=>value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const countWords=['Zero','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve'];

export default function PublicExperience({markup,landingCSS,landingModule}:{markup:string;landingCSS:string;landingModule:string}){
 const pathname=usePathname();
 const router=useRouter();
 const isAdmin=pathname==='/admin'||pathname.startsWith('/admin/');
 const isShop=pathname==='/shop'||pathname.startsWith('/shop/');
 const [internalView,setInternalView]=useState<'home'|'shop'|null>(null);
 const effectiveIsShop=internalView?internalView==='shop':isShop;
 const [query,setQuery]=useState('');
 const [catalog,setCatalog]=useState<Catalog|null>(null);
 const [revision,setRevision]=useState(0);
 const homeRef=useRef<HTMLDivElement>(null),marketRef=useRef<HTMLDivElement>(null);
 const catalogRef=useRef<Catalog|null>(null),fetchRef=useRef<Promise<Catalog>|null>(null),mounted=useRef(true);
 const navTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const liquidTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const viewTransitionRef=useRef<{finished:Promise<void>}|null>(null);
 const cart=useCart();
 const cartRef=useRef(cart);cartRef.current=cart;

 const route=useMemo(()=>parseRoute(effectiveIsShop,query),[effectiveIsShop,query]);
 const routeRef=useRef(route);routeRef.current=route;

 const loadCatalog=useCallback((force=false)=>{
  if(!force&&catalogRef.current&&!catalogRef.current.unavailable)return Promise.resolve(catalogRef.current);
  if(fetchRef.current)return fetchRef.current;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),10000);
  fetchRef.current=fetch('/api/products',{cache:'no-store',signal:controller.signal}).then(async res=>{
   if(!res.ok)throw new Error('Catalogue unavailable');
   const data=await res.json();if(!Array.isArray(data.products))throw new Error('Invalid catalogue');
   const collections=Array.isArray(data.collections)?data.collections as CollectionItem[]:bundledCollections;
   return {products:data.products,collections,unavailable:false} as Catalog;
  }).catch(()=>({products:[],collections:bundledCollections,unavailable:true} as Catalog)).then(data=>{
   catalogRef.current=data;if(mounted.current){setCatalog(data);setRevision(v=>v+1)}return data;
  }).finally(()=>{clearTimeout(timer);fetchRef.current=null});
  return fetchRef.current;
 },[]);

 const prefetch=useCallback(()=>{void loadCatalog();void import('./MarketView');void router.prefetch('/shop')},[loadCatalog,router]);

 // The URL (not local component state) is the single source of truth for the
 // active view, so Next.js App Router navigation and browser history always agree.
 useLayoutEffect(()=>{setQuery(window.location.search)},[pathname]);
 useEffect(()=>{
  const sync=()=>setQuery(window.location.search);
  window.addEventListener('popstate',sync);
  window.addEventListener('hashchange',sync);
  return()=>{window.removeEventListener('popstate',sync);window.removeEventListener('hashchange',sync)};
 },[]);
 // Let the real App Router pathname take over once client navigation commits.
 useEffect(()=>{setInternalView(null)},[pathname]);

 // Mount the Astro landing module once for the lifetime of the shell: its
 // WebGL water, bubbles and scroll observers keep their GPU resources alive.
 useEffect(()=>{
  mounted.current=true;
  if(isAdmin||!homeRef.current)return()=>{mounted.current=false};
  if(!document.getElementById('marea-landing-module')){
   const script=document.createElement('script');script.id='marea-landing-module';script.type='module';script.src=landingModule;script.addEventListener('load',()=>{script.dataset.ready='true'},{once:true});document.body.append(script);
  }
  const cleanup=initHomeEffects(homeRef.current);
  const preload=setTimeout(prefetch,120);
  return()=>{clearTimeout(preload);cleanup();mounted.current=false};
 },[isAdmin,landingModule,prefetch]);

 // Admin creates or edits collections: refresh the home cards and shop lists live.
 useEffect(()=>{
  const refresh=()=>{void loadCatalog(true)};
  let channel:BroadcastChannel|undefined;
  try{if('BroadcastChannel' in window){channel=new BroadcastChannel('marea-catalog-updated');channel.addEventListener('message',refresh)}}catch{}
  const onStorage=(e:StorageEvent)=>{if(e.key==='marea-catalog-updated')refresh()};
  window.addEventListener('storage',onStorage);
  return()=>{channel?.close();window.removeEventListener('storage',onStorage)};
 },[loadCatalog]);

 useEffect(()=>{if(effectiveIsShop)void loadCatalog()},[effectiveIsShop,loadCatalog]);

 // Keep the static landing category cards in sync with admin collections.
 useEffect(()=>{
  const home=homeRef.current;
  if(!home||!catalog?.collections?.length)return;
  const list=catalog.collections;
  const grid=home.querySelector<HTMLElement>('#collections .category-grid');
  if(grid){
   const signature=list.map(c=>c.id+':'+c.name).join('|');
   if(grid.dataset.signature!==signature){
    grid.dataset.signature=signature;
    grid.innerHTML=list.map((c,i)=>{
     const position=(i%3)*50+'% '+(i>=3?100:0)+'%';
     const name=escapeHtml(c.name),tagline=escapeHtml(c.tagline||'');
     return '<a class="category-card" href="/shop?category='+encodeURIComponent(c.id)+'">'+
      '<div class="category-photo" style="background-position:'+position+'" role="img" aria-label="'+name+'"></div>'+
      '<div class="category-content"><h3>'+name+'</h3><span class="category-tagline">'+tagline+'</span></div>'+
      '<span class="category-arrow" aria-hidden="true">↗</span></a>';
    }).join('');
   }
  }
  const heading=home.querySelector<HTMLElement>('#collections .section-heading h2');
  if(heading){const word=countWords[list.length]||String(list.length);heading.innerHTML=word+' ways to<br/>taste the ocean.'}
  const stat=home.querySelector<HTMLElement>('#deep .deep-stats div:nth-child(2) strong');
  if(stat)stat.textContent=String(list.length);
 },[catalog]);

 // Scroll is restored only after the route commit, inside the View Transition's
 // update callback, so the browser snapshots the destination at its real scroll.
 useLayoutEffect(()=>{
  if(route.anchor){
   const scope=route.view==='home'?homeRef.current:marketRef.current;
   const target=scope?.querySelector<HTMLElement>('[id="'+CSS.escape(route.anchor)+'"]')||document.getElementById(route.anchor);
   if(target){target.scrollIntoView({behavior:'instant',block:'start'});return}
  }
  window.scrollTo({top:0,left:0,behavior:'instant'});
 },[route.view,route.anchor]);

 const markDirection=useCallback((direction:string,ms=650)=>{
  document.documentElement.dataset.mareaNav=direction;
  if(navTimer.current)clearTimeout(navTimer.current);
  navTimer.current=setTimeout(()=>{delete document.documentElement.dataset.mareaNav},ms);
 },[]);

 useEffect(()=>()=>{
  if(liquidTimer.current)clearTimeout(liquidTimer.current);
  if(navTimer.current)clearTimeout(navTimer.current);
  cancelLiquidDrag();
 },[]);

 // All internal `/shop` links in the Astro homepage are upgraded to Next.js
 // client navigation with a view-transition type; plain anchors stay native.
 useEffect(()=>{
  if(isAdmin)return;
  const click=(event:MouseEvent)=>{
   if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   const a=event.target instanceof Element?event.target.closest<HTMLAnchorElement>('a[href]'):null;
   if(!a||a.hasAttribute('download')||(a.target&&a.target!=='_self'))return;
   const raw=a.getAttribute('href')||'';
   let url:URL;try{url=new URL(raw,location.origin)}catch{return}
   if(url.origin!==location.origin)return;
   const current=routeRef.current.view;
   const toShop=/^\/shop(?:\/|$|\?)/.test(url.pathname);
   const toHome=url.pathname==='/';
   // Crossing between the editorial home and the shop sweeps one eased,
   // transparent WebGL water band across the viewport. The route commits at
   // the calm midpoint while water covers the swap; reduced motion navigates
   // immediately. Same-view links stay native Next.js navigation.
   if((current==='home'&&toShop)||(current==='shop'&&toHome)){
    event.preventDefault();
    if(liquidTimer.current){clearTimeout(liquidTimer.current);liquidTimer.current=null}
    homeRef.current?.querySelector('#main-nav')?.removeAttribute('data-open');
    const menu=homeRef.current?.querySelector('#menu-toggle');
    menu?.setAttribute('aria-expanded','false');menu?.setAttribute('aria-label','Open menu');
    const direction=toShop?TO_SHOP:TO_HOME;
    const commit=()=>{
     liquidTimer.current=null;
     const apply=()=>{
      startTransition(()=>{
       addTransitionType(direction);
       setInternalView(toShop?'shop':'home');
       setQuery(url.search);
      });
      void router.push(url.pathname+url.search+url.hash);
     };
     if(typeof document.startViewTransition==='function'){
      const start=()=>{
       const t=document.startViewTransition({update:apply,types:[direction]});
       viewTransitionRef.current=t;
       t.finished.finally(()=>{if(viewTransitionRef.current===t)viewTransitionRef.current=null});
      };
      if(viewTransitionRef.current){
       viewTransitionRef.current.finished.finally(start);
      }else{
       start();
      }
     }else{
      apply();
     }
     if(toShop){
      window.scrollTo({top:0,behavior:'instant'});
     }else if(url.hash){
      requestAnimationFrame(()=>{
       document.getElementById(url.hash.slice(1))?.scrollIntoView({behavior:'smooth'});
      });
     }else{
      window.scrollTo({top:0,behavior:'instant'});
     }
    };
    if(liquidMotionAllowed()){
     markDirection('marea-liquid',1100);
     document.documentElement.dataset.mareaLiquid=toShop?'to-shop':'to-home';
     void playLiquidDrag(direction);
     const duration=matchMedia('(max-width:670px)').matches?LIQUID_DURATION.mobile:LIQUID_DURATION.desktop;
     liquidTimer.current=setTimeout(commit,Math.round(duration*.44));
    }else{
     markDirection(direction);
     commit();
    }
    setQuery(url.search);
    void loadCatalog();
   }else if(current==='shop'&&toShop){
    event.preventDefault();
    void router.push(url.pathname+url.search+url.hash);
    setQuery(url.search);
    window.scrollTo({top:0,behavior:'smooth'});
   }else if(current==='home'&&toHome){
    event.preventDefault();
    if(url.hash){
     const target=document.getElementById(url.hash.slice(1));
     target?.scrollIntoView({behavior:'smooth'});
    }else{
     window.scrollTo({top:0,behavior:'smooth'});
    }
   }
  };
  const hover=(event:PointerEvent)=>{
   const a=event.target instanceof Element?event.target.closest<HTMLAnchorElement>('a[href^="/shop"]'):null;
   if(a)prefetch();
  };
  const nav=(event:MouseEvent)=>{
   const a=event.target instanceof Element?event.target.closest<HTMLAnchorElement>('a[href]'):null;
   if(!a||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   const href=a.getAttribute('href')||'';
   if(/^\/shop(?:\/|$|\?)/.test(href)){
    try{setQuery(new URL(href,location.origin).search)}catch{}
    markDirection(TO_SHOP);
   }else if(href==='/'||href.startsWith('/#'))markDirection(TO_HOME);
  };
  document.documentElement.dataset.mareaPublicReady='true';
  if(homeRef.current)homeRef.current.dataset.ready='true';
  document.addEventListener('click',nav,true);
  document.addEventListener('click',click,true);
  document.addEventListener('pointerover',hover,{passive:true});
  return()=>{
   delete document.documentElement.dataset.mareaPublicReady;
   document.removeEventListener('click',nav,true);
   document.removeEventListener('click',click,true);
   document.removeEventListener('pointerover',hover);
   if(navTimer.current)clearTimeout(navTimer.current);
  };
 },[isAdmin,isShop,loadCatalog,markDirection,prefetch,router]);

 const selectionChanged=useCallback((category:string,supply:'fresh'|'frozen')=>{
  if(routeRef.current.view!=='shop')return;
  const params=new URLSearchParams();
  if(category==='all')params.delete('category');else params.set('category',category);
  if(supply==='fresh')params.set('type','fresh');else params.delete('type');
  const next=params.toString();
  const nextQuery=next?'?'+next:'';
  void router.push('/shop'+nextQuery);
  setQuery(nextQuery);
 },[]);

 const product=route.productId?catalog?.products.find(p=>p.id===route.productId):undefined;
 const supply=product?.supplyType==='fresh'?'fresh':product?'frozen':route.supply;
 if(isAdmin)return null;
 return <>
  <link rel="modulepreload" href={landingModule}/>
  <link rel="stylesheet" href={landingCSS} media={effectiveIsShop?'not all':'all'}/>
  {/* A zero-size ViewTransition participant activates the browser's View
      Transitions API on real App Router navigations without cloning the DOM or
      covering the page with an opaque curtain. CSS animates the root snapshots. */}
  <ViewTransition
   key={effectiveIsShop?'shop':'home'}
   enter={{[TO_SHOP]:'marea-vt-forward',[TO_HOME]:'marea-vt-back',default:'none'}}
   exit={{[TO_SHOP]:'marea-vt-forward',[TO_HOME]:'marea-vt-back',default:'none'}}
   default="none"
  ><span className="marea-vt-sentinel" aria-hidden="true"/></ViewTransition>
  <div ref={homeRef} id="marea-home-view" hidden={effectiveIsShop} inert={effectiveIsShop} aria-hidden={effectiveIsShop||undefined} dangerouslySetInnerHTML={{__html:markup}}/>
  <div id="marea-market-view" hidden={!effectiveIsShop} inert={!effectiveIsShop} aria-hidden={!effectiveIsShop||undefined}>
   <a className="skip-link" href="#main">Skip to content</a><Header publicShop/>
   {catalog?<MarketView key={revision} products={catalog.products} collections={catalog.collections} category={route.category} selectedSupply={supply} requestType={route.requestType} inquiry={Boolean(route.inquiry)} catalogUnavailable={catalog.unavailable} initialProductId={product?.id} onSelectionChange={selectionChanged}/>:<main id="main" className="market-page"><section className="market-loading"><h1>Seafood collection</h1><p role="status">Loading the latest seafood selection…</p></section></main>}
   <Footer publicShop/><MotionPill/>
  </div>
 </>;
}
