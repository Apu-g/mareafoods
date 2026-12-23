// Seal or unseal the local secret file (.env.local) with AES-256-GCM.
// The key lives in .secrets/master.key (mode 600) and is never committed.
// Usage: node scripts/secrets.mjs seal | unseal | status
import {randomBytes,createCipheriv,createDecipheriv,scryptSync} from 'node:crypto';
import {readFile,writeFile,mkdir,chmod,stat} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';

const root=resolve('.');
const envPath=resolve(root,'.env.local');
const dir=resolve(root,'.secrets');
const keyPath=resolve(dir,'master.key');
const encPath=resolve(dir,'env.enc');
const mode=(process.argv[2]||'status').toLowerCase();

async function ensureKey(){
 await mkdir(dir,{recursive:true,mode:0o700});
 if(!existsSync(keyPath)){
  await writeFile(keyPath,randomBytes(32).toString('base64'),{mode:0o600});
  await chmod(keyPath,0o600);
 }
 const raw=(await readFile(keyPath,'utf8')).trim();
 return scryptSync(raw,'marea-env-salt',32);
}
async function seal(){
 if(!existsSync(envPath))throw new Error('.env.local not found');
 const key=await ensureKey();
 const plain=await readFile(envPath);
 const iv=randomBytes(12);
 const cipher=createCipheriv('aes-256-gcm',key,iv);
 const body=Buffer.concat([cipher.update(plain),cipher.final()]);
 const out=Buffer.concat([iv,cipher.getAuthTag(),body]);
 await writeFile(encPath,out,{mode:0o600});
 await chmod(encPath,0o600);
 await chmod(envPath,0o600);
 console.log('Sealed .env.local to .secrets/env.enc ('+out.length+' bytes). File modes set to 600.');
}
async function unseal(){
 if(!existsSync(encPath))throw new Error('.secrets/env.enc not found');
 const key=await ensureKey();
 const buf=await readFile(encPath);
 const iv=buf.subarray(0,12),tag=buf.subarray(12,28),body=buf.subarray(28);
 const decipher=createDecipheriv('aes-256-gcm',key,iv);
 decipher.setAuthTag(tag);
 const plain=Buffer.concat([decipher.update(body),decipher.final()]);
 await writeFile(envPath,plain,{mode:0o600});
 await chmod(envPath,0o600);
 console.log('Unsealed .secrets/env.enc to .env.local (mode 600).');
}
async function status(){
 for(const [name,p] of [['.env.local',envPath],['.secrets/env.enc',encPath],['.secrets/master.key',keyPath]]){
  if(existsSync(p)){const s=await stat(p);console.log(name+': present, mode '+(s.mode&0o777).toString(8).padStart(3,'0')+', '+s.size+' bytes')}
  else console.log(name+': missing');
 }
}
if(mode==='seal')await seal();
else if(mode==='unseal')await unseal();
else await status();
