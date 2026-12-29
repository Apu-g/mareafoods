'use client';
import {createElement,useEffect,useRef,useState} from 'react';
import {createVapourEffect,measureVapourLine,motionAllowed,type VapourHandle} from './vapour-engine';

export type VapourTextLine={text:string;className?:string};

// React heading with the vapour text effect. The real text stays in the DOM
// (transparent fill) so layout, selection and screen readers keep working;
// a canvas draws the particle version on top.
export default function VapourText({as='h1',lines,className}:{as?:'h1'|'h2'|'h3'|'p';lines:VapourTextLine[];className?:string}){
 const hostRef=useRef<HTMLElement|null>(null);
 const canvasRef=useRef<HTMLCanvasElement|null>(null);
 const lineRefs=useRef<(HTMLSpanElement|null)[]>([]);
 const [active,setActive]=useState(false);
 useEffect(()=>{
  if(motionAllowed())setActive(true);
 },[]);
 useEffect(()=>{
  if(!active)return;
  const host=hostRef.current,canvas=canvasRef.current;
  if(!host||!canvas)return;
  let handle:VapourHandle|null=null;
  let cancelled=false;
  const id=requestAnimationFrame(()=>{
   if(cancelled||!host.isConnected||!canvas.isConnected)return;
   handle=createVapourEffect(host,canvas,()=>{
    const rect=host.getBoundingClientRect();
    const out=[];
    for(const el of lineRefs.current){
     if(!el)continue;
     const line=measureVapourLine(el,rect);
     if(line)out.push(line);
    }
    return out;
   });
  });
  return ()=>{cancelled=true;cancelAnimationFrame(id);handle?.destroy()};
 },[active]);
 const label=lines.map(l=>l.text).join(' ');
 return createElement(as,{
  ref:(node:HTMLElement|null)=>{hostRef.current=node},
  className:['marea-vapour-host',active?'marea-vapour':'',className||''].filter(Boolean).join(' '),
  'aria-label':label,
 },lines.map((line,i)=><span key={i} ref={el=>{lineRefs.current[i]=el}} aria-hidden="true" className={['marea-vapour-source',line.className||''].filter(Boolean).join(' ')}>{line.text}</span>),
 active?<canvas key="vapour-canvas" ref={canvasRef} aria-hidden="true" className="marea-vapour-canvas"/>:null);
}
