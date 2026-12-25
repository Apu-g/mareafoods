'use client';
import {useEffect} from 'react';
// External legacy deep links are accepted once, then replaced with the clean root.
export default function LegacyPublicRoute({target}:{target:string}){
 useEffect(()=>{try{sessionStorage.setItem('mareaLegacyDestination',target)}catch{};window.location.replace('/')},[target]);
 return <main id="main" className="market-page"><section className="market-loading"><p role="status">Opening the seafood collection…</p></section></main>;
}
