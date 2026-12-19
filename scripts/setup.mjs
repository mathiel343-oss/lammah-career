import {createInterface} from 'node:readline/promises';
import {stdin,stdout} from 'node:process';
import {randomUUID} from 'node:crypto';
import {db,hashPassword} from '../lib/storage.mjs';
if(db.prepare("SELECT id FROM users WHERE role='admin' LIMIT 1").get()){console.log('Administrator already exists. Setup is locked.');process.exit(0);}
const rl=createInterface({input:stdin,output:stdout});
console.log('Create your Lammah administrator. This is a local command, not a public setup endpoint.');
const name=(await rl.question('Name: ')).trim();const email=(await rl.question('Email: ')).trim().toLowerCase();
// Password is read without terminal echo when the terminal supports raw mode.
async function hidden(prompt){stdout.write(prompt);if(!stdin.isTTY)return rl.question('');rl.close();stdin.setRawMode(true);stdin.resume();let value='';return new Promise((resolve,reject)=>{const onData=(data)=>{const s=data.toString();for(const c of s){if(c==='\u0003'){cleanup();reject(Error('Cancelled'));return;}if(c==='\r'||c==='\n'){cleanup();stdout.write('\n');resolve(value);return;}if(c==='\u007f'||c==='\b')value=value.slice(0,-1);else value+=c;}};function cleanup(){stdin.off('data',onData);stdin.setRawMode(false);stdin.pause();}stdin.on('data',onData);});}
const pass=await hidden('Password (12+ characters, hidden): ');
if(!name||!/^\S+@\S+\.\S+$/.test(email)||pass.length<12||pass.length>128){console.error('Invalid name, email or password.');process.exit(1);}
db.prepare("INSERT INTO users(id,name,email,password,role) VALUES(?,?,?,?,'admin')").run(randomUUID(),name,email,await hashPassword(pass));rl.close();db.close();console.log('Administrator created. Run npm start.');
