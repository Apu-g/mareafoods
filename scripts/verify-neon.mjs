// End-to-end check: admin login -> upload image -> save price/description ->
// shop HTML shows it -> image served from Neon object storage -> inquiry saved
// in Neon Postgres -> cleanup. Run against a started server.
import {readFileSync,existsSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {Client} from 'pg';

if(!process.env.ADMIN_PASSWORD&&existsSync('.env.local'))process.loadEnvFile('.env.local');
const BASE=process.env.TEST_BASE_URL||'http://127.0.0.1:3010';
const password=process.env.ADMIN_PASSWORD;
if(!password)throw new Error('ADMIN_PASSWORD is missing');

function check(ok,msg){console.log((ok?'PASS ':'FAIL ')+msg);if(!ok)process.exitCode=1}
async function j(res){return res.json().catch(()=>({}))}
const img=readFileSync('public/images/products/shrimp-1.webp');
const name='Neon Test Catch '+Date.now().toString().slice(-5);
let cookie='',createdId='',inquiryId='';

const db=new Client({connectionString:process.env.DATABASE_URL_UNPOOLED||process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
await db.connect();
try{
 // 1. Login
 const bad=await fetch(BASE+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:'wrong-password'})});
 check(bad.status===401,'wrong admin password is rejected (401)');
 const login=await fetch(BASE+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})});
 const setCookie=login.headers.getSetCookie?.()[0]||login.headers.get('set-cookie')||'';
 cookie=setCookie.split(';')[0];
 check(login.status===200&&/marea_admin=/.test(cookie),'admin login sets a session cookie');

 const unauth=await fetch(BASE+'/api/admin/products');
 check(unauth.status===401,'admin product list needs sign-in (401)');

 // 2. List from Postgres
 const listRes=await fetch(BASE+'/api/admin/products',{headers:{Cookie:cookie}});
 const list=await j(listRes);
 check(listRes.status===200&&Array.isArray(list.products)&&list.products.length>=30,'admin list reads '+list.products?.length+' products from Neon Postgres');

 // 3. Upload image + create product with price and description
 const fd=new FormData();
 fd.append('name',name);fd.append('category','shrimp');fd.append('price','555');
 fd.append('description','Test description saved from the dashboard.');fd.append('format','IQF · test pack');fd.append('badge','New');fd.append('active','true');
 fd.append('image',new File([img],'test.webp',{type:'image/webp'}));
 const saveRes=await fetch(BASE+'/api/admin/products',{method:'POST',headers:{Cookie:cookie},body:fd});
 const saved=await j(saveRes);
 createdId=saved.product?.id||'';
 check(saveRes.status===200&&createdId,'product created with uploaded image ('+createdId+')');
 check(saved.product?.price===555&&saved.product?.imageUrl?.startsWith('/api/media/products/'),'saved price is 555 and image URL points to media route');

 // 4. Image served from Neon object storage
 const imgRes=await fetch(BASE+saved.product.imageUrl);
 const got=new Uint8Array(await imgRes.arrayBuffer());
 check(imgRes.status===200&&imgRes.headers.get('content-type')==='image/webp'&&got.length===img.length&&Buffer.compare(Buffer.from(got),img)===0,'uploaded image is served from object storage with matching bytes ('+got.length+' bytes)');

 // 5. Product row in Postgres
 const row=await db.query('select name,price,description,image_key from products where id=$1',[createdId]);
 check(row.rows.length===1&&Number(row.rows[0].price)===555&&row.rows[0].description==='Test description saved from the dashboard.'&&Boolean(row.rows[0].image_key),'product row exists in Neon Postgres with price, description and image key');

 // 6. Public API and /shop show the product with its starting price
 const pubRes=await fetch(BASE+'/api/products');
 const pub=await j(pubRes);
 const publicItem=pub.products?.find(p=>p.id===createdId);
 check(publicItem?.price===555&&publicItem?.imageUrl===saved.product.imageUrl,'public /api/products returns the new product from Postgres');
 let shopHtml=await (await fetch(BASE+'/shop')).text();
 check(shopHtml.includes(name)&&shopHtml.includes('From ₹555'),'/shop HTML shows the new product with "From ₹555"');
 check(shopHtml.includes('/api/media/products/'),'/shop HTML references the uploaded image route');

 // 7. Update price (no new image)
 const upd=new FormData();
 upd.append('id',createdId);upd.append('name',name);upd.append('category','shrimp');upd.append('price','640');
 upd.append('description','Test description saved from the dashboard.');upd.append('format','IQF · test pack');upd.append('badge','New');upd.append('active','true');
 const updRes=await fetch(BASE+'/api/admin/products',{method:'POST',headers:{Cookie:cookie},body:upd});
 const updated=await j(updRes);
 check(updRes.status===200&&updated.product?.price===640&&updated.product?.imageUrl===saved.product.imageUrl,'price updated to 640 and image is kept');
 shopHtml=await (await fetch(BASE+'/shop')).text();
 check(shopHtml.includes('From ₹640'),'/shop HTML updates to "From ₹640" after save');

 // 8. Inquiry saved in Postgres (uses a seeded product)
 inquiryId=randomUUID();
 const inq=await fetch(BASE+'/api/inquiries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Neon Test Buyer',phone:'+91 98765 43210',message:'Automated check',items:[{id:'shrimp-1',quantity:2,unit:'kg'}],requestId:inquiryId})});
 check(inq.status===201,'inquiry API accepts a quote basket (201)');
 const inqRow=await db.query('select name,items from inquiries where request_id=$1',[inquiryId]);
 check(inqRow.rows.length===1&&inqRow.rows[0].items?.[0]?.id==='shrimp-1','inquiry row is stored in Neon Postgres');

 // 9. Delete product and confirm it leaves the shop and image route
 const delRes=await fetch(BASE+'/api/admin/products/'+createdId,{method:'DELETE',headers:{Cookie:cookie}});
 check(delRes.status===200,'admin can delete a product');
 shopHtml=await (await fetch(BASE+'/shop')).text();
 check(!shopHtml.includes(name),'/shop no longer shows the deleted product');
 const gone=await fetch(BASE+saved.product.imageUrl);
 check(gone.status===404,'deleted image is removed from object storage (404)');
 createdId='';
}catch(err){
 console.error('ERROR',err?.message||err);process.exitCode=1;
}finally{
 if(createdId)await fetch(BASE+'/api/admin/products/'+createdId,{method:'DELETE',headers:{Cookie:cookie}}).catch(()=>{});
 if(inquiryId)await db.query('delete from inquiries where request_id=$1',[inquiryId]).catch(()=>{});
 await db.end();
}
