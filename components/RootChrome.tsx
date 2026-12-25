'use client';
import {usePathname} from 'next/navigation';
import Header from './Header';
import Footer from './Footer';
import MotionPill from './MotionPill';
export default function RootChrome({children}:{children:React.ReactNode}){
 const path=usePathname();
 if(path==='/')return children;
 return <><a className="skip-link" href="#main">Skip to content</a><Header/>{children}<Footer/><MotionPill/></>;
}
