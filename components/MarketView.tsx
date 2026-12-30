'use client';
import Link from 'next/link';
import {useEffect,useState,useCallback} from 'react';
import {Download,ArrowDown,ArrowRight,Snowflake} from 'lucide-react';
import ShopGrid from './ShopGrid';
import WaterArt from './WaterArt';
import {type Product} from '@/lib/catalog';
import VapourText from './text-effects/VapourText';
import Stagger from './text-effects/Stagger';
export type MarketCollection={id:string;name:string;tagline?:string;description?:string;imageIndex?:number;count?:number};
export default function MarketView({products,collections,category,selectedSupply,requestType,inquiry,catalogUnavailable,initialProductId,onSelectionChange}:{products:Product[];collections?:MarketCollection[];category:string;selectedSupply:'fresh'|'frozen';requestType:'fresh'|'frozen'|'any';inquiry:boolean;catalogUnavailable:boolean;initialProductId?:string;onSelectionChange?:(category:string,supply:"fresh"|"frozen")=>void}){
 const [activeCategory,setActiveCategory]=useState(category);
 useEffect(()=>{setActiveCategory(category)},[category]);
 const handleSelectionChange=useCallback((cat:string,sup:'fresh'|'frozen')=>{
  setActiveCategory(cat);
  onSelectionChange?.(cat,sup);
 },[onSelectionChange]);
 const collectionCount=collections?.length??6;
 const inCollectionPage=activeCategory!=='all';
 return <main id="main" className="market-page">
  {!inCollectionPage&&<section className="market-hero">
   <div className="market-hero-sea" aria-hidden="true"><span/><span/><span/><span/><span/><span/></div>
   <div className="market-hero-float" aria-hidden="true">
    <div className="hero-float hero-float-1"><img src="/images/products/shellfish-3.webp" alt="" width={220} height={220} loading="lazy" decoding="async"/></div>
    <div className="hero-float hero-float-2"><img src="/images/products/shrimp-2.webp" alt="" width={180} height={180} loading="lazy" decoding="async"/></div>
    <div className="hero-float hero-float-3"><img src="/images/products/cephalopods-1.webp" alt="" width={180} height={180} loading="lazy" decoding="async"/></div>
   </div>
   <div className="market-wrap market-hero-inner">
    <div className="market-hero-copy">
     <nav className="market-crumb" aria-label="Breadcrumb"><Link href="/" transitionTypes={['marea-to-home']}>Home</Link><ArrowRight size={13}/><span>Seafood collection</span></nav>
     <Stagger as="p" className="market-kicker" text="The Marea sea market"/>
     <VapourText as="h1" lines={[{text:'Premium seafood.'},{text:'More possibilities.',className:'is-accent'}]} />
     <Stagger as="p" className="market-intro" text="Explore premium frozen seafood and request fresh catch sourced to your needs. Plan one day ahead for procurement; our team confirms availability and pricing."/>
     <div className="market-hero-actions"><a className="market-primary" href="#products">Shop the catch <ArrowDown size={19}/></a><a className="market-download" href="/catalog.pdf" download><Download size={17}/> Download catalogue</a></div>
     <div className="market-hero-meta"><span><Snowflake size={17}/> Fresh &amp; frozen seafood</span><span>Browse the catalogue</span><span>{collectionCount} collections</span></div>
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
  </section>}
  <ShopGrid products={products} collections={collections} initialCategory={category} initialSupplyType={selectedSupply} initialRequestType={requestType} initialInquiry={inquiry} catalogUnavailable={catalogUnavailable} initialProductId={initialProductId} onSelectionChange={handleSelectionChange}/>
 </main>
}