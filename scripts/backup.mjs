import {db,dataDir} from '../lib/storage.mjs';
import {mkdirSync,copyFileSync,existsSync,chmodSync} from 'node:fs';
import {join} from 'node:path';
const folder=join(dataDir,'backups',new Date().toISOString().replace(/[:.]/g,'-'));mkdirSync(folder,{recursive:true,mode:0o700});
db.prepare('VACUUM INTO ?').run(join(folder,'lammah.sqlite'));chmodSync(join(folder,'lammah.sqlite'),0o600);
if(existsSync(join(dataDir,'secret')))copyFileSync(join(dataDir,'secret'),join(folder,'secret'));
db.close();console.log('Consistent database snapshot saved. Preserve the same APP_SECRET when restoring.');
