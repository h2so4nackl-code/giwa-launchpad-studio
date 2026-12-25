import {readFileSync,writeFileSync} from 'node:fs';
import {assert,seal,ENDPOINT,CHAIN,quantity} from '../src/receipt-core.js';
import {createCase,bundleSlots} from '../src/workbench.js';
import {reconcile,logProbes,logQuery,inspectLogCapture} from '../src/reconcile.js';
const fresh=JSON.parse(readFileSync('evidence/v6-fresh-screen.json','utf8'));
const r=reconcile(createCase(bundleSlots),fresh);
let count=0;
async function request(method:'eth_chainId'|'eth_getLogs',params:unknown[]){
 assert(++count<=4,'RPC read cap');
 await new Promise(r=>setTimeout(r,700));
 const resp=await fetch(ENDPOINT,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:count,method,params}),redirect:'error',signal:AbortSignal.timeout(15000)});
 assert(resp.ok,'RPC HTTP failure');const bytes=await resp.text();assert(bytes.length<=500000,'RPC response too large');const v=JSON.parse(bytes);assert(v.id===count&&!v.error&&Object.hasOwn(v,'result'),'RPC protocol failure');return v.result;
}
try{
 const dest=process.argv[2];assert(dest&&process.argv.length===3,'Specify new capture path');
 const chainId=await request('eth_chainId',[]);assert(quantity(chainId)===BigInt(CHAIN),'Wrong network');
 const rows=[];for(const p of logProbes(r)){const query=logQuery(p);rows.push({query,result:await request('eth_getLogs',[query])})}
 const env=seal({kind:'exact-block-log-probes',schemaVersion:1,endpoint:ENDPOINT,observedAt:new Date().toISOString(),chainId,rows});
 writeFileSync(dest,JSON.stringify(env,null,2)+'\n',{flag:'wx'});
 console.log('Read calls',count,inspectLogCapture(r,env));
}catch(e){console.error(String(e));process.exitCode=2}
