'use client';
import {useCallback,useEffect,useMemo,useRef,useState,type ChangeEvent,type FormEvent} from 'react';
import {Lock,LogOut,Plus,Upload,Trash2,Pencil,Search,Check,Camera,IndianRupee,ImageOff} from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || '';

type AdminProduct={
  id:string;name:string;category:string;categoryName:string;imageIndex:number;
  description:string;format:string;active:boolean;badge?:string;price:number;imageUrl?:string|null;
};

const categories = [
  {id:'shrimp',name:'Prawns & Shrimp',imageIndex:0,tagline:'Succulent, sweet, versatile'},
  {id:'marine',name:'Marine Fish',imageIndex:1,tagline:'Firm, flavourful, ocean-fresh'},
  {id:'freshwater',name:'Freshwater Fish',imageIndex:2,tagline:'Delicate, clean, regional favourites'},
  {id:'cephalopods',name:'Squid & Cuttlefish',imageIndex:3,tagline:'Tender, briny, quick to cook'},
  {id:'shellfish',name:'Shellfish',imageIndex:4,tagline:'Clams, mussels, crab — coastal classics'},
  {id:'ready',name:'Ready to Cook',imageIndex:5,tagline:'Marinated, breaded, heat-and-eat'},
];

const MAX_BYTES=5*1024*1024;
const STATIC_IDS=new Set([
  'shrimp-1','shrimp-2','shrimp-3','shrimp-4',
  'marine-1','marine-2','marine-3','marine-4','marine-5','marine-6','marine-7','marine-8','marine-9','marine-10','marine-11',
  'freshwater-1','freshwater-2','freshwater-3',
  'cephalopods-1','cephalopods-2','cephalopods-3',
  'shellfish-1','shellfish-2','shellfish-3','shellfish-4',
  'ready-1','ready-2','ready-3','ready-4','ready-5'
]);

const imageFor=(p:Pick<AdminProduct,'id'|'imageUrl'>)=>p.imageUrl||(STATIC_IDS.has(p.id)?'/images/products/'+p.id+'.webp':'');
const EMPTY={name:'',category:'shrimp',price:'',description:'',format:'',badge:'',active:true};
type FormState=typeof EMPTY;

export default function AdminClient(){
  const [auth,setAuth]=useState(false);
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
  const fileInput=useRef<HTMLInputElement>(null);

  const load=useCallback(async()=>{
    setLoading(true);setLoadError('');
    try{
      const res=await fetch(`${API_BASE}/api/admin/products`,{cache:'no-store'});
      if(res.status===401){setAuth(false);return}
      const data=await res.json();
      if(!res.ok)throw new Error(data.error||'Could not load products.');
      setProducts(data.products||[]);
    }catch(err){setLoadError(err instanceof Error?err.message:'Could not load products.')}
    finally{setLoading(false)}
  },[]);

  useEffect(()=>{if(auth)void load()},[auth,load]);
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview)},[preview]);

  async function login(e:FormEvent){
    e.preventDefault();if(loginBusy)return;
    setLoginBusy(true);setLoginError('');
    try{
      const res=await fetch(`${API_BASE}/api/admin/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})});
      const data=await res.json().catch(()=>({}));
      if(!res.ok)throw new Error(data.error||'Could not sign in.');
      setPassword('');setAuth(true);
    }catch(err){setLoginError(err instanceof Error?err.message:'Could not sign in.')}
    finally{setLoginBusy(false)}
  }
  async function logout(){
    await fetch(`${API_BASE}/api/admin/logout`,{method:'POST'}).catch(()=>{});
    setAuth(false);setProducts([]);setEditing(null);resetForm();
  }
  function resetForm(){
    setEditing(null);setForm(EMPTY);setFile(null);setRemoveImage(false);setFormError('');setNotice('');
    if(preview)URL.revokeObjectURL(preview);
    setPreview('');
    if(fileInput.current)fileInput.current.value='';
  }
  function startEdit(p:AdminProduct){
    setEditing(p);setForm({name:p.name,category:p.category,price:String(p.price||''),description:p.description||'',format:p.format||'',badge:p.badge||'',active:p.active});
    setFile(null);setRemoveImage(false);setFormError('');setNotice('');
    if(preview)URL.revokeObjectURL(preview);
    setPreview(imageFor(p));
    if(fileInput.current)fileInput.current.value='';
    requestAnimationFrame(()=>{document.getElementById('product-form')?.scrollIntoView({behavior:'smooth',block:'start'})});
  }
  function pickFile(e:ChangeEvent<HTMLInputElement>){
    setFormError('');setNotice('');
    const f=e.target.files?.[0]||null;
    if(preview&&file)URL.revokeObjectURL(preview);
    if(f&&f.size>MAX_BYTES){setFormError('Image must be 5 MB or smaller.');setFile(null);e.target.value='';return}
    if(f&&!['image/jpeg','image/png','image/webp','image/avif'].includes(f.type)){setFormError('Upload a JPG, PNG, WebP or AVIF image.');setFile(null);e.target.value='';return}
    setFile(f);setRemoveImage(false);
    if(f)setPreview(URL.createObjectURL(f));else setPreview(removeImage?'':(editing?.imageUrl||''));
  }
  async function save(e:FormEvent){
    e.preventDefault();if(saving)return;
    setSaving(true);setFormError('');setNotice('');
    try{
      const fd=new FormData();
      if(editing)fd.append('id',editing.id);
      fd.append('name',form.name);fd.append('category',form.category);fd.append('price',form.price);
      fd.append('description',form.description);fd.append('format',form.format);fd.append('badge',form.badge);
      fd.append('active',form.active?'true':'false');
      if(file)fd.append('image',file);
      if(removeImage)fd.append('removeImage','true');
      const res=await fetch(`${API_BASE}/api/admin/products`,{method:'POST',body:fd});
      if(res.status===401){setAuth(false);return}
      const data=await res.json().catch(()=>({}));
      if(!res.ok)throw new Error(data.error||'Could not save the product.');
      const saved:AdminProduct=data.product;
      setProducts(list=>{
        const exists=list.some(p=>p.id===saved.id);
        return exists?list.map(p=>p.id===saved.id?saved:p):[...list,saved];
      });
      setEditing(saved);
      setForm({name:saved.name,category:saved.category,price:String(saved.price||''),description:saved.description||'',format:saved.format||'',badge:saved.badge||'',active:saved.active});
      setFile(null);setRemoveImage(false);
      if(preview&&file)URL.revokeObjectURL(preview);
      setPreview(imageFor(saved));
      if(fileInput.current)fileInput.current.value='';
      setNotice('Saved. The shop and home pages now show this product.');
    }catch(err){setFormError(err instanceof Error?err.message:'Could not save the product.')}
    finally{setSaving(false)}
  }
  async function remove(p:AdminProduct){
    if(!confirm('Delete "'+p.name+'"? This cannot be undone.'))return;
    setBusyId(p.id);setFormError('');setNotice('');
    try{
      const res=await fetch(`${API_BASE}/api/admin/products/${encodeURIComponent(p.id)}`,{method:'DELETE'});
      if(res.status===401){setAuth(false);return}
      const data=await res.json().catch(()=>({}));
      if(!res.ok)throw new Error(data.error||'Could not delete.');
      setProducts(list=>list.filter(x=>x.id!==p.id));
      if(editing?.id===p.id)resetForm();
      setNotice('Deleted. The shop page is updated.');
    }catch(err){setFormError(err instanceof Error?err.message:'Could not delete.')}
    finally{setBusyId('')}
  }
  async function toggleActive(p:AdminProduct){
    setBusyId(p.id);setNotice('');
    try{
      const fd=new FormData();
      fd.append('id',p.id);fd.append('name',p.name);fd.append('category',p.category);fd.append('price',String(p.price));
      fd.append('description',p.description||'');fd.append('format',p.format||'');fd.append('badge',p.badge||'');
      fd.append('active',p.active?'false':'true');
      const res=await fetch(`${API_BASE}/api/admin/products`,{method:'POST',body:fd});
      if(res.status===401){setAuth(false);return}
      const data=await res.json().catch(()=>({}));
      if(!res.ok)throw new Error(data.error||'Could not update.');
      const saved:AdminProduct=data.product;
      setProducts(list=>list.map(x=>x.id===saved.id?saved:x));
      if(editing?.id===saved.id)setEditing(saved);
    }catch(err){setFormError(err instanceof Error?err.message:'Could not update.')}
    finally{setBusyId('')}
  }
  const shown=useMemo(()=>{
    const q=search.trim().toLowerCase();
    return q?products.filter(p=>[p.name,p.categoryName,p.id].join(' ').toLowerCase().includes(q)):products;
  },[products,search]);

  if(!auth)return <main id="main" className="admin-page admin-login-page">
    <section className="admin-login-card">
      <p className="admin-kicker">Marea Foods</p>
      <h1>Store dashboard</h1>
      <p className="admin-lead">Sign in to add seafood, change descriptions, upload photos and set starting prices.</p>
      <form onSubmit={login} className="admin-login-form">
        <label htmlFor="admin-password">Admin password</label>
        <div className="admin-password-row"><Lock size={18}/><input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="Enter your password"/></div>
        {loginError&&<p className="admin-error" role="alert">{loginError}</p>}
        <button type="submit" className="admin-btn primary" disabled={loginBusy}>{loginBusy?'Signing in…':'Sign in'}</button>
      </form>
    </section>
  </main>;

  return <main id="main" className="admin-page">
    <div className="admin-wrap">
      <header className="admin-top">
        <div>
          <p className="admin-kicker">Marea Foods</p>
          <h1>Store dashboard</h1>
          <p className="admin-lead">Add products, upload images, write descriptions and set the starting price shown on the shop.</p>
        </div>
        <div className="admin-top-actions">
          <a className="admin-btn ghost" href="/" target="_blank" rel="noreferrer">View site</a>
          <a className="admin-btn ghost" href="/shop" target="_blank" rel="noreferrer">View shop</a>
          <button type="button" className="admin-btn ghost" onClick={logout}><LogOut size={16}/> Sign out</button>
        </div>
      </header>
      <div className="admin-grid">
        <section className="admin-panel admin-form-panel" id="product-form">
          <div className="admin-panel-head">
            <div><p className="admin-kicker">{editing?'Edit product':'New product'}</p><h2>{editing?editing.name:'Add a product'}</h2></div>
            {editing&&<button type="button" className="admin-btn ghost small" onClick={resetForm}><Plus size={15}/> New</button>}
          </div>
          <form onSubmit={save} className="admin-form">
            <div className="admin-upload">
              <div className="admin-upload-preview">
                {preview?<img src={preview} alt="Product preview"/>:<div className="admin-upload-empty"><ImageOff size={26}/><span>No image yet</span></div>}
              </div>
              <div className="admin-upload-actions">
                <input ref={fileInput} id="admin-image" type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={pickFile} hidden/>
                <label htmlFor="admin-image" className="admin-btn ghost"><Upload size={16}/> {preview?'Change image':'Upload image'}</label>
                <span className="admin-hint">JPG, PNG, WebP or AVIF. Up to 5 MB.</span>
                {(file||editing?.imageUrl)&&<button type="button" className="admin-link danger" onClick={()=>{setFile(null);setRemoveImage(true);if(preview&&file)URL.revokeObjectURL(preview);setPreview(editing?imageFor({...editing,imageUrl:null}):'');if(fileInput.current)fileInput.current.value=''}}>Remove uploaded image</button>}
              </div>
            </div>
            <label>Product name<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required minLength={2} maxLength={120} placeholder="e.g. Black Tiger Prawn"/></label>
            <div className="admin-row">
              <label>Collection<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
              <label>Starting price (₹)<span className="admin-price-input"><IndianRupee size={15}/><input type="number" inputMode="decimal" min={0} max={10000000} step="0.01" value={form.price} onChange={e=>setForm({...form,price:e.target.value})} required placeholder="0"/></span></label>
            </div>
            <label>Description<textarea rows={4} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} maxLength={700} placeholder="Short, clear copy for the product card and detail page."/></label>
            <div className="admin-row">
              <label>Format<input value={form.format} onChange={e=>setForm({...form,format:e.target.value})} maxLength={140} placeholder="IQF · peeled or head-on"/></label>
              <label>Badge (optional)<input value={form.badge} onChange={e=>setForm({...form,badge:e.target.value})} maxLength={40} placeholder="Best seller"/></label>
            </div>
            <label className="admin-check"><input type="checkbox" checked={form.active} onChange={e=>setForm({...form,active:e.target.checked})}/><span>Show this product on the shop</span></label>
            {formError&&<p className="admin-error" role="alert">{formError}</p>}
            {notice&&<p className="admin-notice" role="status"><Check size={16}/> {notice}</p>}
            <div className="admin-form-actions">
              <button type="submit" className="admin-btn primary" disabled={saving}>{saving?'Saving…':editing?'Save changes':'Add product'}</button>
              {editing&&<button type="button" className="admin-btn ghost" onClick={resetForm}>Cancel</button>}
            </div>
          </form>
        </section>

        <section className="admin-panel admin-list-panel">
          <div className="admin-panel-head">
            <div><p className="admin-kicker">Live catalogue</p><h2>{products.length} products</h2></div>
            <label className="admin-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search products" aria-label="Search products"/></label>
          </div>
          {loadError&&<p className="admin-error" role="alert">{loadError}</p>}
          {loading&&!products.length?<p className="admin-empty">Loading products…</p>:null}
          {!loading&&!products.length&&!loadError?<p className="admin-empty">No products yet. Add the first one with the form.</p>:null}
          <div className="admin-list">
            {shown.map(p=> <article key={p.id} className={'admin-item'+(p.active?'':' is-off')}>
              <div className="admin-item-photo">{imageFor(p)?<img src={imageFor(p)} alt="" loading="lazy"/>:<Camera size={20}/>}</div>
              <div className="admin-item-main">
                <p className="admin-item-cat">{p.categoryName}</p>
                <h3>{p.name}</h3>
                <p className="admin-item-desc">{p.description||'No description yet.'}</p>
                <p className="admin-item-price">{p.price>0?'From ₹'+new Intl.NumberFormat('en-IN',{maximumFractionDigits:p.price%1?2:0}).format(p.price):'No price set'}</p>
              </div>
              <div className="admin-item-actions">
                <button type="button" className={'admin-status'+(p.active?' on':'')} onClick={()=>toggleActive(p)} disabled={busyId===p.id} aria-pressed={p.active}>{p.active?'Live':'Hidden'}</button>
                <button type="button" className="admin-icon-btn" aria-label={'Edit '+p.name} onClick={()=>startEdit(p)}><Pencil size={16}/></button>
                <button type="button" className="admin-icon-btn danger" aria-label={'Delete '+p.name} onClick={()=>remove(p)} disabled={busyId===p.id}><Trash2 size={16}/></button>
              </div>
            </article>)}
            {shown.length===0&&products.length>0&&<p className="admin-empty">No product matches that search.</p>}
          </div>
        </section>
      </div>
    </div>
  </main>;
}
