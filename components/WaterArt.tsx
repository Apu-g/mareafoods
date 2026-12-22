'use client';
import {useEffect,useRef} from 'react';

// Living water picture for the shop. The image stays as fallback; WebGL adds
// ripple, light rays, bubbles and pointer ripples on top.
export default function WaterArt({src,alt,waterline=0.5,strength=1,className='',priority=false}:{src:string;alt:string;waterline?:number;strength?:number;className?:string;priority?:boolean}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const host=ref.current;if(!host)return;
  let art:{dispose:()=>void}|null=null,cancelled=false;
  const boot=async()=>{
   if(cancelled||host.dataset.waterArtMounted==='true')return;
   host.dataset.waterArtMounted='true';
   try{
    const mod=await import('@/lib/live-art.js');
    if(cancelled)return;
    art=mod.createWaterArt(host,{waterline,strength});
    if(!art){host.dataset.waterArtEngine='unavailable';delete host.dataset.waterArtMounted;delete host.dataset.waterArt}
   }catch{host.dataset.waterArtEngine='unavailable';delete host.dataset.waterArtMounted;delete host.dataset.waterArt}
  };
  const timer=window.setTimeout(boot,0);
  return ()=>{cancelled=true;window.clearTimeout(timer);art?.dispose()};
 },[waterline,strength]);
 return <div ref={ref} className={'water-art '+className} data-water-art data-waterline={waterline}>
  <img src={src} alt={alt} width={1100} height={860} loading={priority?'eager':'lazy'} fetchPriority={priority?'high':'auto'} decoding="async"/>
 </div>;
}
