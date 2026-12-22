import {readFile} from 'node:fs/promises';
import path from 'node:path';

// Serves the Astro build assets straight from disk. A running `next dev`
// keeps the list of public files it saw at start, so freshly rebuilt landing
// chunks with new hashes would return 404 until a restart. Reading the files
// here means `npm run build:landing` works while the dev server is running.
const TYPES:Record<string,string>={
 '.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8',
 '.css':'text/css; charset=utf-8','.map':'application/json','.json':'application/json',
 '.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg',
 '.woff2':'font/woff2','.woff':'font/woff','.txt':'text/plain; charset=utf-8'
};

export async function GET(_request:Request,{params}:{params:Promise<{path:string[]}>}){
 const {path:parts}=await params;
 const rel=parts.join('/');
 if(!/^[A-Za-z0-9._/-]+$/.test(rel)||rel.includes('..'))return new Response('Not found',{status:404});
 const root=path.join(process.cwd(),'public','landing','_astro');
 const file=path.join(root,rel);
 if(!file.startsWith(root+path.sep))return new Response('Not found',{status:404});
 try{
  const data=await readFile(file);
  return new Response(new Uint8Array(data),{headers:{'Content-Type':TYPES[path.extname(rel)]||'application/octet-stream','Cache-Control':'public, max-age=0, must-revalidate','X-Content-Type-Options':'nosniff'}});
 }catch{
  return new Response('Not found',{status:404});
 }
}
