'use client';
import {useEffect,useState} from 'react';
import {CalendarClock,ChevronLeft,ChevronRight,MessageCircle,Phone,RefreshCw,ShoppingBasket} from 'lucide-react';

type InquiryItem={id:string;name?:string;quantity:number;unit:string;supplyType?:'frozen'|'fresh'};
type Inquiry={
 requestId:string;name:string;phone:string;business?:string;email?:string;message?:string;
 items?:InquiryItem[];requestType?:'frozen'|'fresh'|'any';requestText?:string;channel?:'whatsapp'|'web';
 status?:string;createdAt:string;
};
type PageInfo={limit:number;offset:number;hasMore:boolean;nextOffset:number|null};
const LIMIT=25;
const dateFormat=new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'});
function formatDate(value:string){const date=new Date(value);return Number.isNaN(date.getTime())?'Date unavailable':dateFormat.format(date)}
function labelType(type?:Inquiry['requestType']){return type==='fresh'?'Fresh Catch':type==='frozen'?'Frozen Seafood':'General seafood'}
function phoneHref(value:string){const digits=value.replace(/\D/g,'');return digits.length>=8&&digits.length<=15?'tel:'+(value.startsWith('+')?'+':'')+digits:undefined}

export default function AdminInquiries({onUnauthorized}:{onUnauthorized:()=>void}){
 const [offset,setOffset]=useState(0);
 const [revision,setRevision]=useState(0);
 const [records,setRecords]=useState<Inquiry[]>([]);
 const [pagination,setPagination]=useState<PageInfo>({limit:LIMIT,offset:0,hasMore:false,nextOffset:null});
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 useEffect(()=>{
  const controller=new AbortController();
  setLoading(true);setError('');setRecords([]);
  async function load(){
   try{
    const response=await fetch('/api/admin/inquiries?limit='+LIMIT+'&offset='+offset,{cache:'no-store',credentials:'same-origin',signal:controller.signal});
    if(controller.signal.aborted)return;
    if(response.status===401){onUnauthorized();return}
    const data=await response.json().catch(()=>null);
    if(!response.ok)throw new Error(data?.error||'Unable to load enquiries. Please try again.');
    if(!Array.isArray(data?.inquiries)||!data?.pagination)throw new Error('Unexpected enquiry response.');
    if(!controller.signal.aborted){setRecords(data.inquiries);setPagination(data.pagination)}
   }catch(error){if(!controller.signal.aborted)setError(error instanceof Error?error.message:'Unable to load enquiries.')}
   finally{if(!controller.signal.aborted)setLoading(false)}
  }
  void load();
  return ()=>controller.abort();
 },[offset,revision,onUnauthorized]);
 const refresh=()=>setRevision(value=>value+1);
 return <section className="admin-panel admin-inquiries" aria-label="Customer enquiries">
  <div className="admin-panel-head">
   <div><p className="admin-kicker">Customer enquiries</p><h2>Availability &amp; quote requests</h2><p className="admin-inquiry-intro">Contact details and requests saved before customers are sent to WhatsApp. A saved record does not confirm that a WhatsApp message was sent.</p></div>
   <button type="button" className="admin-btn admin-refresh ghost" onClick={refresh} disabled={loading}><RefreshCw size={16}/> {loading?'Refreshing…':'Refresh enquiries'}</button>
  </div>
  {error&&<p className="admin-error" role="alert">{error}</p>}
  {loading&&<p className="admin-empty" role="status">Loading customer enquiries…</p>}
  {!loading&&!error&&records.length===0&&<div className="admin-enquiry-empty"><MessageCircle size={30}/><h3>No enquiries on this page</h3><p>New customer quote and availability requests will appear here.</p></div>}
  {!loading&&!error&&records.length>0&&<>
   <p className="admin-inquiry-count" role="status">Showing {offset+1}–{offset+records.length} enquiries · newest first</p>
   <div className="admin-enquiry-grid">
    {records.map(r=><article className="admin-enquiry-card" key={r.requestId}>
     <div className="admin-enquiry-top"><div><span className="admin-enquiry-channel">{r.channel==='whatsapp'?<MessageCircle size={14}/>:<ShoppingBasket size={14}/>} {r.channel==='whatsapp'?'WhatsApp enquiry':'Website enquiry'}</span><h3>{r.name}</h3></div><span className="admin-enquiry-type">{labelType(r.requestType)}</span></div>
     <div className="admin-enquiry-contact">
      <a href={phoneHref(r.phone)} aria-label={'Call '+r.name}><Phone size={16}/> {r.phone}</a>
      {r.business&&<span>{r.business}</span>}
      {r.email&&<span>{r.email}</span>}
     </div>
     {r.requestText&&<div className="admin-enquiry-copy"><strong>Availability request</strong><p>{r.requestText}</p></div>}
     {!!r.items?.length&&<div className="admin-enquiry-copy"><strong>Quote basket</strong><ul>{r.items.map((item,index)=><li key={item.id+'-'+index}><span>{item.name||item.id}{item.supplyType&&<small className="admin-enquiry-line-type">{labelType(item.supplyType)}</small>}</span><b>{item.quantity} {item.unit}</b></li>)}</ul></div>}
     {r.message&&<div className="admin-enquiry-copy"><strong>Notes</strong><p>{r.message}</p></div>}
     <div className="admin-enquiry-meta"><span><CalendarClock size={14}/> {formatDate(r.createdAt)}</span><span className="admin-enquiry-reference" title={r.requestId}>Ref: {r.requestId.slice(0,8).toUpperCase()}</span></div>
    </article>)}
   </div>
  </>}
  <div className="admin-enquiry-pages">
   <button type="button" className="admin-btn ghost admin-refresh" disabled={loading||offset===0} onClick={()=>setOffset(Math.max(0,offset-LIMIT))}><ChevronLeft size={16}/> Previous</button>
   <span>Page {Math.floor(offset/LIMIT)+1}</span>
   <button type="button" className="admin-btn ghost admin-refresh" disabled={loading||!!error||!pagination.hasMore||pagination.nextOffset===null} onClick={()=>setOffset(pagination.nextOffset??offset+LIMIT)}>Next <ChevronRight size={16}/></button>
  </div>
 </section>
}

