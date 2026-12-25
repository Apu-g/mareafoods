import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import PublicExperience from '@/components/PublicExperience';

// Astro continues to build the exact existing ocean landing; Next hosts its
// generated markup and bundle in a single persistent public document.
export const dynamic='force-static';
export default function Home(){
 const html=readFileSync(join(process.cwd(),'public/landing/index.html'),'utf8');
 const css=html.match(/<link[^>]*href="(\/landing\/_astro\/[^"]+\.css)"[^>]*>/)?.[1];
 const module=html.match(/<script[^>]*src="(\/landing\/_astro\/[^"]+\.js)"[^>]*>/)?.[1];
 const body=html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1];
 if(!css||!module||!body)throw new Error('Astro landing build missing; run npm run build:landing');
 const markup=body.replace(/<script\b[\s\S]*?<\/script>/gi,'')
  .replace(/href="(\/shop(?:[?][^"]*)?)"/g,'href="/" data-marea-route="$1"');
 return <PublicExperience markup={markup} landingCSS={css} landingModule={module}/>;
}
