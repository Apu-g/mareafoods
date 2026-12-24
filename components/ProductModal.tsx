'use client';
import {useEffect,useRef} from 'react';
import {X,Snowflake,Heart} from 'lucide-react';
import {formatPrice,type Product} from '@/lib/catalog';
import ProductImage from './ProductImage';
import {AddButton,AskProductButton} from './Cart';
import {supplyType} from './shop-inquiry';

export default function ProductModal({product:p,onClose,saved=false,onToggleSave}:{product:Product;onClose:()=>void;saved?:boolean;onToggleSave?:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 const closeRef=useRef(onClose);
 closeRef.current=onClose;
 useEffect(()=>{
  const d=ref.current;if(!d)return;
  if(!d.open)d.showModal();
  const cancel=(e:Event)=>{e.preventDefault();closeRef.current()};
  d.addEventListener('cancel',cancel);
  return ()=>{d.removeEventListener('cancel',cancel);if(d.open)d.close()};
 },[p.id]);
 const fresh=supplyType(p.supplyType)==='fresh';
 return <dialog ref={ref} className="product-dialog" aria-label={p.name+' details'} onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
  <div className="product-panel">
   <button type="button" className="product-close" aria-label="Close product details" onClick={onClose}><X size={22}/></button>
   <div className="product-panel-photo">
    <ProductImage product={p} priority/>
    {p.badge&&<span className="product-panel-badge">{p.badge}</span>}
    <span className="product-panel-format">{p.format}</span>
   </div>
   <div className="product-panel-copy">
    <p className="market-kicker">{p.categoryName}</p>
    <h2>{p.name}</h2>
    <p className="product-panel-price">{p.price>0?'Starting from '+formatPrice(p.price):'Price on request'}</p>
    <p className="product-panel-brief">{p.description}</p>
    <dl className="product-panel-specs">
     <div><dt>Pack format</dt><dd>{p.format||(fresh?'Fresh catch — confirm availability':'IQF / block frozen')}</dd></div>
     <div><dt>Storage</dt><dd>{fresh?'Handling confirmed with your quote':<><Snowflake size={15}/> −18°C or below</>}</dd></div>
     <div><dt>Availability</dt><dd>Confirmed with your quote</dd></div>
    </dl>
    <p className="product-panel-note">Imagery is illustrative. The Marea team confirms cut, pack size, count, stock and pricing with every request.</p>
    <div className="product-panel-actions">
     <AddButton product={p} large/>
     {onToggleSave&&<button type="button" className={'market-secondary market-save-btn'+(saved?' is-saved':'')} aria-pressed={saved} onClick={onToggleSave}><Heart size={17} fill={saved?'currentColor':'none'}/> {saved?'Saved':'Save for later'}</button>}
     <AskProductButton product={p} onBeforeOpen={onClose}>Ask about this product</AskProductButton>
    </div>
   </div>
  </div>
 </dialog>
}
