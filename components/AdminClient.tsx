'use client';
import {useCallback,useEffect,useMemo,useRef,useState,type ChangeEvent,type FormEvent} from 'react';
import {Lock,LogOut,Plus,Upload,Trash2,Pencil,Search,Check,Camera,IndianRupee,ImageOff} from 'lucide-react';
import {categories,formatPrice} from '@/lib/catalog';
import AdminInquiries from './AdminInquiries';
import {LayoutGrid,MessageCircle} from 'lucide-react';

type AdminProduct={id:string;name:string;category:string;categoryName:string;imageIndex:number;description:string;format:string;active:boolean;badge?:string;price:number;imageUrl?:string|null;supplyType?:'frozen'|'fresh'};
const MAX_BYTES=5*1024*1024;
const CATALOG_EVENT='marea-catalog-updated';
function announceCatalogueChange(){
 try{localStorage.setItem(CATALOG_EVENT,Date.now().toString())}catch{}
 try{const channel=new BroadcastChannel(CATALOG_EVENT);channel.postMessage({type:'updated'});channel.close()}catch{}
}
const STATIC_IDS=new Set(['shrimp-1','shrimp-2','shrimp-3','shrimp-4','marine-1','marine-2','marine-3','marine-4','marine-5','marine-6','marine-7','marine-8','marine-9','marine-10','marine-11','freshwater-1','freshwater-2','freshwater-3','cephalopods-1','cephalopods-2','cephalopods-3','shellfish-1','shellfish-2','shellfish-3','shellfish-4','ready-1','ready-2','ready-3','ready-4','ready-5']);
const imageFor=(p:Pick<AdminProduct,'id'|'imageUrl'>)=>p.imageUrl||(STATIC_IDS.has(p.id)?'/images/products/'+p.id+'.webp':'');
const EMPTY={name:'',category:categories[0]?.id||'shrimp',supplyType:'frozen' as 'frozen'|'fresh',price:'',description:'',format:'',badge:'',active:true};
type FormState=typeof EMPTY;

export default function AdminClient({initialAuth,configured,dbReady}:{initialAuth:boolean;configured:boolean;dbReady:boolean}){
 const [auth,setAuth]=useState(initialAuth);
 const [password,setPassword]=useState('');
 const [loginBusy,setLoginBusy]=useState(false);
 const [loginError,setLoginError]=useState('');
 const [products,setProducts]=useState<AdminProduct[]>([]);
 const [loading,setLoading]=useState(false);
 const [loadError,setLoadError]=useState('');
 const [search,setSearch]=useState('');
 const [editing,setEditing]=useState<AdminProduct|null>(null);
 const [form,setForm]=useState<FormState>(EMPTY);
 const [file,setFile]=useState<File|null>(null);
 const [preview,setPreview]=useState<string>('');
 const [removeImage,setRemoveImage]=useState(false);
 const [saving,setSaving]=useState(false);
 const [formError,setFormError]=useState('');
 const [notice,setNotice]=useState('');
 const [busyId,setBusyId]=useState('');
 const [signingOut,setSigningOut]=useState(false);
 const [statusFilter,setStatusFilter]=useState<'all'|'live'|'hidden'>('all');
 const [supplyFilter,setSupplyFilter]=useState<'all'|'frozen'|'fresh'>('all');
 const [section,setSection]=useState<'catalogue'|'enquiries'>('catalogue');
 const loadSequence=useRef(0);
 const mutation=useRef(false);
 const actionBusy=saving||Boolean(busyId)||signingOut;
 const fileInput=useRef<HTMLInputElement>(null);

 const endSession=useCallback(()=>{
  loadSequence.current++;
  setAuth(false);setProducts([]);setEditing(null);setForm(EMPTY);setFile(null);setSection('catalogue');
  setPreview('');setRemoveImage(false);setNotice('');setFormError('');setLoading(false);
 },[]);
 const load=useCallback(async()=>{
  if(mutation.current)return;
  const request=++loadSequence.current;
  setLoading(true);setLoadError('');
  try{
   const res=await fetch('/api/admin/products',{cache:'no-store'});
   if(request!==loadSequence.current)return;
   if(res.status===401){endSession();return}
   const data=await res.json().catch(()=>({}));
   if(request!==loadSequence.current)return;
   if(!res.ok)throw new Error(data.error||'Could not load products.');
   if(!Array.isArray(data.products))throw new Error('Unexpected catalogue response. Please retry.');
   setProducts(data.products);
  }catch(err){if(request===loadSequence.current)setLoadError(err instanceof Error?err.message:'Could not load products.')}
  finally{if(request===loadSequence.current)setLoading(false)}
 },[endSession]);

 useEffect(()=>{if(auth)void load();return ()=>{loadSequence.current++}},[auth,load]);
 useEffect(()=>()=>{if(preview.startsWith('blob:'))URL.revokeObjectURL(preview)},[preview]);
 function beginMutation(){
  if(mutation.current)return false;
  mutation.current=true;loadSequence.current++;setLoading(false);setFormError('');setNotice('');
  return true;
 }
 function finishMutation(refresh=false){
  mutation.current=false;
  if(refresh)void load();
 }

 async function login(e:FormEvent){
  e.preventDefault();if(loginBusy)return;
  setLoginBusy(true);setLoginError('');
  try{
   const res=await fetch('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})});
   const data=await res.json().catch(()=>({}));
   if(!res.ok)throw new Error(data.error||'Could not sign in.');
   setPassword('');setAuth(true);
  }catch(err){setLoginError(err instanceof Error?err.message:'Could not sign in.')}
  finally{setLoginBusy(false)}
 }
 async function logout(){
  if(!beginMutation())return;
  setSigningOut(true);
  try{
   const res=await fetch('/api/admin/logout',{method:'POST'});
   if(!res.ok&&res.status!==401)throw new Error('Could not sign out. Please retry.');
   endSession();
  }catch(err){setFormError(err instanceof Error?err.message:'Could not sign out. Please retry.')}
  finally{setSigningOut(false);finishMutation()}
 }
 function resetForm(){
  setEditing(null);setForm(EMPTY);setFile(null);setRemoveImage(false);setFormError('');setNotice('');
  setPreview('');
  if(fileInput.current)fileInput.current.value='';
 }
 function startEdit(p:AdminProduct){
  if(mutation.current)return;
  setEditing(p);setForm({name:p.name,category:p.category,supplyType:p.supplyType==='fresh'?'fresh':'frozen',price:String(p.price??''),description:p.description||'',format:p.format||'',badge:p.badge||'',active:p.active});
  setFile(null);setRemoveImage(false);setFormError('');setNotice('');
  setPreview(imageFor(p));
  if(fileInput.current)fileInput.current.value='';
  requestAnimationFrame(()=>{document.getElementById('product-form')?.scrollIntoView({behavior:'smooth',block:'start'})});
 }
 function pickFile(e:ChangeEvent<HTMLInputElement>){
  setFormError('');setNotice('');
  const f=e.target.files?.[0]||null;
  if(!f)return;
  if(f.size>MAX_BYTES||!['image/jpeg','image/png','image/webp','image/avif'].includes(f.type)){
   setFormError(f.size>MAX_BYTES?'Image must be 5 MB or smaller.':'Upload a JPG, PNG, WebP or AVIF image.');
   setFile(null);setPreview(editing?imageFor({...editing,imageUrl:removeImage?null:editing.imageUrl}):'');e.target.value='';return;
  }
  setFile(f);setRemoveImage(false);setPreview(URL.createObjectURL(f));
 }
 async function save(e:FormEvent){
  e.preventDefault();if(!dbReady||!beginMutation())return;
  const price=Number(form.price);
  if(!form.name.trim()||!form.price.trim()||!Number.isFinite(price)||price<0||price>10000000){
   setFormError('Enter a product name and a valid starting price.');finishMutation();return;
  }
  setSaving(true);let refresh=false;
  try{
   const fd=new FormData();
   if(editing)fd.append('id',editing.id);
   fd.append('name',form.name);fd.append('category',form.category);fd.append('supplyType',form.supplyType);fd.append('price',form.price);
   fd.append('description',form.description);fd.append('format',form.format);fd.append('badge',form.badge);
   fd.append('active',form.active?'true':'false');
   if(file)fd.append('image',file);
   if(removeImage)fd.append('removeImage','true');
   const res=await fetch('/api/admin/products',{method:'POST',body:fd});
   if(res.status===401){endSession();return}
   const data=await res.json().catch(()=>({}));
   if(!res.ok)throw new Error(data.error||'Could not save the product.');
   const saved:AdminProduct=data.product;
   if(!saved?.id)throw new Error('Invalid save response. Refresh the catalogue before retrying.');
   refresh=true;announceCatalogueChange();
   setProducts(list=>{
    const exists=list.some(p=>p.id===saved.id);
    return exists?list.map(p=>p.id===saved.id?saved:p):[...list,saved];
   });
   setEditing(saved);
   setForm({name:saved.name,category:saved.category,supplyType:saved.supplyType==='fresh'?'fresh':'frozen',price:String(saved.price??''),description:saved.description||'',format:saved.format||'',badge:saved.badge||'',active:saved.active});
   setFile(null);setRemoveImage(false);
   setPreview(imageFor(saved));
   if(fileInput.current)fileInput.current.value='';
   setNotice(saved.active?'Product saved and available in the live catalogue.':'Product saved as hidden.');
  }catch(err){setFormError(err instanceof Error?err.message:'Could not save the product.')}
  finally{setSaving(false);finishMutation(refresh)}
 }
 async function remove(p:AdminProduct){
  if(!dbReady||mutation.current||!confirm('Delete "'+p.name+'"? This cannot be undone.'))return;
  if(!beginMutation())return;
  setBusyId(p.id);let refresh=false;
  try{
   const res=await fetch('/api/admin/products/'+encodeURIComponent(p.id),{method:'DELETE'});
   if(res.status===401){endSession();return}
   const data=await res.json().catch(()=>({}));
   if(!res.ok)throw new Error(data.error||'Could not delete.');
   refresh=true;announceCatalogueChange();setProducts(list=>list.filter(x=>x.id!==p.id));
   if(editing?.id===p.id)resetForm();
   setNotice('Product deleted from the catalogue.');
  }catch(err){setFormError(err instanceof Error?err.message:'Could not delete.')}
  finally{setBusyId('');finishMutation(refresh)}
 }
 async function toggleActive(p:AdminProduct){
  if(!dbReady||!beginMutation())return;
  setBusyId(p.id);let refresh=false;
  try{
   const res=await fetch('/api/admin/products/'+encodeURIComponent(p.id),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({active:!p.active})});
   if(res.status===401){endSession();return}
   const data=await res.json().catch(()=>({}));
   if(!res.ok)throw new Error(data.error||'Could not update.');
   const saved:AdminProduct=data.product;
   if(!saved?.id)throw new Error('Unexpected update response. Please refresh.');
   refresh=true;announceCatalogueChange();
   setProducts(list=>list.map(x=>x.id===saved.id?saved:x));
   if(editing?.id===saved.id){setEditing(saved);setForm(v=>({...v,active:saved.active}))}
   setNotice(saved.active?'Product is now visible in the shop.':'Product is now hidden from the shop.');
  }catch(err){setFormError(err instanceof Error?err.message:'Could not update.')}
  finally{setBusyId('');finishMutation(refresh)}
 }
 const shown=useMemo(()=>{
  const q=search.trim().toLowerCase();
  return products.filter(p=>(statusFilter==='all'||p.active===(statusFilter==='live'))&&(supplyFilter==='all'||(p.supplyType||'frozen')===supplyFilter)&&(!q||[p.name,p.categoryName,p.id,p.format,p.description].join(' ').toLowerCase().includes(q)));
 },[products,search,statusFilter,supplyFilter]);
 const activeCount=products.filter(p=>p.active).length;

 if(!auth)return <main id="main" className="admin-page admin-login-page">
  <section className="admin-login-card">
   <p className="admin-kicker">Marea Foods</p>
   <h1>Store dashboard</h1>
   <p className="admin-lead">Sign in to add seafood, change descriptions, upload photos and set starting prices.</p>
   {!configured&&<p className="admin-alert">Admin is not set up yet. Add <code>ADMIN_PASSWORD</code> to <code>.env.local</code> and restart the server.</p>}
   <form onSubmit={login} className="admin-login-form">
    <label htmlFor="admin-password">Admin password</label>
    <div className="admin-password-row"><Lock size={18}/><input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="Enter your password"/></div>
    {loginError&&<p className="admin-error" role="alert">{loginError}</p>}
    <button type="submit" className="admin-btn primary" disabled={loginBusy||!configured}>{loginBusy?'Signing in…':'Sign in'}</button>
   </form>
  </section>
 </main>;

 return <main id="main" className="admin-page">
  <div className="admin-wrap">
   <header className="admin-top">
    <div>
     <p className="admin-kicker">Marea Foods</p>
     <h1>Store dashboard</h1>
     <p className="admin-lead">Manage seafood collections, starting prices and customer availability enquiries.</p>
    </div>
    <div className="admin-top-actions">
     <a className="admin-btn ghost" href="/shop" target="_blank" rel="noreferrer">View shop</a>
     <button type="button" className="admin-btn ghost" onClick={logout} disabled={actionBusy}><LogOut size={16}/> {signingOut?'Signing out…':'Sign out'}</button>
    </div>
   </header>
   {!dbReady&&<p className="admin-alert">Database is not connected. Run <code>neon deploy</code> and <code>npm run db:migrate</code>, then restart.</p>}
   <nav className="admin-sections" aria-label="Dashboard panels">
    <button type="button" className={'admin-section-button'+(section==='catalogue'?' selected':'')} aria-pressed={section==='catalogue'} disabled={actionBusy} onClick={()=>setSection('catalogue')}><LayoutGrid size={19}/> Product catalogue</button>
    <button type="button" className={'admin-section-button'+(section==='enquiries'?' selected':'')} aria-pressed={section==='enquiries'} disabled={actionBusy} onClick={()=>setSection('enquiries')}><MessageCircle size={19}/> Customer enquiries</button>
   </nav>
   {section==='enquiries'&&formError&&<p className="admin-error" role="alert">{formError}</p>}
   {section==='enquiries'?<AdminInquiries onUnauthorized={endSession}/>:<>
   <div className="admin-summary" aria-label="Catalogue status">
    <div><span>Total products</span><strong>{loading&&!products.length?'—':products.length}</strong></div>
    <div><span>Visible in shop</span><strong>{loading&&!products.length?'—':activeCount}</strong></div>
    <div><span>Hidden products</span><strong>{loading&&!products.length?'—':products.length-activeCount}</strong></div>
   </div>
   <div className="admin-grid">
    <section className="admin-panel admin-form-panel" id="product-form">
     <div className="admin-panel-head">
      <div><p className="admin-kicker">{editing?'Edit product':'New product'}</p><h2>{editing?editing.name:'Add a product'}</h2></div>
      {editing&&<button type="button" className="admin-btn ghost small" onClick={resetForm} disabled={actionBusy}><Plus size={15}/> New</button>}
     </div>
     <form onSubmit={save} className="admin-form">
      <fieldset className="admin-fields" disabled={actionBusy||!dbReady}>
      <div className="admin-upload">
       <div className="admin-upload-preview">
        {preview?<img src={preview} alt="Product preview"/>:<div className="admin-upload-empty"><ImageOff size={26}/><span>No image yet</span></div>}
       </div>
       <div className="admin-upload-actions">
        <input ref={fileInput} id="admin-image" type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={pickFile} hidden/>
        <button type="button" className="admin-btn ghost" onClick={()=>fileInput.current?.click()}><Upload size={16}/> {preview?'Change image':'Upload image'}</button>
        <span className="admin-hint">JPG, PNG, WebP or AVIF. Up to 5 MB.</span>
        {(file||editing?.imageUrl)&&<button type="button" className="admin-link danger" onClick={()=>{setFile(null);setRemoveImage(true);setPreview(editing?imageFor({...editing,imageUrl:null}):'');if(fileInput.current)fileInput.current.value=''}}>Remove uploaded image</button>}
       </div>
      </div>
      <label>Product name<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required minLength={2} maxLength={120} placeholder="e.g. Black Tiger Prawn"/></label>
      <div className="admin-row">
       <label>Collection<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
       <label>Starting price (₹)<span className="admin-price-input"><IndianRupee size={15}/><input type="number" inputMode="decimal" min={0} max={10000000} step="0.01" value={form.price} onChange={e=>setForm({...form,price:e.target.value})} required placeholder="0"/></span></label>
      </div>
      <label>Seafood type<select value={form.supplyType} onChange={e=>setForm({...form,supplyType:e.target.value as FormState['supplyType']})}><option value="frozen">Frozen Seafood</option><option value="fresh">Fresh Catch Seafood</option></select></label>
      <label>Description<textarea rows={4} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} maxLength={700} placeholder="Short, clear copy for the product card and detail page."/></label>
      <div className="admin-row">
       <label>Format<input value={form.format} onChange={e=>setForm({...form,format:e.target.value})} maxLength={140} placeholder="IQF · peeled or head-on"/></label>
       <label>Badge (optional)<input value={form.badge} onChange={e=>setForm({...form,badge:e.target.value})} maxLength={40} placeholder="Best seller"/></label>
      </div>
      <label className="admin-check"><input type="checkbox" checked={form.active} onChange={e=>setForm({...form,active:e.target.checked})}/><span>Show this product on the shop</span></label>
      </fieldset>
      {formError&&<p className="admin-error" role="alert">{formError}</p>}
      {notice&&<p className="admin-notice" role="status"><Check size={16}/> {notice}</p>}
      <div className="admin-form-actions">
       <button type="submit" className="admin-btn primary" disabled={actionBusy||!dbReady}>{saving?'Saving…':editing?'Save changes':'Add product'}</button>
       {editing&&<button type="button" className="admin-btn ghost" disabled={actionBusy} onClick={resetForm}>Cancel</button>}
      </div>
     </form>
    </section>

    <section className="admin-panel admin-list-panel">
     <div className="admin-panel-head">
      <div><p className="admin-kicker">Live catalogue</p><h2>{products.length} products</h2></div>
      <label className="admin-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search products" aria-label="Search products"/></label>
     </div>
     <div className="admin-list-toolbar">
      <label className="admin-status-filter">Visibility <select value={statusFilter} onChange={e=>setStatusFilter(e.target.value as typeof statusFilter)}><option value="all">All products</option><option value="live">Visible</option><option value="hidden">Hidden</option></select></label>
      <label className="admin-status-filter">Seafood type <select value={supplyFilter} onChange={e=>setSupplyFilter(e.target.value as typeof supplyFilter)}><option value="all">All types</option><option value="frozen">Frozen Seafood</option><option value="fresh">Fresh Catch</option></select></label>
      <button type="button" className="admin-btn ghost admin-refresh" onClick={()=>void load()} disabled={actionBusy||loading}>{loading?'Refreshing…':'Refresh catalogue'}</button>
     </div>
     {loadError&&<p className="admin-error" role="alert">{loadError} Use Refresh catalogue to retry.</p>}
     {loading&&!products.length?<p className="admin-empty">Loading products…</p>:null}
     {!loading&&!products.length&&!loadError?<p className="admin-empty">No products yet. Add the first one with the form.</p>:null}
     <div className="admin-list">
      {shown.map(p=> <article key={p.id} className={'admin-item'+(p.active?'':' is-off')}>
       <div className="admin-item-photo">{imageFor(p)?<img src={imageFor(p)} alt="" loading="lazy"/>:<Camera size={20}/>}</div>
       <div className="admin-item-main">
        <p className="admin-item-cat">{p.supplyType==='fresh'?'Fresh Catch':'Frozen Seafood'} · {p.categoryName}</p>
        <h3>{p.name}</h3>
        <p className="admin-item-desc">{p.description||'No description yet.'}</p>
        <p className="admin-item-price">{p.price>0?'From '+formatPrice(p.price):'No price set'}</p>
       </div>
       <div className="admin-item-actions">
        <button type="button" className={'admin-status'+(p.active?' on':'')} onClick={()=>toggleActive(p)} disabled={actionBusy||!dbReady} aria-pressed={p.active}>{p.active?'Live':'Hidden'}</button>
        <button type="button" className="admin-icon-btn" aria-label={'Edit '+p.name} onClick={()=>startEdit(p)} disabled={actionBusy||!dbReady}><Pencil size={16}/></button>
        <button type="button" className="admin-icon-btn danger" aria-label={'Delete '+p.name} onClick={()=>remove(p)} disabled={actionBusy||!dbReady}><Trash2 size={16}/></button>
       </div>
      </article>)}
      {shown.length===0&&products.length>0&&<p className="admin-empty">No products match the current filters.</p>}
     </div>
    </section>
   </div>
   </>}
  </div>
 </main>;
}
