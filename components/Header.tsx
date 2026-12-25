'use client';

import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useEffect, useRef, useState} from 'react';
import {Menu,X} from 'lucide-react';
import {CartButton} from './Cart';

export default function Header({publicShop=false}:{publicShop?:boolean}={}) {
 const path=usePathname();
 const [menu,setMenu]=useState(false);
 const toggle=useRef<HTMLButtonElement>(null);
 const header=useRef<HTMLElement>(null);
 useEffect(()=>{
  if(!menu)return;
  const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setMenu(false);toggle.current?.focus();}};
  const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!header.current?.contains(e.target))setMenu(false);};
  const mq=matchMedia('(min-width: 761px)');
  const resize=()=>{if(mq.matches)setMenu(false);};
  document.addEventListener('keydown',escape);
  document.addEventListener('pointerdown',outside);
  mq.addEventListener('change',resize);
  return()=>{document.removeEventListener('keydown',escape);document.removeEventListener('pointerdown',outside);mq.removeEventListener('change',resize);};
 },[menu]);
 useEffect(()=>{setMenu(false);},[path]);
 const onClose=()=>setMenu(false);
 const shopActive=publicShop||path==='/shop'||path.startsWith('/shop/');
 return <header ref={header} className="site-header">
  <div className="header-inner">
   <a className="brand-logo" href="/" aria-label="Marea Foods home" onClick={onClose}><span className="brand-emblem" aria-hidden="true"/></a>
   <nav id="marea-navigation" className={menu?'nav-links open':'nav-links'} aria-label="Main navigation">
    <a className={path==='/'&&!publicShop?'active':''} aria-current={path==='/'&&!publicShop?'page':undefined} href="/" onClick={onClose}>Home</a>
    <Link className={shopActive?'active':''} aria-current={shopActive?'page':undefined} href={publicShop?'/':'/shop'} data-marea-route={publicShop?'/shop':undefined} onClick={onClose}>Sea Shop</Link>
    <a href="/#seafood-types" onClick={onClose}>Our seafood</a>
    <a href="/#quality" onClick={onClose}>Quality &amp; delivery</a>
    <a href="/#contact" onClick={onClose}>Contact</a>
   </nav>
   <div className="header-tools"><CartButton/><button ref={toggle} className="icon-btn mobile-menu" onClick={()=>setMenu(v=>!v)} aria-controls="marea-navigation" aria-expanded={menu} aria-label={menu?'Close menu':'Open menu'}>{menu?<X/>:<Menu/>}</button></div>
  </div>
 </header>
}
