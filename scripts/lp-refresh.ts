import {writeFileSync} from 'node:fs';
import {lpQueries,inspectLP} from '../src/lp.js';
import {ENDPOINT,seal} from '../src/receipt-core.js';
import {readRPC} from './rpc-read.js';
const out=process.argv[2];if(!out||process.argv.length!==3)throw Error('Usage: npm run lp:refresh -- NEW_FILE.json');
const records=[];for(const q of lpQueries){try{records.push({...q,result:await readRPC(q)});console.log(q.id,'READ')}catch(e){console.error(q.id,'UNAVAILABLE',String(e).slice(0,200));break}}
const env=seal({schemaVersion:1,kind:'lp-claims',endpoint:ENDPOINT,observedAt:new Date().toISOString(),records});writeFileSync(out,JSON.stringify(env,null,2)+'\n',{flag:'wx'});
const r=inspectLP(env);console.log(r.classification,r.coverage);if(r.classification!=='MATCHED_CAPTURE')process.exitCode=2;
