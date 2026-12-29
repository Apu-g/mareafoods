// Client enhancers for the static Astro home markup: vapour hero headings and
// reversible word-by-word scroll reveals for all text.
import {createVapourEffect,measureVapourLine,motionAllowed,type VapourHandle} from './vapour-engine';

const VAPOUR_SELECTORS=['#hero-title','#dive-title'];

const BLOCK_SELECTOR='h1,h2,h3,h4,h5,h6,p,li,figcaption,blockquote,dt,dd,a,button';
const FALLBACK_BLOCK='div,td,th,section,article';
const SKIP_SELECTOR=[
 '.marea-sw','.marea-vapour','.marea-vapour-source','.topbar','.motion-pill','.skip-link',
 'svg','script','style','noscript','canvas','template','textarea','select','option','code','pre',
 '.sr-only','span[aria-hidden="true"]','i[aria-hidden="true"]','[data-text-skip]','[data-motion-skip]',
].join(',');

function initVapour(root: HTMLElement){
 const handles:VapourHandle[]=[];
 for(const selector of VAPOUR_SELECTORS){
  const host=root.querySelector<HTMLElement>(selector);
  if(!host)continue;
  if(host.dataset.vapourReady!=='true'){
   let sources=Array.from(host.querySelectorAll<HTMLElement>(':scope > span'));
   const condensed=(host.textContent||'').replace(/\s+/g,' ').trim();
   const html=host.innerHTML;
   if(condensed&&html.includes('<')&&sources.length===0){
    // Headings such as "line one<br/>line two" become one block span per line.
    const parts=html.split(/<br\s*\/?>/i);
    host.innerHTML=parts.map(part=>'<span class="marea-vapour-source">'+part+'</span>').join('');
    sources=Array.from(host.querySelectorAll<HTMLElement>('.marea-vapour-source'));
   }else if(sources.length){
    sources.forEach(span=>span.classList.add('marea-vapour-source'));
   }else{
    host.innerHTML='<span class="marea-vapour-source">'+html+'</span>';
    sources=Array.from(host.querySelectorAll<HTMLElement>('.marea-vapour-source'));
   }
   if(!sources.length)continue;
   host.classList.add('marea-vapour');
   host.dataset.vapourReady='true';
   const canvas=document.createElement('canvas');
   canvas.className='marea-vapour-canvas';
   canvas.setAttribute('aria-hidden','true');
   host.prepend(canvas);
  }
  const canvas=host.querySelector<HTMLCanvasElement>(':scope > canvas.marea-vapour-canvas');
  const sources=Array.from(host.querySelectorAll<HTMLElement>('.marea-vapour-source'));
  if(!canvas||!sources.length)continue;
  handles.push(createVapourEffect(host,canvas,()=>{
   const rect=host.getBoundingClientRect();
   const lines=[];
   for(const el of sources){
    const line=measureVapourLine(el,rect);
    if(line)lines.push(line);
   }
   return lines;
  }));
 }
 return ()=>handles.forEach(handle=>handle.destroy());
}

function initStagger(root: HTMLElement){
 if(!motionAllowed())return ()=>{};
 const observed=new Set<HTMLElement>();
 const io='IntersectionObserver' in window?new IntersectionObserver(entries=>{
  for(const entry of entries){
   const el=entry.target as HTMLElement;
   if(entry.isIntersecting)el.classList.add('is-stagger-in');
   else el.classList.remove('is-stagger-in');
  }
 },{threshold:0.01,rootMargin:'-3% 0px -5% 0px'}):null;

 function observe(el: HTMLElement){
  if(observed.has(el))return;
  observed.add(el);
  if(io)io.observe(el);
  else el.classList.add('is-stagger-in');
 }

 function markBlock(block: HTMLElement){
  block.classList.add('marea-stagger-active');
  if(/^(H1|H2|H3)$/.test(block.tagName))block.classList.add('marea-stagger-title');
  observe(block);
 }

 const flexCache=new Map<Element,boolean>();
 function isFlexParent(parent: Element){
  const cached=flexCache.get(parent);
  if(cached!==undefined)return cached;
  const display=getComputedStyle(parent).display;
  const result=/flex|grid/.test(display);
  flexCache.set(parent,result);
  return result;
 }

 function wrapText(node: Text, block: HTMLElement, counts:Map<HTMLElement,number>){
  const value=node.nodeValue||'';
  if(!value.trim())return;
  const parts=value.split(/(\s+)/);
  const fragment=document.createDocumentFragment();
  const parent=node.parentElement;
  // Preserve original spacing by keeping words as a single text item
  // when inside a flex/grid container (otherwise whitespace is discarded).
  const keepTogether=parent&&isFlexParent(parent);
  let changed=false;
  for(const part of parts){
   if(!part)continue;
   if(/^\s+$/.test(part)){fragment.appendChild(document.createTextNode(part));continue}
   changed=true;
   const index=counts.get(block)||0;
   counts.set(block,index+1);
   const span=document.createElement('span');
   span.className='marea-sw';
   span.style.setProperty('--marea-i',String(Math.min(index,20)));
   span.textContent=part;
   fragment.appendChild(span);
  }
  if(!changed)return;
  // When inside flex/grid, wrap all spans in a container to preserve spacing.
  if(keepTogether){
   const container=document.createElement('span');
   container.className='marea-sw-group';
   container.appendChild(fragment);
   node.replaceWith(container);
  }else{
   node.replaceWith(fragment);
  }
}

 function processScope(scope: ParentNode){
  if(!scope)return;
  if(scope instanceof HTMLElement&&scope.matches(SKIP_SELECTOR))return;
  const walker=document.createTreeWalker(scope,NodeFilter.SHOW_TEXT,{
   acceptNode(node){
    const value=node.nodeValue||'';
    if(!value.trim())return NodeFilter.FILTER_REJECT;
    const parent=node.parentElement;
    if(!parent)return NodeFilter.FILTER_REJECT;
    if(parent.closest('.marea-sw'))return NodeFilter.FILTER_REJECT;
    if(parent.closest(SKIP_SELECTOR))return NodeFilter.FILTER_REJECT;
    return NodeFilter.FILTER_ACCEPT;
   },
  });
  const nodes:Text[]=[];
  while(walker.nextNode())nodes.push(walker.currentNode as Text);
  const counts=new Map<HTMLElement,number>();
  for(const node of nodes){
   if(!node.isConnected)continue;
   const parent=node.parentElement;
   if(!parent)continue;
   const block=parent.closest<HTMLElement>(BLOCK_SELECTOR)??parent.closest<HTMLElement>(FALLBACK_BLOCK)??parent;
   if(!block||!root.contains(block))continue;
   markBlock(block);
   wrapText(node,block,counts);
  }
 }

 // Re-attach to already split blocks (e.g. after a development effect replay).
 root.querySelectorAll<HTMLElement>('.marea-stagger-active').forEach(observe);
 processScope(root);

 // Admin collection edits rewrite parts of the home markup; split new text too.
 let timer=0;
 const isOwnNode=(node:Node)=>{
  if(node.nodeType===Node.TEXT_NODE)return !(node.nodeValue||'').trim();
  if(node.nodeType===Node.ELEMENT_NODE){
   const el=node as HTMLElement;
   return el.classList.contains('marea-sw')||el.classList.contains('marea-vapour-canvas');
  }
  return false;
 };
 const mo=new MutationObserver(records=>{
  const added:Node[]=[];
  for(const record of records){
   for(const node of Array.from(record.addedNodes)){
    if(!isOwnNode(node))added.push(node);
   }
  }
  if(!added.length)return;
  clearTimeout(timer);
  timer=window.setTimeout(()=>{
   for(const node of added){
    if(!node.isConnected)continue;
    if(node.nodeType===Node.ELEMENT_NODE)processScope(node as HTMLElement);
    else if(node.nodeType===Node.TEXT_NODE&&node.parentElement)processScope(node.parentElement);
   }
  },70);
 });
 mo.observe(root,{childList:true,subtree:true});

 return ()=>{
  clearTimeout(timer);
  mo.disconnect();
  io?.disconnect();
  observed.clear();
 };
}

export function initHomeEffects(root: HTMLElement){
 if(!motionAllowed())return ()=>{};
 const stopVapour=initVapour(root);
 const stopStagger=initStagger(root);
 return ()=>{stopVapour();stopStagger()};
}
