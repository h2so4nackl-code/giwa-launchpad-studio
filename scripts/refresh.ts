import {createPublicClient,http,defineChain} from 'viem';
import {getAmmoraV4ConfigAtBlock,getAmmoraV4NextConfigId,verifyAmmoraV4CoreAtBlock,giwaSepoliaAutoRouteDeployment} from '@ammora-protocol/sdk';
import {writeFileSync} from 'node:fs';
import {chain,rpcUrls,isReadMethod,collect,type ReadSource} from '../src/live-core.js';
const counts:Record<string,number>={};
// Both endpoints may share a rate limit; serialize all requests with a global delay.
let queue=Promise.resolve();let stopped=false;
function paced<T>(fn:()=>Promise<T>):Promise<T>{const run=queue.then(async()=>{if(stopped)throw Error('Capture stopped after RPC failure');await new Promise(r=>setTimeout(r,450));try{return await fn()}catch(e){stopped=true;throw e}});queue=run.then(()=>{},()=>{});return run}
const sources=rpcUrls.map(endpoint=>{
 const transport=http(endpoint,{retryCount:0,timeout:15000,fetchOptions:{redirect:'error'}});
 const client=createPublicClient({chain:defineChain({id:chain,name:'GIWA Sepolia',nativeCurrency:{name:'Ether',symbol:'ETH',decimals:18},rpcUrls:{default:{http:[endpoint]}}}),transport:options=>{
  const base=transport(options);const guarded=(async(...params:Parameters<typeof base.request>)=>{const [args,opts]=params;
   if(!isReadMethod(args.method))throw Error('Non-read RPC refused: '+args.method);
   return paced(()=>{counts[args.method]=(counts[args.method]||0)+1;return base.request(args,opts)})
  }) as typeof base.request;return {...base,request:guarded};
 }});
 const launch=giwaSepoliaAutoRouteDeployment.contracts.launch;
 const toHeader=(b:{number:bigint|null;hash:string|null})=>{if(b.number===null||!b.hash)throw Error('Incomplete block header');return {number:b.number,hash:b.hash}};
 return {endpoint,chainId:()=>client.getChainId(),finalized:async()=>toHeader(await client.getBlock({blockTag:'finalized'})),block:async n=>toHeader(await client.getBlock({blockNumber:n})),verifyCore:async n=>{await verifyAmmoraV4CoreAtBlock(client,{configRegistry:launch.configRegistry,launchFactory:launch.factory,graduationAdapter:launch.graduationAdapter,feePolicy:launch.feePolicy},n)},nextId:n=>getAmmoraV4NextConfigId(client,launch.configRegistry,n),read:(id,n)=>getAmmoraV4ConfigAtBlock(client,launch.configRegistry,id,n)} satisfies ReadSource;
});
try{
 const out=process.argv[2],flag=process.argv[3];if(!out||process.argv.length>4||(flag!==undefined&&flag!=='--pilot'))throw Error('Usage: npm run refresh -- NEW_FILENAME.json [--pilot]');
 const result=await collect(sources,undefined,()=>new Promise(r=>setTimeout(r,200)),flag?'pilot':'full');
 writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({result:'CAPTURED',sha256:result.sha256,rpcMethods:counts,scope:'Two endpoints of the same operator report finalized; no independent consensus proof or transaction.'},null,2));
}catch(e){console.error(JSON.stringify({result:'REFUSED_OR_UNAVAILABLE',reason:String(e).slice(0,600),rpcMethods:counts},null,2));process.exitCode=2}
