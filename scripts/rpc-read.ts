import {createPublicClient,http,defineChain} from 'viem';
import {CHAIN,ENDPOINT,readonlyMethods,assert,type Query} from '../src/receipt-core.js';
const client=createPublicClient({chain:defineChain({id:CHAIN,name:'GIWA Sepolia',nativeCurrency:{name:'Ether',symbol:'ETH',decimals:18},rpcUrls:{default:{http:[ENDPOINT]}}}),transport:http(ENDPOINT,{retryCount:0,timeout:15000,fetchOptions:{redirect:'error'}})});
let budget=60;export async function readRPC(q:Query){assert(readonlyMethods.has(q.method),'Non-read RPC refused');assert(budget-->0,'Read cap reached');await new Promise(r=>setTimeout(r,700));return await client.request({method:q.method,params:q.params} as Parameters<typeof client.request>[0])}
