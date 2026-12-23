import type {Product} from '@/lib/catalog';
import SeafoodImage from './SeafoodImage';
const available=new Set(["shrimp-1","shrimp-2","shrimp-3","shrimp-4","marine-1","marine-2","marine-3","marine-4","marine-5","marine-6","marine-7","marine-8","marine-9","marine-10","marine-11","freshwater-1","freshwater-2","freshwater-3","cephalopods-1","cephalopods-2","cephalopods-3","shellfish-1","shellfish-2","shellfish-3","shellfish-4","ready-1","ready-2","ready-3","ready-4","ready-5"]);
export default function ProductImage({product,priority=false}:{product:Product;priority?:boolean}){
 const src=product.imageUrl||(available.has(product.id)?'/images/products/'+product.id+'.webp':null);
 return <div className="market-product-art">{src?<img src={src} alt={'Illustrative image of '+product.name} width={380} height={380} loading={priority?'eager':'lazy'} fetchPriority={priority?'high':'auto'} decoding="async"/>:<SeafoodImage index={product.imageIndex} label={'Illustrative '+product.categoryName}/>}</div>
}
