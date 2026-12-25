import {createPublicClient,http,defineChain} from 'viem';
import {writeFileSync} from 'node:fs';
import {lifecycleQueries,lifecycleMethods} from '../src/lifecycle-reads.js';
import {sealLifecycle} from '../src/lifecycle.js';
const endpoint='https://sepolia-rpc.giwa.io';
const client=createPublicClient({chain:defineChain({id:91342,name:'GIWA Sepolia',nativeCurrency:{name:'Ether',symbol:'ETH',decimals:18},rpcUrls:{default:{http:[endpoint]}}}),transport:http(endpoint,{retryCount:0,timeout:15000,fetchOptions:{redirect:'error'}})});
try{
 const out=process.argv[2];if(!out||process.argv.length!==3)throw Error('Usage: npm run lifecycle:refresh -- NEW_FILE.json');
 const records=[];
 for(const q of lifecycleQueries){
  if(!lifecycleMethods.has(q.method))throw Error('Non-read RPC refused');
  await new Promise(r=>setTimeout(r,700));
  try{
   // Raw RPC receipt/log bytes are retained for offline SDK decoding.
   const result=await client.request({method:q.method,params:q.params} as Parameters<typeof client.request>[0]);
   records.push({...q,result});
   console.log(q.id,'READ');
  }catch(e){console.error(q.id,'REFUSED_OR_UNAVAILABLE',String(e).slice(0,200));break}
 }
 const body={schemaVersion:1,endpoint,observedAt:new Date().toISOString(),records};
 writeFileSync(out,JSON.stringify(sealLifecycle(body),null,2)+'\n',{flag:'wx'});
 console.log(records.length,'of',lifecycleQueries.length,'read');
 if(records.length!==lifecycleQueries.length)process.exitCode=2;
}catch(e){console.error(String(e).slice(0,300));process.exitCode=2}
