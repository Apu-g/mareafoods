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
   <Link className="brand-logo" href="/" aria-label="Marea Foods home" transitionTypes={['marea-to-home']} onClick={onClose}><span className="brand-emblem" aria-hidden="true"/></Link>
   <nav id="marea-navigation" className={menu?'nav-links open':'nav-links'} aria-label="Main navigation">
    <Link className={!shopActive?'active':''} aria-current={!shopActive?'page':undefined} href="/" transitionTypes={['marea-to-home']} onClick={onClose}>Home</Link>
    <Link className={shopActive?'active':''} aria-current={shopActive?'page':undefined} href="/shop" transitionTypes={['marea-to-shop']} onClick={onClose}>Sea Shop</Link>
    <Link href="/#seafood-types" transitionTypes={['marea-to-home']} onClick={onClose}>Our seafood</Link>
    <Link href="/#quality" transitionTypes={['marea-to-home']} onClick={onClose}>Quality &amp; delivery</Link>
    <Link href="/#contact" transitionTypes={['marea-to-home']} onClick={onClose}>Contact</Link>
   </nav>
   <div className="header-tools"><CartButton/><button ref={toggle} className="icon-btn mobile-menu" onClick={()=>setMenu(v=>!v)} aria-controls="marea-navigation" aria-expanded={menu} aria-label={menu?'Close menu':'Open menu'}>{menu?<X/>:<Menu/>}</button></div>
  </div>
 </header>;
}
