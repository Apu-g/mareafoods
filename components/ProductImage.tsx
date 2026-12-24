import type {Product} from '@/lib/catalog';
import SeafoodImage from './SeafoodImage';
import {productPhotoPath} from './product-photo';
export default function ProductImage({product,priority=false}:{product:Product;priority?:boolean}){
 const src=productPhotoPath(product);
 return <div className="market-product-art">{src?<img src={src} alt={'Illustrative image of '+product.name} width={380} height={380} loading={priority?'eager':'lazy'} fetchPriority={priority?'high':'auto'} decoding="async"/>:<SeafoodImage index={product.imageIndex} label={'Illustrative '+product.categoryName}/>}</div>
}
