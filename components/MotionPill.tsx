'use client';
import {useEffect,useState} from 'react';

// Shown only when the device asks for reduced motion. One tap turns the
// animations on for this browser session.
export default function MotionPill(){
 const [show,setShow]=useState(false);
 useEffect(()=>{
  try{if(sessionStorage.getItem('marea-motion')==='on')document.documentElement.dataset.motionOptIn='true'}catch{}
  const mq=window.matchMedia('(prefers-reduced-motion: reduce)');
  const sync=()=>setShow(mq.matches&&document.documentElement.dataset.motionOptIn!=='true');
  sync();mq.addEventListener('change',sync);
  return ()=>mq.removeEventListener('change',sync);
 },[]);
 if(!show)return null;
 return <button type="button" className="motion-pill" onClick={()=>{
  try{sessionStorage.setItem('marea-motion','on')}catch{}
  document.documentElement.dataset.motionOptIn='true';
  location.reload();
 }}>Animations are paused. Tap to turn them on.</button>;
}
