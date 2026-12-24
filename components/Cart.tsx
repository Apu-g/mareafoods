'use client';
import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode,type FormEvent} from 'react';
import {ShoppingBag,X,Plus,Minus,ArrowRight,MessageCircle,CheckCircle2,Trash2,Image,Share2,Clock3} from 'lucide-react';
import {WHATSAPP,type Product} from '@/lib/catalog';
import {getBasketType,labelSupply,normalizeMobile,publicPhotoUrl,supplyType,validLead,whatsappLink,whatsappText,type RequestType,type InquiryChannel,type ShareLine} from './shop-inquiry';
import {productPhotoPath} from './product-photo';
type Unit=ShareLine['unit'];
type Line=ShareLine;
type Draft={name:string;business:string;phone:string;email:string;message:string;requestText:string;requestType:RequestType};
type Pending={id:string;fingerprint:string};
type Completion={reference:string;channel:InquiryChannel;text:string;href:string;truncated:boolean;photoPaths:string[];mode:'basket'|'custom'};
type CartContextType={lines:Line[];count:number;ready:boolean;reconcile:(products:Product[])=>void;add:(p:Product)=>void;open:()=>void;inquire:(type?:RequestType,text?:string)=>void};
const CartContext=createContext<CartContextType|null>(null);
export const useCart=()=>{const c=useContext(CartContext);if(!c)throw new Error('Cart context missing');return c};
const storageKey='marea-basket-v1',draftKey='marea-inquiry-draft-v1',pendingKey='marea-inquiry-pending-v1',savedKey='marea-inquiry-saved-v1';
const MAX_LINES=50;
const defaultDraft:Draft={name:'',business:'',phone:'',email:'',message:'',requestText:'',requestType:'any'};
function safeGet(key:string){try{return JSON.parse(sessionStorage.getItem(key)||'null')}catch{return null}}
function safeSet(key:string,value:unknown){try{if(value===null)sessionStorage.removeItem(key);else sessionStorage.setItem(key,JSON.stringify(value))}catch{}}
function readDraft():Draft{
 const v=safeGet(draftKey);if(!v||typeof v!=='object')return defaultDraft;
 const pick=(key:string,max:number)=>typeof v[key]==='string'?v[key].slice(0,max):'';
 return {name:pick('name',100),business:pick('business',120),phone:pick('phone',25),email:pick('email',150),message:pick('message',600),requestText:pick('requestText',600),requestType:v.requestType==='fresh'||v.requestType==='frozen'?v.requestType:'any'};
}
function isLine(x:unknown):x is Line {if(!x||typeof x!=='object')return false;const v=x as Line;return typeof v.id==='string'&&typeof v.name==='string'&&v.name.length>0&&Number.isInteger(v.quantity)&&v.quantity>0&&v.quantity<=1000&&['kg','packs','cartons'].includes(v.unit)}
function readLines():Line[]{try{
 const values:unknown=JSON.parse(localStorage.getItem(storageKey)||'[]');
 if(!Array.isArray(values))return [];
 const unique=new Map<string,Line>();
 for(const v of values){if(!isLine(v))continue;if(!unique.has(v.id))unique.set(v.id,{id:v.id,name:v.name,quantity:v.quantity,unit:v.unit,supplyType:supplyType(v.supplyType),photoPath:typeof v.photoPath==='string'?v.photoPath.slice(0,1000):null});if(unique.size>=MAX_LINES)break}
 return Array.from(unique.values());
}catch{return []}}
function newRequestId(){
 if(typeof crypto.randomUUID==='function')return crypto.randomUUID();
 const a=crypto.getRandomValues(new Uint8Array(16));a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;
 const id=Array.from(a,x=>x.toString(16).padStart(2,'0')).join('');
 return id.slice(0,8)+'-'+id.slice(8,12)+'-'+id.slice(12,16)+'-'+id.slice(16,20)+'-'+id.slice(20);
}
function canShareFiles(){try{return typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&navigator.canShare({files:[new File(['x'],'sample.jpg',{type:'image/jpeg'})]})}catch{return false}}
export function CartProvider({children}:{children:ReactNode}){
 const [lines,setLines]=useState<Line[]>([]),[draft,setDraft]=useState(defaultDraft),[ready,setReady]=useState(false),[shown,setShown]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
 const [mode,setMode]=useState<'basket'|'custom'>('basket'),[complete,setComplete]=useState<Completion|null>(null),[canShare,setCanShare]=useState(false),[files,setFiles]=useState<File[]>([]),[preparing,setPreparing]=useState(false),[shareStatus,setShareStatus]=useState('');
 const dialog=useRef<HTMLDialogElement>(null),pending=useRef<Pending|null>(null),previousFocus=useRef<HTMLElement|null>(null),sending=useRef(false),userOpened=useRef(false);
 const clearComplete=useCallback(()=>{setComplete(null);safeSet(savedKey,null);setStatus('');setFiles([]);setShareStatus('')},[]);
 useEffect(()=>{
  setLines(readLines());setDraft(readDraft());const p=safeGet(pendingKey);if(typeof p?.id==='string'&&typeof p?.fingerprint==='string')pending.current=p;
  const c=safeGet(savedKey);if(c&&typeof c.reference==='string'&&typeof c.text==='string'&&typeof c.href==='string'&&Array.isArray(c.photoPaths)&&(c.channel==='whatsapp'||c.channel==='web')&&(c.mode==='basket'||c.mode==='custom')){
   // Never trust stored navigation URLs; reconstruct from the saved text and configured phone.
   const link=whatsappLink(WHATSAPP,c.text,c.reference);
   if(!userOpened.current){setComplete({...c,...link});setMode(c.mode);setShown(c.channel==='whatsapp'&&/^\/shop(?:\/|$)/.test(location.pathname))}
  }
  setCanShare(canShareFiles());setReady(true);
  if(window.location.pathname.startsWith('/shop')&&new URLSearchParams(window.location.search).get('basket')==='open')setShown(true)
 },[]);
 useEffect(()=>{if(ready)try{localStorage.setItem(storageKey,JSON.stringify(lines))}catch{}},[lines,ready]);
 useEffect(()=>{if(ready)safeSet(draftKey,draft)},[draft,ready]);
 useEffect(()=>{if(shown&&!dialog.current?.open){previousFocus.current=document.activeElement as HTMLElement;dialog.current?.showModal()}else if(!shown&&dialog.current?.open)dialog.current?.close()},[shown]);
 const open=useCallback(()=>{if(sending.current)return;userOpened.current=true;if(complete?.mode==='custom')clearComplete();setMode('basket');setShown(true)},[complete?.mode,clearComplete]);
 const inquire=useCallback((type:RequestType='any',text?:string)=>{
  if(sending.current)return;userOpened.current=true;clearComplete();setMode('custom');setDraft(d=>({...d,requestType:type,...(text!==undefined?{requestText:text.slice(0,600)}:{})}));setShown(true)
 },[clearComplete]);
 const clearDraft=()=>{if(sending.current)return;clearComplete();setDraft({...defaultDraft});pending.current=null;safeSet(pendingKey,null);safeSet(draftKey,null)};
 const reconcile=useCallback((products:Product[])=>{
  const byId=new Map(products.map(p=>[p.id,p]));
  setLines(old=>{
   let changed=false;
   const next=old.map(line=>{const p=byId.get(line.id);if(!p)return line;
    const name=p.name,type=supplyType(p.supplyType),photo=productPhotoPath(p);
    if(name===line.name&&type===line.supplyType&&photo===line.photoPath)return line;
    changed=true;return {...line,name,supplyType:type,photoPath:photo}
   });return changed?next:old
  })
 },[]);
 const close=()=>{setShown(false);if(dialog.current?.open)dialog.current.close();previousFocus.current?.focus()};
 const change=(key:keyof Draft,value:string)=>{if(sending.current)return;clearComplete();setDraft(d=>({...d,[key]:value}))};
 const add=(p:Product)=>{
  if(sending.current||p.active===false)return;
  if(!lines.some(x=>x.id===p.id)&&lines.length>=MAX_LINES){setStatus('Your basket supports up to 50 products. Remove an item before adding another.');open();return}
  clearComplete();setLines(old=>old.some(x=>x.id===p.id)?old.map(x=>x.id===p.id?{...x,name:p.name,supplyType:supplyType(p.supplyType),photoPath:productPhotoPath(p),quantity:Math.min(1000,x.quantity+1)}:x):old.length>=MAX_LINES?old:[...old,{id:p.id,name:p.name,quantity:1,unit:p.category==='ready'?'packs':'kg',supplyType:supplyType(p.supplyType),photoPath:productPhotoPath(p)}]);open()
 };
 const modify=(id:string,patch:Partial<Line>)=>{if(sending.current)return;clearComplete();setLines(old=>old.map(x=>x.id===id?{...x,...patch}:x))};
 const remove=(id:string)=>{if(sending.current)return;clearComplete();setLines(old=>old.filter(x=>x.id!==id))};
 const count=lines.length,items=mode==='basket'?lines:[];
 const isValid=validLead(draft.name,draft.phone)&&(mode==='basket'?items.length>0:draft.requestText.trim().length>0);
 async function send(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(sending.current||!isValid)return;
  const channel:InquiryChannel=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('data-channel')==='web'?'web':'whatsapp';
  const phone=normalizeMobile(draft.phone);if(!phone)return;
  const requestType=mode==='custom'?draft.requestType:getBasketType(items);
  const requestText=mode==='custom'?draft.requestText.trim():'';
  const body={name:draft.name.trim(),business:draft.business.trim(),phone,email:draft.email.trim(),message:draft.message.trim(),requestText,requestType,channel,items:items.map(({id,quantity,unit})=>({id,quantity,unit}))};
  const fingerprint=JSON.stringify(body);
  sending.current=true;setBusy(true);setStatus('');
  const controller=new AbortController();const timer=window.setTimeout(()=>controller.abort(),15000);
  try{
   if(pending.current?.fingerprint!==fingerprint){pending.current={fingerprint,id:newRequestId()};safeSet(pendingKey,pending.current)}
   const res=await fetch('/api/inquiries',{method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,body:JSON.stringify({...body,requestId:pending.current.id})});
   const data=await res.json().catch(()=>null);
   if(!res.ok)throw new Error(data?.error||'Unable to save your inquiry. No WhatsApp conversation was opened. Please retry.');
   if(!data?.ok||typeof data.reference!=='string')throw new Error('Unexpected response. Your draft is preserved; please retry.');
   const text=whatsappText({reference:data.reference,name:body.name,phone,requestType,requestText,message:body.message,items,origin:location.origin});
   const link=whatsappLink(WHATSAPP,text,data.reference);
   const saved:Completion={reference:data.reference,channel,text,...link,photoPaths:[...new Set(items.flatMap(item=>item.photoPath?[item.photoPath]:[]))],mode};
   setComplete(saved);safeSet(savedKey,saved);
   if(channel==='web'){
    if(mode==='basket')setLines([]);setStatus('Your inquiry was saved. Marea Foods can now follow up.');
   }else{
    setStatus('Your inquiry was saved. Tap Send in WhatsApp to share your request.');
    // Navigate only AFTER the server confirms persistence. The saved fallback is available on return.
    try{window.location.assign(saved.href)}catch{}
   }
  }catch(err){
   setStatus(err instanceof Error&&err.name==='AbortError'?'The request timed out. Your draft is preserved; please retry.':err instanceof Error?err.message:'Could not save your inquiry. Please retry.');
  }finally{window.clearTimeout(timer);sending.current=false;setBusy(false)}
 }
 async function preparePhotos(){
  if(!complete||preparing||!canShare)return;
  setPreparing(true);setFiles([]);setShareStatus('');
  const selected=complete.photoPaths.slice(0,5);let total=0;const prepared:File[]=[];
  try{
   for(const path of selected){
    let url:URL;try{url=new URL(path,location.origin)}catch{continue}
    if(url.origin!==location.origin&&!publicPhotoUrl(path,location.origin))continue;
    const controller=new AbortController();const timer=window.setTimeout(()=>controller.abort(),6000);
    try{
     const res=await fetch(url.href,{credentials:url.origin===location.origin?'same-origin':'omit',signal:controller.signal});
     if(!res.ok||Number(res.headers.get('content-length')||0)>5_000_000)continue;
     const blob=await res.blob();if(!/^image\/(jpeg|png|webp|gif|avif)$/.test(blob.type)||blob.size>5_000_000||total+blob.size>12_000_000)continue;
     total+=blob.size;prepared.push(new File([blob],'marea-seafood-'+(prepared.length+1)+'.'+(blob.type==='image/jpeg'?'jpg':blob.type.split('/')[1]),{type:blob.type}));
    }catch{}finally{window.clearTimeout(timer)}
   }
   setFiles(prepared);setShareStatus(prepared.length?prepared.length+' image(s) ready. Choose your preferred app to share.':'No shareable image files were available. Use the photo links in your message.');
  }finally{setPreparing(false)}
 }
 async function sharePhotos(){try{if(!files.length||!navigator.canShare?.({files}))throw new Error();await navigator.share({title:'Marea Seafood inquiry '+complete?.reference,text:complete?.text,files})}catch(error){if(error instanceof Error&&error.name==='AbortError')return;setShareStatus('File sharing is not available on this device. Use your message or photo links.')}}

 return <CartContext.Provider value={{lines,count,ready,reconcile,add,open,inquire}}>{children}<dialog ref={dialog} className="cart-dialog" onClose={()=>{setShown(false);previousFocus.current?.focus()}} onCancel={()=>setShown(false)} onClick={e=>{if(e.target===e.currentTarget)close()}} aria-label={mode==='custom'?'Custom seafood inquiry':'Quote basket'}><div className="cart-panel"><div className="cart-head"><div><p className="small-label">{mode==='custom'?'Sourced for you':'Your selection'}</p><h2>{mode==='custom'?'Custom inquiry':<>Quote basket <span>({count})</span></>}</h2></div><button type="button" className="icon-btn" aria-label="Close basket" onClick={close}><X size={25}/></button></div>
 <div className="cart-body">
 {complete?<div className="cart-success">
  <CheckCircle2 size={42}/><h3>Inquiry saved</h3><p role="status">Your reference is <strong>{complete.reference}</strong>. {complete.channel==='whatsapp'?'Continue in WhatsApp and tap Send to share your request.':'Marea Foods can now follow up.'}</p>
  {complete.channel==='whatsapp'&&<><a className="button gold full" href={complete.href}><MessageCircle size={19}/> Open WhatsApp <ArrowRight size={17}/></a>
   <p className="cart-share-note">WhatsApp opens with prefilled text and public product photo links where available. It does not auto-send or attach images.</p>
   {complete.truncated&&<p className="cart-share-note">Your full inquiry is long. The WhatsApp link carries your saved reference; copy the full details below if needed.</p>}
   <details className="cart-message-preview"><summary>View or copy inquiry message</summary><textarea aria-label="Inquiry message" readOnly value={complete.text} rows={6}/><button type="button" className="button outline full" onClick={()=>{void navigator.clipboard?.writeText(complete.text).then(()=>setShareStatus('Message copied.')).catch(()=>setShareStatus('Select and copy the message above.'))}}>Copy message</button></details>
   {canShare&&complete.photoPaths.length>0&&<div className="cart-photo-share"><button className="button outline full" type="button" disabled={preparing} onClick={()=>void preparePhotos()}><Image size={17}/>{preparing?'Preparing images…':'Prepare photo files'}</button>{files.length>0&&<button className="button outline full" type="button" onClick={()=>void sharePhotos()}><Share2 size={17}/> Share prepared photos</button>}<p className="cart-share-note">Optional: choose a compatible app in your device’s share sheet; attachments are never sent automatically.</p></div>}
   {shareStatus&&<p role="status" className="status">{shareStatus}</p>}
  </>}
  <button type="button" className="button outline full" onClick={clearComplete}>Edit request</button><button type="button" className="button outline full" onClick={clearDraft}>Start new inquiry — clear contact details</button><button type="button" className="button outline full" onClick={close}>Continue browsing</button>
 </div>:mode==='basket'&&items.length===0?<div className="empty-state"><ShoppingBag size={40}/><h3>Start with your favourites</h3><p>Add seafood to build a personalised request, or tell us what you are looking for.</p><button type="button" className="button gold" onClick={()=>inquire('any')}>Request availability &amp; pricing</button><button type="button" className="button outline" onClick={close}>Continue browsing</button></div>:<>
 {mode==='basket'&&<div className="cart-items">{items.map(l=><div key={l.id} className="cart-line"><div><strong>{l.name}</strong><p>{labelSupply(l.supplyType)} · Price on request</p></div><button type="button" className="icon-btn" aria-label={'Remove '+l.name} disabled={busy} onClick={()=>remove(l.id)}><Trash2 size={18}/></button><div className="quantity"><button type="button" disabled={busy||l.quantity<=1} onClick={()=>modify(l.id,{quantity:l.quantity-1})} aria-label={'Decrease '+l.name}><Minus size={15}/></button><span>{l.quantity}</span><button type="button" disabled={busy||l.quantity>=1000} onClick={()=>modify(l.id,{quantity:l.quantity+1})} aria-label={'Increase '+l.name}><Plus size={15}/></button></div><select aria-label={'Unit for '+l.name} value={l.unit} disabled={busy} onChange={e=>modify(l.id,{unit:e.target.value as Unit})}><option value="kg">kg</option><option value="packs">packs</option><option value="cartons">cartons</option></select></div>)}</div>}
 <div className="cart-procurement"><Clock3 size={21}/><p><strong>Plan one day ahead</strong><br/>Procurement requires at least one day’s advance notice. Final availability, pack size, pricing and delivery are confirmed by our team.</p></div>
 {mode==='basket'&&<button type="button" className="cart-custom-link" disabled={busy} onClick={()=>inquire(getBasketType(items))}>Looking for something not listed? Request a custom quote <ArrowRight size={16}/></button>}
 <form onSubmit={send} className="inquiry-form inquiry-form-v2">
  {mode==='custom'&&<><label className="inquiry-full">Seafood type<select disabled={busy} value={draft.requestType} onChange={e=>change('requestType',e.target.value)}><option value="any">Fresh or frozen</option><option value="frozen">Frozen Seafood</option><option value="fresh">Fresh Catch Seafood</option></select></label><label className="inquiry-full">What seafood are you looking for?<textarea disabled={busy} name="requestText" required maxLength={600} rows={3} value={draft.requestText} onChange={e=>change('requestText',e.target.value)} placeholder="Species, quantity, preferred date, size or cut…"/></label></>}
  <label>Full name<input disabled={busy} name="name" autoComplete="name" required minLength={2} maxLength={100} value={draft.name} onChange={e=>change('name',e.target.value)} placeholder="Your name"/></label>
  <label>Mobile number<input disabled={busy} name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={25} aria-invalid={draft.phone.length>0&&!normalizeMobile(draft.phone)} value={draft.phone} onChange={e=>change('phone',e.target.value)} placeholder="+91 98765 43210"/></label>
  <label>Business (optional)<input disabled={busy} name="business" autoComplete="organization" maxLength={120} value={draft.business} onChange={e=>change('business',e.target.value)} placeholder="Company or restaurant"/></label>
  <label>Email (optional)<input disabled={busy} name="email" type="email" autoComplete="email" maxLength={150} value={draft.email} onChange={e=>change('email',e.target.value)} placeholder="you@example.com"/></label>
  <label className="inquiry-full">Additional requirements<textarea disabled={busy} name="message" maxLength={600} rows={2} value={draft.message} onChange={e=>change('message',e.target.value)} placeholder="Preferred sizes, city, delivery requirements…"/></label>
  {!isValid&&<p className="cart-share-note inquiry-full">Enter your full name and a valid mobile number{mode==='custom'?', plus your seafood requirements':''}, to continue.</p>}
  <button className="button gold full" disabled={busy||!isValid} type="submit" data-channel="whatsapp"><MessageCircle size={19}/>{busy?'Saving inquiry…':'Continue with WhatsApp'} <ArrowRight size={17}/></button>
  <button className="button outline full" disabled={busy||!isValid} type="submit" data-channel="web">{busy?'Saving…':'Send online inquiry'} <ArrowRight size={17}/></button>
  {status&&<p className="status" role="alert">{status}</p>}
  <button type="button" className="cart-custom-link inquiry-full" disabled={busy} onClick={clearDraft}>Clear contact details</button><p className="cart-share-note inquiry-full">We save your name, mobile number and enquiry for Marea Foods to follow up. Your number is format-checked, not OTP-verified. You decide whether to send the prefilled WhatsApp message.</p>
 </form>
 </>}</div></div></dialog></CartContext.Provider>
}
export function AddButton({product,large=false}:{product:Product;large?:boolean}){const {add}=useCart();return <button className={large?'button gold':'add-btn'} type="button" disabled={product.active===false} onClick={()=>add(product)} aria-label={'Add '+product.name+' to basket'}><Plus size={large?19:18}/>{large?'Add to quote basket':'Add to basket'}</button>}
export function AskProductButton({product,className='market-secondary',children,onBeforeOpen}:{product:Product;className?:string;children?:ReactNode;onBeforeOpen?:()=>void}){const {inquire}=useCart();return <button className={className} type="button" onClick={()=>{onBeforeOpen?.();inquire(supplyType(product.supplyType),'Please confirm availability and pricing for '+product.name+'.')}}><MessageCircle size={18}/>{children||'Ask about this product'}</button>}
export function CartButton(){const {count,open}=useCart();return <button type="button" className="basket-button" aria-label={'Open quote basket, '+count+' products'} onClick={open}><ShoppingBag size={21}/><span>Basket</span><b>{count}</b></button>}
