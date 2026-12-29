'use client';
import {createElement,useEffect,useRef,type CSSProperties,type ElementType} from 'react';
import {motionAllowed} from './vapour-engine';

// Reveals short text word by word, slowly and staggered. The animation is
// reversible: when the block leaves the viewport it resets, so scrolling back
// and forth replays the reveal every time.
export default function Stagger({text,as='span',className,id}:{text:string;as?:ElementType;className?:string;id?:string}){
 const ref=useRef<HTMLElement|null>(null);
 const words=text.trim().split(/\s+/).filter(Boolean);
 useEffect(()=>{
  const el=ref.current;
  if(!el)return;
  el.classList.add('marea-stagger-active');
  if(/^(H1|H2|H3)$/.test(el.tagName))el.classList.add('marea-stagger-title');
  if(!motionAllowed()||!('IntersectionObserver' in window)){
   el.classList.add('is-stagger-in');
   return;
  }
  const io=new IntersectionObserver(entries=>{
   for(const entry of entries){
    if(entry.isIntersecting)el.classList.add('is-stagger-in');
    else el.classList.remove('is-stagger-in');
   }
  },{threshold:0.01,rootMargin:'-3% 0px -5% 0px'});
  io.observe(el);
  const rect=el.getBoundingClientRect();
  if(rect.bottom>innerHeight*0.05&&rect.top<innerHeight*0.95){
   requestAnimationFrame(()=>el.classList.add('is-stagger-in'));
  }
  return ()=>io.disconnect();
 },[text]);
 return createElement(as,{ref,id,className:['marea-stagger',className||''].filter(Boolean).join(' ')},
  words.flatMap((word,i)=>{
   const parts:React.ReactNode[]=[
    <span key={'w'+i} className="marea-sw" style={{'--marea-i':Math.min(i,20)} as CSSProperties}>{word}</span>,
   ];
   if(i<words.length-1)parts.push(' ');
   return parts;
  })
 );
}
