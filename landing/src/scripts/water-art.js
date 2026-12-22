// Mounts the living water picture on landing art plates.
import {createWaterArt} from '../../../lib/live-art.js';

export function mountWaterArt(){
 const hosts=[...document.querySelectorAll('[data-water-art]')];
 if(!hosts.length)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const on=()=>!reduced.matches||document.documentElement.dataset.motionOptIn==='true';
 const mount=()=>{
  if(!on())return;
  for(const host of hosts){
   if(host.dataset.waterArtMounted==='true')continue;
   if(host.dataset.waterArt==='paused'){host.dataset.waterArtMounted='true';continue}
   host.dataset.waterArtMounted='true';
   try{
    const art=createWaterArt(host,{waterline:Number(host.dataset.waterline||0.5),strength:Number(host.dataset.strength||1)});
    if(!art){host.dataset.waterArtEngine='unavailable';delete host.dataset.waterArtMounted;delete host.dataset.waterArt}
   }catch(err){host.dataset.waterArtEngine='unavailable';delete host.dataset.waterArtMounted;delete host.dataset.waterArt}
  }
 };
 mount();
 const recheck=()=>{if(on())mount()};
 reduced.addEventListener('change',recheck);
 addEventListener('marea-motion',recheck);
 addEventListener('pageshow',recheck);
}
