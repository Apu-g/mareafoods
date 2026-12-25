'use client';
import {useEffect,useRef,useState,useCallback} from 'react';
import {flushSync} from 'react-dom';
import dynamic from 'next/dynamic';
import Header from './Header';
import Footer from './Footer';
import MotionPill from './MotionPill';
import {useCart} from './Cart';
import {categories,type Product} from '@/lib/catalog';
import {beginOceanTransition,cancelOceanTransition} from './ocean-transition';

const MarketView=dynamic(()=>import('./MarketView'),{ssr:false});
type View={view:'home'|'shop';category:string;supply:'fresh'|'frozen';requestType:'fresh'|'frozen'|'any';inquiry?:boolean;basket?:boolean;anchor?:string;productId?:string};
const HOME:View={view:'home',category:'all',supply:'frozen',requestType:'any'};
const STATE='mareaPublicView';
const LEGACY='mareaLegacyDestination';
const MARKET_CSS='/landing/market-shell.css';
function fromTarget(target:string):View{
 const u=new URL(target,location.origin);
 if(u.pathname==='/shop'||u.pathname.startsWith('/shop/')){
  const type=u.searchParams.get('type'), category=u.searchParams.get('category')||'all';
  const productId=u.pathname.split('/')[2]||undefined;
  return {view:'shop',supply:type==='fresh'?'fresh':'frozen',requestType:type==='fresh'||type==='frozen'?type:'any',
   category:categories.some(c=>c.id===category)?category:'all',inquiry:u.searchParams.get('inquiry')==='1',
   basket:u.searchParams.get('basket')==='open',productId:productId&&/^[\w-]{1,100}$/.test(productId)?productId:undefined};
 }
 return {...HOME,anchor:u.hash.slice(1)||undefined};
}
function validState(value:unknown):View{
 if(!value||typeof value!=='object')return HOME;
 const v=value as Partial<View>;
 if(v.view==='home')return {...HOME,anchor:typeof v.anchor==='string'?v.anchor:undefined};
 if(v.view!=='shop')return HOME;
 return {view:'shop',category:typeof v.category==='string'&&categories.some(c=>c.id===v.category)?v.category:'all',
  supply:v.supply==='fresh'?'fresh':'frozen',requestType:v.requestType==='fresh'||v.requestType==='frozen'?v.requestType:'any',
  productId:typeof v.productId==='string'&&/^[\w-]{1,100}$/.test(v.productId)?v.productId:undefined};
}
type Catalog={products:Product[];unavailable:boolean};
export default function PublicExperience({markup,landingCSS,landingModule}:{markup:string;landingCSS:string;landingModule:string}){
 const [route,setRoute]=useState<View>(HOME);
 const [revision,setRevision]=useState(0);
 const [catalog,setCatalog]=useState<Catalog|null>(null);
 const [busy,setBusy]=useState(false);
 const initialTarget=useRef<View|null>(null),initialAnimate=useRef(false);
 const routeRef=useRef<View>(HOME),homeRef=useRef<HTMLDivElement>(null),marketRef=useRef<HTMLDivElement>(null);
 const catalogRef=useRef<Catalog|null>(null),fetchRef=useRef<Promise<Catalog>|null>(null),lock=useRef(false),epoch=useRef(0),mounted=useRef(true);
 const cart=useCart();
 const cartRef=useRef(cart);cartRef.current=cart;
 const loadCatalog=useCallback(()=>{
  if(catalogRef.current&&!catalogRef.current.unavailable)return Promise.resolve(catalogRef.current);
  if(fetchRef.current)return fetchRef.current;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),10000);
  fetchRef.current=fetch('/api/products',{cache:'no-store',signal:controller.signal}).then(async res=>{
   if(!res.ok)throw new Error('Catalogue unavailable');
   const data=await res.json();if(!Array.isArray(data.products))throw new Error('Invalid catalogue');
   return {products:data.products,unavailable:false} as Catalog;
  }).catch(()=>({products:[],unavailable:true} as Catalog)).then(data=>{
   catalogRef.current=data;if(mounted.current)setCatalog(data);return data;
  }).finally(()=>{clearTimeout(timer);fetchRef.current=null});
  return fetchRef.current;
 },[]);
 const prefetch=useCallback(()=>{void loadCatalog();void import('./MarketView')},[loadCatalog]);
 const syncCount=useCallback(()=>{const count=homeRef.current?.querySelector('#basket-count');if(count)count.textContent=String(cartRef.current.count)},[]);
 useEffect(syncCount,[cart.count,syncCount]);

 const commit=useCallback((next:View,historyMode:'push'|'replace'|'none')=>{
  const isHome=next.view==='home';
  const main=homeRef.current?.querySelector('main');
  if(main)main.id=isHome?'main':'marea-hidden-home-main';
  const contact=homeRef.current?.querySelector('#contact,#marea-hidden-home-contact');
  if(contact)contact.id=isHome?'contact':'marea-hidden-home-contact';
  const persistent={...next,inquiry:false,basket:false};
  if(historyMode!=='none'){
   const state={...window.history.state,[STATE]:persistent};
   if(historyMode==='push')window.history.pushState(state,'','/');
   else window.history.replaceState(state,'','/');
  }
  routeRef.current=next;
  flushSync(()=>{setRoute(next);setRevision(v=>v+1)});
  const scroll=()=>{
   if(next.anchor&&isHome){
    const el=homeRef.current?.querySelector('[id="'+CSS.escape(next.anchor)+'"]');
    if(el){el.scrollIntoView({behavior:'instant',block:'start'});return}
   }
   if(next.anchor&&!isHome){
    document.getElementById(next.anchor)?.scrollIntoView({behavior:'instant',block:'start'});return;
   }
   window.scrollTo({top:0,left:0,behavior:'instant'});
  };
  scroll();requestAnimationFrame(scroll);
  if(next.basket)cartRef.current.open();
  if(isHome)syncCount();
 },[syncCount]);

 const navigate=useCallback(async(next:View,historyMode:'push'|'replace'|'none'='push',animate=true)=>{
  if(lock.current)return;
  const current=routeRef.current;
  // Same-view anchors do not reset the catalogue or restart the ocean.
  if(current.view===next.view&&next.anchor){
   const scope=next.view==='home'?homeRef.current:marketRef.current;
   scope?.querySelector('[id="'+CSS.escape(next.anchor)+'"]')?.scrollIntoView({behavior:'smooth',block:'start'});
   return;
  }
  if(current.view==='home'&&next.view==='home'&&historyMode==='push'){window.scrollTo({top:0,behavior:'smooth'});return}
  const scopeChanged=current.view!==next.view;
  const id=++epoch.current;
  lock.current=true;setBusy(true);
  try{
   // Prepare the target before the curtain enters so the reveal cannot
   // expose a briefly empty/loading catalogue.
   if(next.view==='shop')await Promise.all([loadCatalog(),import('./MarketView')]);
   if(!mounted.current||epoch.current!==id)return;
   const stream=animate&&scopeChanged?beginOceanTransition():null;
   if(stream)await stream.commit;
   if(!mounted.current||epoch.current!==id)return;
   // Top-layer dialogs must not appear above a fully covered viewport.
   // Open one-shot basket/enquiry actions after the reveal finishes.
   commit(stream?{...next,inquiry:false,basket:false}:next,historyMode);
   if(stream){
    stream.reveal();await stream.finished;
    if(!mounted.current||epoch.current!==id)return;
    if(next.inquiry)cartRef.current.inquire(next.requestType);
    if(next.basket)cartRef.current.open();
   }
  }finally{if(epoch.current===id){lock.current=false;if(mounted.current)setBusy(false)}}
 },[commit,loadCatalog]);

 useEffect(()=>{
  mounted.current=true;
  // Existing Astro event listeners and renderers are mounted once. Hiding the
  // landing view triggers their existing intersection-based GPU shutdown.
  if(!document.getElementById('marea-landing-module')){
   const script=document.createElement('script');script.id='marea-landing-module';script.type='module';script.src=landingModule;script.addEventListener('load',()=>{script.dataset.ready='true'},{once:true});document.body.append(script);
  }
  // Retain the consumed legacy intent across React development effect replay.
  // A second setup must not discard the one-shot handoff before the first frame.
  if(!initialTarget.current){
   let target:View=validState(window.history.state?.[STATE]);
   try{const legacy=sessionStorage.getItem(LEGACY);if(legacy){sessionStorage.removeItem(LEGACY);target=fromTarget(legacy)}}catch{}
   const pending=document.documentElement.dataset.mareaPendingRoute;
   if(pending){delete document.documentElement.dataset.mareaPendingRoute;target=fromTarget(pending);initialAnimate.current=true;}
   initialTarget.current=target;
  }
  const target=initialTarget.current;
  // Avoid flushSync inside an effect; initial restoration happens next frame.
  const initial=requestAnimationFrame(()=>{if(target.view==='shop'||target.anchor)void navigate(target,initialAnimate.current?'push':'replace',initialAnimate.current);else history.replaceState({...history.state,[STATE]:HOME},'','/')});
  const preload=setTimeout(prefetch,900);
  const click=(event:MouseEvent)=>{
   if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   const a=event.target instanceof Element?event.target.closest<HTMLAnchorElement>('a[href]'):null;
   if(!a||a.hasAttribute('download')||(a.target&&a.target!=='_self'))return;
   const raw=a.dataset.mareaRoute||a.getAttribute('href')||'';
   let url:URL;try{url=new URL(raw,location.origin)}catch{return}
   if(url.origin!==location.origin||!(/^\/shop(?:\/|$)/.test(url.pathname)||url.pathname==='/'))return;
   event.preventDefault();
   // Close the Astro mobile menu before committing to the other view.
   homeRef.current?.querySelector('#main-nav')?.removeAttribute('data-open');
   const menu=homeRef.current?.querySelector('#menu-toggle');
   menu?.setAttribute('aria-expanded','false');menu?.setAttribute('aria-label','Open menu');
   if(raw.startsWith('#')&&routeRef.current.view==='shop'){void navigate({...routeRef.current,anchor:url.hash.slice(1)},'none');return}
   void navigate(fromTarget(raw));
  };
  const pop=()=>{
   epoch.current++;lock.current=false;cancelOceanTransition();setBusy(false);
   void navigate(validState(history.state?.[STATE]),'none',false);
  };
  const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'&&lock.current)cancelOceanTransition()};
  document.addEventListener('click',click,true);
  document.documentElement.dataset.mareaPublicReady='true';
  if(homeRef.current)homeRef.current.dataset.ready='true';
  window.addEventListener('popstate',pop);
  document.addEventListener('keydown',escape);
  return()=>{delete document.documentElement.dataset.mareaPublicReady;mounted.current=false;epoch.current++;lock.current=false;cancelOceanTransition();cancelAnimationFrame(initial);clearTimeout(preload);document.removeEventListener('click',click,true);window.removeEventListener('popstate',pop);document.removeEventListener('keydown',escape)};
 },[landingModule,navigate,prefetch]);

 const selectionChanged=useCallback((category:string,supply:'fresh'|'frozen')=>{
  if(routeRef.current.view!=='shop')return;
  const saved={...routeRef.current,category,supply,inquiry:false,basket:false};
  routeRef.current=saved;
  history.replaceState({...history.state,[STATE]:saved},'','/');
 },[]);

 const isHome=route.view==='home';
 const product=route.productId?catalog?.products.find(p=>p.id===route.productId):undefined;
 const supply=product?.supplyType==='fresh'?'fresh':product?'frozen':route.supply;
 return <>
  <link rel="modulepreload" href={landingModule}/>
  <link rel="modulepreload" href={landingModule}/>
  <link rel="stylesheet" href={landingCSS} media={isHome?'all':'not all'}/>
  <link rel="preload" href={MARKET_CSS} as="style"/>
  <link rel="stylesheet" href={MARKET_CSS} media={isHome?'not all':'all'}/>
  <div ref={homeRef} id="marea-home-view" hidden={!isHome} inert={!isHome} aria-hidden={!isHome||undefined} dangerouslySetInnerHTML={{__html:markup}}/>
  {!isHome&&<div ref={marketRef} id="marea-market-view">
   <a className="skip-link" href="#main">Skip to content</a><Header publicShop/>
   {catalog?<MarketView key={revision} products={catalog.products} category={route.category} selectedSupply={supply} requestType={route.requestType} inquiry={Boolean(route.inquiry)} catalogUnavailable={catalog.unavailable} initialProductId={product?.id} onSelectionChange={selectionChanged}/>:<main id="main" className="market-page"><section className="market-loading"><h1>Seafood collection</h1><p role="status">Loading the latest seafood selection…</p></section></main>}
   <Footer publicShop/><MotionPill/>
  </div>}
  <span aria-live="polite" style={{position:'absolute',width:1,height:1,overflow:'hidden',clipPath:'inset(50%)'}}>{busy?'Changing view':''}</span>
 </>;
}
