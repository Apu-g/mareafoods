export type SupplyType='frozen'|'fresh';
export type RequestType=SupplyType|'any';
export type InquiryChannel='whatsapp'|'web';
export type ShareLine={id:string;name:string;quantity:number;unit:'kg'|'packs'|'cartons';supplyType:SupplyType;photoPath?:string|null};
export const supplyType=(value:unknown):SupplyType=>value==='fresh'?'fresh':'frozen';
export const labelSupply=(value:RequestType)=>value==='fresh'?'Fresh Catch Seafood':value==='frozen'?'Frozen Seafood':'Fresh & frozen seafood';
export function normalizeMobile(value:string):string|null{
 let s=value.trim().replace(/[\s()-]/g,'');
 if(/^[6-9]\d{9}$/.test(s))return '+91'+s;
 if(s.startsWith('00'))s='+'+s.slice(2);
 return /^\+[1-9]\d{7,14}$/.test(s)?s:null;
}
export const validLead=(name:string,phone:string)=>{const value=name.trim();return value.length>=2&&value.length<=100&&/\p{L}/u.test(value)&&!/[\x00-\x1f\x7f]/.test(value)&&normalizeMobile(phone)!==null};
export const getBasketType=(items:readonly ShareLine[]):RequestType=>{
 const types=new Set(items.map(item=>item.supplyType));
 return types.size===1?items[0].supplyType:'any';
};
export function publicPhotoUrl(path:string|null|undefined,origin:string):string|null{
 if(!path)return null;
 try{
  const url=new URL(path,origin);
  if(url.protocol!=='https:'||url.username||url.password)return null;
  const h=url.hostname.toLowerCase();
  if(!h.includes('.')||h==='localhost'||h.endsWith('.local')||h.endsWith('.localhost')||/^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(h))return null;
  return url.href;
 }catch{return null}
}
export type WhatsAppDetails={reference:string;name:string;phone:string;requestType:RequestType;requestText:string;message:string;items:readonly ShareLine[];origin:string};
export function whatsappText(details:WhatsAppDetails){
 const {reference,name,phone,requestType,requestText,message,items,origin}=details;
 const lines=items.map(item=>{
  const photo=publicPhotoUrl(item.photoPath,origin);
  return '- '+item.name+': '+item.quantity+' '+item.unit+' ('+labelSupply(item.supplyType)+')'+(photo?'\n  Photo: '+photo:'');
 });
 return [
  'Hello Marea Foods, please confirm availability and pricing.',
  'Inquiry reference: '+reference,
  'Name: '+name.trim(),
  'Mobile: '+(normalizeMobile(phone)||phone.trim()),
  'Selection: '+labelSupply(requestType),
  ...(lines.length?['','My selection:',...lines]:[]),
  ...(requestText.trim()?['','Custom request: '+requestText.trim()]:[]),
  ...(message.trim()?['','Additional details: '+message.trim()]:[]),
  '',
  'I understand procurement needs one day’s advance notice and is subject to confirmation.'
 ].join('\n');
}
export function whatsappLink(number:string,text:string,reference:string){
 const base='https://wa.me/'+number+'?text=';
 const full=base+encodeURIComponent(text);
 // Deep links are not an upload channel. Keep overlong messages available to copy.
 return full.length<=7500?{href:full,truncated:false}:{href:base+encodeURIComponent('Hello Marea Foods, please confirm availability and pricing for my saved inquiry '+reference+'. I can provide the full request if needed.'),truncated:true};
}
