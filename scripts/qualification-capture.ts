import {writeFileSync} from 'node:fs';
import {bundleDossier} from '../src/dossier.js';
import {queryPlan} from '../src/qualification.js';
import {ENDPOINT,seal} from '../src/receipt-core.js';
const d=bundleDossier(), plan=queryPlan(d), [path]=process.argv.slice(2);
if(!path||process.argv.length!==3)throw Error('Provide new output filename');
const records=[];let failure=false;
for(const q of plan){
 try{await new Promise(r=>setTimeout(r,800));const res=await fetch(ENDPOINT,{method:'POST',redirect:'error',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:q.method,params:q.params}),signal:AbortSignal.timeout(15000)});if(!res.ok)throw Error('HTTP '+res.status);const json=await res.json();if(json.error)throw Error('RPC refused'); records.push({...q,result:json.result});console.log('read',q.id)}
 catch(e){failure=true;console.error(String(e));break}
}
writeFileSync(path,JSON.stringify(seal({kind:'giwa-qualification-reads',schemaVersion:1,endpoint:ENDPOINT,observedAt:new Date().toISOString(),dossierDigest:d.sha256,records}),null,2)+'\n',{flag:'wx'});
if(failure)process.exitCode=2
