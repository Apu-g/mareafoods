import type {Product} from '@/lib/catalog';
const available=new Set(["shrimp-1","shrimp-2","shrimp-3","shrimp-4","marine-1","marine-2","marine-3","marine-4","marine-5","marine-6","marine-7","marine-8","marine-9","marine-10","marine-11","freshwater-1","freshwater-2","freshwater-3","cephalopods-1","cephalopods-2","cephalopods-3","shellfish-1","shellfish-2","shellfish-3","shellfish-4","ready-1","ready-2","ready-3","ready-4","ready-5"]);
export function productPhotoPath(product:Product):string|null{
 return product.imageUrl||(available.has(product.id)?'/images/products/'+encodeURIComponent(product.id)+'.webp':null);
}
