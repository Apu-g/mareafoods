import {imagePosition} from '@/lib/catalog';
export default function SeafoodImage({index,className='',label}:{index:number;className?:string;label:string}){return <div className={'seafood-image '+className} role="img" aria-label={label} style={{backgroundPosition:imagePosition(index)}}/>}
