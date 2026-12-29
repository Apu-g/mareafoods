'use client';
import {useEffect,useRef,useState} from 'react';
import {CalendarClock,CalendarDays,Check,ChevronDown,ChevronLeft,ChevronRight,Clock3,MessageCircle,Phone,RefreshCw,ShoppingBasket,X} from 'lucide-react';

type InquiryItem={id:string;name?:string;quantity:number;unit:string;supplyType?:'frozen'|'fresh'};
type Inquiry={
 requestId:string;name:string;phone:string;business?:string;email?:string;message?:string;
 items?:InquiryItem[];requestType?:'frozen'|'fresh'|'any';requestText?:string;channel?:'whatsapp'|'web';
 status?:string;createdAt:string;
};
type PageInfo={limit:number;offset:number;hasMore:boolean;nextOffset:number|null};
type StatusFilter='all'|'pending'|'reviewed';
type Counts={pending:number;reviewed:number;all:number};
const LIMIT=25;
const dateFormat=new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'});
const dayLabelFormat=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const monthLabelFormat=new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric',timeZone:'UTC'});
const WEEKDAYS=['S','M','T','W','T','F','S'];
function formatDate(value:string){const date=new Date(value);return Number.isNaN(date.getTime())?'Date unavailable':dateFormat.format(date)}
function labelType(type?:Inquiry['requestType']){return type==='fresh'?'Fresh Catch':type==='frozen'?'Frozen Seafood':'General seafood'}
function phoneHref(value:string){const digits=value.replace(/\D/g,'');return digits.length>=8&&digits.length<=15?'tel:'+(value.startsWith('+')?'+':'')+digits:undefined}
function isReviewed(r:Inquiry){return r.status==='reviewed'}
function kolkataToday(){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const pick=(type:string)=>parts.find(p=>p.type===type)?.value||'';
 return pick('year')+'-'+pick('month')+'-'+pick('day');
}
function dateKey(year:number,month:number,day:number){return String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0')}
function monthInfo(month:string){
 const [y,m]=month.split('-').map(Number);
 return {year:y,month:m,days:new Date(Date.UTC(y,m,0)).getUTCDate(),firstWeekday:new Date(Date.UTC(y,m-1,1)).getUTCDay()};
}
function shiftMonth(month:string,delta:number){
 const [y,m]=month.split('-').map(Number);
 const date=new Date(Date.UTC(y,m-1+delta,1));
 return String(date.getUTCFullYear()).padStart(4,'0')+'-'+String(date.getUTCMonth()+1).padStart(2,'0');
}
function formatDayKey(key:string){
 const [y,m,d]=key.split('-').map(Number);
 return dayLabelFormat.format(new Date(Date.UTC(y,m-1,d)));
}

export default function AdminInquiries({onUnauthorized}:{onUnauthorized:()=>void}){
 const [offset,setOffset]=useState(0);
 const [revision,setRevision]=useState(0);
 const [records,setRecords]=useState<Inquiry[]>([]);
 const [pagination,setPagination]=useState<PageInfo>({limit:LIMIT,offset:0,hasMore:false,nextOffset:null});
 const [counts,setCounts]=useState<Counts|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [actionError,setActionError]=useState('');
 const [statusFilter,setStatusFilter]=useState<StatusFilter>('all');
 const [selectedDate,setSelectedDate]=useState('');
 const [calendarOpen,setCalendarOpen]=useState(false);
 const [viewMonth,setViewMonth]=useState(()=>kolkataToday().slice(0,7));
 const [dayCounts,setDayCounts]=useState<Record<string,number>>({});
 const [updatingId,setUpdatingId]=useState('');
 const calendarRef=useRef<HTMLDivElement>(null);
 const triggerRef=useRef<HTMLButtonElement>(null);

 useEffect(()=>{
  const controller=new AbortController();
  setLoading(true);setError('');
  async function load(){
   try{
    const params=new URLSearchParams({limit:String(LIMIT),offset:String(offset)});
    if(statusFilter!=='all')params.set('status',statusFilter);
    if(selectedDate)params.set('date',selectedDate);
    const response=await fetch('/api/admin/inquiries?'+params.toString(),{cache:'no-store',credentials:'same-origin',signal:controller.signal});
    if(controller.signal.aborted)return;
    if(response.status===401){onUnauthorized();return}
    const data=await response.json().catch(()=>null);
    if(!response.ok)throw new Error(data?.error||'Unable to load enquiries. Please try again.');
    if(!Array.isArray(data?.inquiries)||!data?.pagination)throw new Error('Unexpected enquiry response.');
    if(!controller.signal.aborted){
     setRecords(data.inquiries);
     setPagination(data.pagination);
     setCounts(data.counts&&typeof data.counts==='object'?data.counts:null);
    }
   }catch(error){if(!controller.signal.aborted)setError(error instanceof Error?error.message:'Unable to load enquiries.')}
   finally{if(!controller.signal.aborted)setLoading(false)}
  }
  void load();
  return ()=>controller.abort();
 },[offset,revision,statusFilter,selectedDate,onUnauthorized]);

 useEffect(()=>{
  if(!calendarOpen)return;
  const controller=new AbortController();
  const params=new URLSearchParams({month:viewMonth,status:statusFilter});
  fetch('/api/admin/inquiries/dates?'+params.toString(),{cache:'no-store',credentials:'same-origin',signal:controller.signal})
   .then(res=>{if(res.status===401){onUnauthorized();return null}return res.ok?res.json():null})
   .then(data=>{if(!controller.signal.aborted&&data&&typeof data.days==='object')setDayCounts(data.days)})
   .catch(()=>{});
  return ()=>controller.abort();
 },[calendarOpen,viewMonth,statusFilter,revision,onUnauthorized]);

 useEffect(()=>{
  if(!calendarOpen)return;
  const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setCalendarOpen(false);triggerRef.current?.focus()}};
  const outside=(e:PointerEvent)=>{
   const target=e.target;
   if(target instanceof Node&&!calendarRef.current?.contains(target)&&!triggerRef.current?.contains(target))setCalendarOpen(false);
  };
  document.addEventListener('keydown',escape);
  document.addEventListener('pointerdown',outside);
  return ()=>{document.removeEventListener('keydown',escape);document.removeEventListener('pointerdown',outside)};
 },[calendarOpen]);

 const refresh=()=>setRevision(value=>value+1);
 const changeStatusFilter=(next:StatusFilter)=>{if(next===statusFilter)return;setStatusFilter(next);setOffset(0);setActionError('')};
 const openCalendar=()=>{
  if(!calendarOpen)setViewMonth(selectedDate?selectedDate.slice(0,7):kolkataToday().slice(0,7));
  setCalendarOpen(v=>!v);
 };
 const pickDate=(key:string)=>{
  setSelectedDate(key===selectedDate?'':key);
  setOffset(0);
  setCalendarOpen(false);
  setActionError('');
 };
 const clearFilters=()=>{setStatusFilter('all');setSelectedDate('');setOffset(0);setActionError('')};
 const filtered=statusFilter!=='all'||Boolean(selectedDate);

 async function toggleStatus(record:Inquiry){
  if(updatingId)return;
  const next=isReviewed(record)?'pending':'reviewed';
  setUpdatingId(record.requestId);setActionError('');
  try{
   const res=await fetch('/api/admin/inquiries/'+encodeURIComponent(record.requestId),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:next})});
   if(res.status===401){onUnauthorized();return}
   const data=await res.json().catch(()=>({}));
   if(!res.ok)throw new Error(data.error||'Could not update the enquiry.');
   setRecords(list=>list.map(x=>x.requestId===record.requestId?{...x,status:next}:x));
   setCounts(c=>{
    if(!c)return c;
    const wasReviewed=isReviewed(record);
    return {pending:c.pending+(next==='pending'?1:-1),reviewed:c.reviewed+(next==='reviewed'?1:-1),all:c.all};
   });
   if(statusFilter!=='all'&&statusFilter!==next)setRevision(v=>v+1);
   else if(selectedDate)setRevision(v=>v+1);
  }catch(err){setActionError(err instanceof Error?err.message:'Could not update the enquiry.')}
  finally{setUpdatingId('')}
 }

 const today=kolkataToday();
 const {year,month,days,firstWeekday}=monthInfo(viewMonth);
 const cells:({key:string;day:number}|null)[]=[];
 for(let i=0;i<firstWeekday;i++)cells.push(null);
 for(let d=1;d<=days;d++)cells.push({key:dateKey(year,month,d),day:d});

 return <section className="admin-panel admin-inquiries" aria-label="Customer enquiries">
  <div className="admin-panel-head">
   <div><p className="admin-kicker">Customer enquiries</p><h2>Availability &amp; quote requests</h2><p className="admin-inquiry-intro">Contact details and requests saved before customers are sent to WhatsApp. A saved record does not confirm that a WhatsApp message was sent.</p></div>
   <button type="button" className="admin-btn admin-refresh ghost" onClick={refresh} disabled={loading}><RefreshCw size={16}/> {loading?'Refreshing…':'Refresh enquiries'}</button>
  </div>

  <div className="admin-inquiry-toolbar">
   <div className="admin-status-pills" role="group" aria-label="Filter enquiries by follow-up status">
    {(['all','pending','reviewed'] as const).map(status=><button
     key={status}
     type="button"
     className={'admin-status-pill '+(statusFilter===status?'selected ':'')+status}
     aria-pressed={statusFilter===status}
     onClick={()=>changeStatusFilter(status)}
    >
     {status==='all'?'All enquiries':status==='pending'?'Pending':'Reviewed'}
     {counts&&<b>{status==='all'?counts.all:status==='pending'?counts.pending:counts.reviewed}</b>}
    </button>)}
   </div>
   <div className="admin-date-filter">
    <button
     ref={triggerRef}
     type="button"
     className={'admin-date-trigger'+(selectedDate?' has-date':'')}
     aria-haspopup="dialog"
     aria-expanded={calendarOpen}
     aria-label={selectedDate?'Change enquiry date filter, '+formatDayKey(selectedDate):'Filter enquiries by date'}
     onClick={openCalendar}
    >
     <CalendarDays size={17}/>
     <span>{selectedDate?formatDayKey(selectedDate):'All dates'}</span>
     <ChevronDown size={15}/>
    </button>
    {selectedDate&&<button type="button" className="admin-date-clear" aria-label="Clear date filter" onClick={()=>{setSelectedDate('');setOffset(0)}}><X size={15}/></button>}
    {calendarOpen&&<div className="admin-calendar" ref={calendarRef} role="dialog" aria-label="Choose a date to filter enquiries">
     <div className="admin-calendar-waves" aria-hidden="true"><span/><span/><span/></div>
     <div className="admin-calendar-head">
      <button type="button" className="admin-calendar-nav" aria-label="Previous month" onClick={()=>setViewMonth(m=>shiftMonth(m,-1))}><ChevronLeft size={18}/></button>
      <strong>{monthLabelFormat.format(new Date(Date.UTC(year,month-1,1)))}</strong>
      <button type="button" className="admin-calendar-nav" aria-label="Next month" onClick={()=>setViewMonth(m=>shiftMonth(m,1))}><ChevronRight size={18}/></button>
     </div>
     <div className="admin-calendar-weekdays" aria-hidden="true">{WEEKDAYS.map((w,i)=><span key={i}>{w}</span>)}</div>
     <div className="admin-calendar-grid">
      {cells.map((cell,i)=>cell?<button
       key={cell.key}
       type="button"
       className={'admin-calendar-day'+(selectedDate===cell.key?' selected':'')+(today===cell.key?' today':'')+(dayCounts[cell.key]?' has-enquiries':'')}
       aria-label={formatDayKey(cell.key)+(dayCounts[cell.key]?' — '+dayCounts[cell.key]+' enquiries':'')}
       aria-pressed={selectedDate===cell.key}
       onClick={()=>pickDate(cell.key)}
      >
       <span>{cell.day}</span>
       {dayCounts[cell.key]?<i aria-hidden="true">{dayCounts[cell.key]}</i>:null}
      </button>:<span key={'blank-'+i} className="admin-calendar-blank" aria-hidden="true"/>)}
     </div>
     <div className="admin-calendar-foot">
      <button type="button" className="admin-calendar-link" onClick={()=>pickDate(today)}>Today</button>
      <button type="button" className="admin-calendar-link" onClick={()=>{setSelectedDate('');setOffset(0);setCalendarOpen(false)}}>Show all dates</button>
     </div>
    </div>}
   </div>
  </div>

  {actionError&&<p className="admin-error" role="alert">{actionError}</p>}
  {error&&<p className="admin-error" role="alert">{error}</p>}
  {loading&&<p className="admin-empty" role="status">Loading customer enquiries…</p>}
  {!loading&&!error&&records.length===0&&<div className="admin-enquiry-empty">
   <MessageCircle size={30}/>
   <h3>{filtered?'No enquiries match these filters':'No enquiries on this page'}</h3>
   <p>{filtered?'Try another status or date, or show all enquiries.':'New customer quote and availability requests will appear here.'}</p>
   {filtered&&<button type="button" className="admin-btn ghost admin-refresh" onClick={clearFilters}>Clear filters</button>}
  </div>}
  {!loading&&!error&&records.length>0&&<>
   <p className="admin-inquiry-count" role="status">Showing {offset+1}–{offset+records.length} enquiries{statusFilter!=='all'?' · '+statusFilter:' · all statuses'}{selectedDate?' · '+formatDayKey(selectedDate):''} · newest first</p>
   <div className="admin-enquiry-grid">
    {records.map(r=>{
     const reviewed=isReviewed(r);
     const busy=updatingId===r.requestId;
     return <article className={'admin-enquiry-card'+(reviewed?' is-reviewed':'')} key={r.requestId}>
      <div className="admin-enquiry-top">
       <div><span className="admin-enquiry-channel">{r.channel==='whatsapp'?<MessageCircle size={14}/>:<ShoppingBasket size={14}/>} {r.channel==='whatsapp'?'WhatsApp enquiry':'Website enquiry'}</span><h3>{r.name}</h3></div>
       <span className="admin-enquiry-type">{labelType(r.requestType)}</span>
      </div>
      <div className="admin-enquiry-followup">
       <span className={'admin-enquiry-status '+(reviewed?'reviewed':'pending')}>{reviewed?<Check size={14}/>:<Clock3 size={14}/>} {reviewed?'Reviewed':'Pending'}</span>
       <button
        type="button"
        className={'admin-followup-btn '+(reviewed?'to-pending':'to-reviewed')}
        onClick={()=>void toggleStatus(r)}
        disabled={busy||updatingId!==''}
       >
        {busy?'Saving…':reviewed?'Mark pending':'Mark reviewed'}
       </button>
      </div>
      <div className="admin-enquiry-contact">
       <a href={phoneHref(r.phone)} aria-label={'Call '+r.name}><Phone size={16}/> {r.phone}</a>
       {r.business&&<span>{r.business}</span>}
       {r.email&&<span>{r.email}</span>}
      </div>
      {r.requestText&&<div className="admin-enquiry-copy"><strong>Availability request</strong><p>{r.requestText}</p></div>}
      {!!r.items?.length&&<div className="admin-enquiry-copy"><strong>Quote basket</strong><ul>{r.items.map((item,index)=><li key={item.id+'-'+index}><span>{item.name||item.id}{item.supplyType&&<small className="admin-enquiry-line-type">{labelType(item.supplyType)}</small>}</span><b>{item.quantity} {item.unit}</b></li>)}</ul></div>}
      {r.message&&<div className="admin-enquiry-copy"><strong>Notes</strong><p>{r.message}</p></div>}
      <div className="admin-enquiry-meta"><span><CalendarClock size={14}/> {formatDate(r.createdAt)}</span><span className="admin-enquiry-reference" title={r.requestId}>Ref: {r.requestId.slice(0,8).toUpperCase()}</span></div>
     </article>;
    })}
   </div>
  </>}
  <div className="admin-enquiry-pages">
   <button type="button" className="admin-btn ghost admin-refresh" disabled={loading||offset===0} onClick={()=>setOffset(Math.max(0,offset-LIMIT))}><ChevronLeft size={16}/> Previous</button>
   <span>Page {Math.floor(offset/LIMIT)+1}</span>
   <button type="button" className="admin-btn ghost admin-refresh" disabled={loading||!!error||!pagination.hasMore||pagination.nextOffset===null} onClick={()=>setOffset(pagination.nextOffset??offset+LIMIT)}>Next <ChevronRight size={16}/></button>
  </div>
 </section>
}
