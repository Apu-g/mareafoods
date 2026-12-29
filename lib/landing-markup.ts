import {readFileSync} from 'node:fs';
import {join} from 'node:path';

export type LandingBundle={markup:string;css:string;module:string};

// Astro compiles the editorial homepage into a static HTML document. Next
// hosts its body, stylesheet and module inside the persistent public shell so
// the homepage's WebGL scenes stay alive across client-side route changes.
export function readLandingBundle():LandingBundle{
 const html=readFileSync(join(process.cwd(),'public/landing/index.html'),'utf8');
 const css=html.match(/<link[^>]*href="(\/landing\/_astro\/[^"]+\.css)"[^>]*>/)?.[1];
 const module=html.match(/<script[^>]*src="(\/landing\/_astro\/[^"]+\.js)"[^>]*>/)?.[1];
 const body=html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1];
 if(!css||!module||!body)throw new Error('Astro landing build missing; run npm run build:landing');
 const markup=body.replace(/<script\b[\s\S]*?<\/script>/gi,'');
 return {markup,css,module};
}
