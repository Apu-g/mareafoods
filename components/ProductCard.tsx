'use client';
import Link from 'next/link';
import {ArrowUpRight,Heart} from 'lucide-react';
import {formatPrice,type Product} from '@/lib/catalog';
import ProductImage from './ProductImage';
import {AddButton} from './Cart';
import {supplyType} from './shop-inquiry';

export default function ProductCard({product:p,index=0,onOpen,saved=false,onToggleSave}:{product:Product;index?:number;onOpen?:(p:Product)=>void;saved?:boolean;onToggleSave?:()=>void}){
 const badge=p.badge||undefined;
 const media=<ProductImage product={p} priority={false}/>;
 return <article className={'product-card market-card'+(onOpen?' is-clickable':'')} style={{'--entry-delay':Math.min(index,7)*38+'ms'} as React.CSSProperties}>
  <div className="market-card-media">
   {onOpen
    ?<button type="button" className="product-photo market-card-photo" aria-label={'View '+p.name} onClick={()=>onOpen(p)}>{media}</button>
    :<Link href={'/shop/'+p.id} className="product-photo market-card-photo" aria-label={'View '+p.name} prefetch={false}>{media}</Link>}
   {badge&&<span className="market-card-badge">{badge}</span>}
   {onToggleSave&&<button type="button" className={'market-card-save'+(saved?' is-saved':'')} aria-pressed={saved} aria-label={(saved?'Remove ':'Save ')+p.name+(saved?' from saved':'')} onClick={onToggleSave}><Heart size={17} fill={saved?'currentColor':'none'}/></button>}
   <span className="market-card-arrow" aria-hidden="true"><ArrowUpRight size={19}/></span>
  </div>
  <div className="market-card-content">
   <p className="market-card-category">{p.categoryName}</p>
   {onOpen
    ?<button type="button" className="market-card-title" onClick={()=>onOpen(p)}>{p.name}</button>
    :<Link className="market-card-title" href={'/shop/'+p.id} prefetch={false}>{p.name}</Link>}
   <p className="market-card-format">{p.format||(supplyType(p.supplyType)==='fresh'?'Fresh catch — confirm availability':p.category==='ready'?'Frozen, ready-to-cook':'IQF / block frozen')}</p>
   <div className="market-card-bottom"><span>{p.price>0?'From '+formatPrice(p.price):'Price on request'}</span><AddButton product={p}/></div>
  </div>
 </article>
}
