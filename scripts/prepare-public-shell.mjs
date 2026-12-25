import {readFile,writeFile} from 'node:fs/promises';
const lenis=await readFile('node_modules/lenis/dist/lenis.css','utf8');
const globals=(await readFile('app/globals.css','utf8')).replace(/@import\s+["']lenis\/dist\/lenis\.css["'];?/,lenis);
const market=await readFile('app/market.css','utf8');
await writeFile('public/landing/market-shell.css',globals+'\n'+market);
