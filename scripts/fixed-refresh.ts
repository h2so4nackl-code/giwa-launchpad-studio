import {writeFileSync} from 'node:fs';
import {compoundingQueries,inspectCompounding} from '../src/compounding.js';
import {ENDPOINT,seal} from '../src/receipt-core.js';
import {readRPC} from './rpc-read.js';
const out=process.argv[2];if(!out||process.argv.length!==3)throw Error('Usage: npm run compounding:refresh -- NEW_FILE.json');
const records=[];for(const q of compoundingQueries){try{records.push({...q,result:await readRPC(q)});console.log(q.id,'READ')}catch(e){console.error(q.id,'UNAVAILABLE',String(e).slice(0,200));break}}
const env=seal({schemaVersion:1,kind:'compounding',endpoint:ENDPOINT,observedAt:new Date().toISOString(),records});writeFileSync(out,JSON.stringify(env,null,2)+'\n',{flag:'wx'});
const r=inspectCompounding(env);console.log(r.classification,r.coverage);if(r.classification!=='MATCHED_CAPTURE')process.exitCode=2;
