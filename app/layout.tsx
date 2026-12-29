import type {Metadata} from 'next';
import './globals.css';
import './market.css';
import './text-effects.css';
import './route-transitions.css';
import {readLandingBundle} from '@/lib/landing-markup';
import {CartProvider} from '@/components/Cart';
import PublicExperience from '@/components/PublicExperience';

export const metadata:Metadata={metadataBase:new URL(process.env.SITE_URL||'http://localhost:3012'),title:{default:'Marea Foods | The ocean, beautifully preserved',template:'%s | Marea Foods'},description:'Explore premium frozen seafood and fresh catch seafood by advance enquiry. Discover prawns, fish, shellfish and ready-to-cook favourites.',openGraph:{title:'Marea Foods | Frozen seafood and fresh catch',description:'Discover the Marea collection — six seafood categories, one ocean of possibilities.',images:['/images/ocean-hero.webp']},icons:{icon:'/images/marea-brand.webp'}};

export default function RootLayout({children}:{children:React.ReactNode}){
 const landing=readLandingBundle();
 return <html lang="en" suppressHydrationWarning><head><link rel="preload" href="/fonts/fraunces-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous"/><link rel="preload" href="/fonts/manrope-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous"/></head><body suppressHydrationWarning><CartProvider><PublicExperience markup={landing.markup} landingCSS={landing.css} landingModule={landing.module}/>{children}</CartProvider></body></html>;
}
