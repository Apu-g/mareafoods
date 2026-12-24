import type {Product} from '@/lib/catalog';

export const FORMATS=[
 {id:'all',label:'All formats',test:(_:Product)=>true},
 {id:'iqf',label:'IQF frozen',test:(p:Product)=>/iqf|individually[\s-]*quick(?:ly)?[\s-]*frozen/i.test(p.format)},
 {id:'block',label:'Block frozen',test:(p:Product)=>/block/i.test(p.format)},
 {id:'ready',label:'Ready to cook',test:(p:Product)=>/ready/i.test(p.format)||p.category==='ready'}
];
export const SORT_LABELS:Record<string,string>={'price-asc':'Price: low to high','price-desc':'Price: high to low',az:'Name A–Z',za:'Name Z–A',category:'By collection'};
const normalize=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export type ShopFilters={category:string;query:string;formatGroup:string;sort:string;savedOnly:boolean;saved:readonly string[]};
export function filterProducts(products:readonly Product[],{category,query,formatGroup,sort,savedOnly,saved}:ShopFilters):Product[]{
 const terms=normalize(query).split(' ').filter(Boolean);
 const format=FORMATS.find(f=>f.id===formatGroup)||FORMATS[0];
 const wish=new Set(saved);
 const result=products.filter(p=>p.active!==false&&(category==='all'||p.category===category)&&format.test(p)&&(!savedOnly||wish.has(p.id))&&terms.every(term=>normalize([p.name,p.categoryName,p.description,p.format].join(' ')).includes(term)));
 const name=(a:Product,b:Product)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id);
 if(sort==='az')result.sort(name);
 if(sort==='za')result.sort((a,b)=>-name(a,b));
 if(sort==='category')result.sort((a,b)=>a.categoryName.localeCompare(b.categoryName)||name(a,b));
 if(sort==='price-asc'||sort==='price-desc')result.sort((a,b)=>{
  const aPriced=Number.isFinite(a.price)&&a.price>0;
  const bPriced=Number.isFinite(b.price)&&b.price>0;
  if(aPriced!==bPriced)return aPriced?-1:1;
  return (aPriced?(sort==='price-asc'?a.price-b.price:b.price-a.price):0)||name(a,b);
 });
 return result;
}
