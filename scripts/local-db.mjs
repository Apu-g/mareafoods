// Local development only. A persistent, project-scoped DB, bound to loopback.
import {MongoMemoryServer} from 'mongodb-memory-server-core';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=resolve('.local-db');await mkdir(root,{recursive:true,mode:0o700});
process.env.MONGOMS_DOWNLOAD_DIR??=resolve('.cache/mongodb-binaries');
if(process.platform==='linux')process.env.MONGOMS_DISTRO??='ubuntu-24.04';
const mongo=await MongoMemoryServer.create({binary:{version:'8.0.5'},instance:{dbPath:root,ip:'127.0.0.1',port:27028,storageEngine:'wiredTiger'}});
console.log('Marea development MongoDB listening on 127.0.0.1:27028. Data directory: '+root);
let stopping=false;
async function stop(){if(stopping)return;stopping=true;await mongo.stop({doCleanup:false,force:false});process.exit(0)}
process.on('SIGINT',stop);process.on('SIGTERM',stop);
await new Promise(()=>{});
