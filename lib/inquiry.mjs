import {z} from 'zod';
import {PRODUCT_ID_PATTERN} from './product-validation.mjs';

export function normalizePhone(value){
 if(typeof value!=='string')return null;
 const input=value.trim();
 if(!/^[+0-9 ()-]{8,24}$/.test(input))return null;
 const compact=input.replace(/[ ()-]/g,'');
 if(/^[6-9]\d{9}$/.test(compact))return '+91'+compact;
 if(/^\+[1-9]\d{7,14}$/.test(compact))return compact;
 if(/^00[1-9]\d{7,14}$/.test(compact))return '+'+compact.slice(2);
 return null;
}
const text=(max)=>z.string().trim().max(max).refine(value=>!value.includes('\u0000'),{message:'Invalid characters'});
const item=z.object({id:z.string().regex(PRODUCT_ID_PATTERN),quantity:z.number().int().min(1).max(1000),unit:z.enum(['kg','packs','cartons'])}).strict();
export const inquirySchema=z.object({
 name:z.string().trim().min(2).max(100).refine(value=>/\p{L}/u.test(value)&&!/[\x00-\x1f\x7f]/.test(value),{message:'Enter a name'}),
 phone:z.string().transform(normalizePhone).pipe(z.string()),
 business:text(120).optional(),
 email:z.union([z.string().trim().email().max(150),z.literal('')]).optional(),
 message:text(600).optional(),
 items:z.array(item).max(50).default([]),
 requestType:z.enum(['fresh','frozen','any']).default('any'),
 requestText:text(600).default(''),
 channel:z.enum(['whatsapp','web']).default('web'),
 requestId:z.string().uuid()
}).strict().superRefine((data,ctx)=>{
 if(new Set(data.items.map(x=>x.id)).size!==data.items.length)ctx.addIssue({code:'custom',path:['items'],message:'Duplicate items'});
 if(!data.items.length&&!data.requestText)ctx.addIssue({code:'custom',path:['requestText'],message:'Add a product or describe your seafood request'});
});

export function sameInquiry(saved,requested){
 const contact=['name','business','email','message'];
 if(contact.some(key=>(saved[key]||'')!==(requested[key]||'')))return false;
 if((normalizePhone(saved.phone)??saved.phone)!==(normalizePhone(requested.phone)??requested.phone))return false;
 if((saved.requestType??'any')!==(requested.requestType??'any')||
    (saved.requestText??'')!==(requested.requestText??'')||
    (saved.channel??'web')!==(requested.channel??'web'))return false;
 const canonical=items=>items.map(({id,quantity,unit})=>({id,quantity,unit})).sort((a,b)=>a.id.localeCompare(b.id));
 return Array.isArray(saved.items)&&JSON.stringify(canonical(saved.items))===JSON.stringify(canonical(requested.items??[]));
}

const MAX_OFFSET=100_000;
export const INQUIRY_STATUSES=['pending','reviewed'];
export function normaliseInquiryStatus(value){
 return value==='reviewed'?'reviewed':'pending';
}
export function parseInquiryFilters(params){
 const rawStatus=params.get('status')??'all';
 if(!['all','pending','reviewed'].includes(rawStatus))return null;
 const date=params.get('date')??'';
 if(date){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
  const parsed=new Date(date+'T00:00:00Z');
  if(Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==date)return null;
 }
 const month=params.get('month')??'';
 if(month&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return null;
 return {status:rawStatus,date:date||null,month:month||null};
}
export function parseInquiryPagination(params){
 const rawLimit=params.get('limit')??'50',rawOffset=params.get('offset')??'0';
 if(!/^\d{1,3}$/.test(rawLimit)||!/^\d{1,6}$/.test(rawOffset))return null;
 const limit=Number(rawLimit),offset=Number(rawOffset);
 if(limit<1||limit>100||offset<0||offset>MAX_OFFSET)return null;
 return {limit,offset};
}
