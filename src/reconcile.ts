import {assert,observeReceipt,open,seal,quantity,same,isHash,isAddress,isHex,checkedHeader,verifyRecheck,CHAIN,ENDPOINT,blockHex,type Envelope} from './receipt-core.js';
import {openScreen} from './screen.js';
import {openLifecycle} from './lifecycle.js';
import {openFixed} from './receipt-core.js';
import {compoundingQueries} from './compounding.js';
import {lpQueries} from './lp.js';
import {openCase,type Kind} from './workbench.js';
import {decodeEventLog,erc20Abi, type Hex, type Abi, type RpcTransactionReceipt} from 'viem';
import {ammoraLaunchPoolV4Abi,ammoraGraduationAdapterV4Abi,ammConcentratedPoolV3Abi,feeVaultAbi,ammoraLaunchConfigRegistryV4Abi,ammoraLaunchFactoryV4Abi,ammConcentratedPositionManagerV3Abi} from '@ammora-protocol/sdk';
import {launch,ref} from './lifecycle-reads.js';

type Observation={source:string;hash:Hex;receipt:unknown;header:unknown;finalized:unknown;recheck?:unknown};
const norm=(o:unknown)=>JSON.stringify(o,(_,v)=>typeof v==='bigint'?v.toString():typeof v==='string'&&/^0x[0-9a-f]*$/i.test(v)?v.toLowerCase():v);
export function observations(env:Envelope):Observation[]{
 const slots=openCase(env),out:Observation[]=[];
 for(const [kind,capture] of Object.entries(slots) as [Kind,Envelope][]){
  if(kind==='receipt-screen'){out.push(...screenObservations(capture,kind));continue}
  const b=kind==='lifecycle'?openLifecycle(capture):openFixed(capture,kind,kind==='compounding'?compoundingQueries:lpQueries);
  const m=new Map(b.records.map(r=>[r.id,r.result]));
  if(quantity(m.get('chain'))!==BigInt(CHAIN))throw Error('Wrong chain');
  for(const row of b.records.filter(r=>r.method==='eth_getTransactionReceipt')){
   const receipt=row.result as RpcTransactionReceipt|null;
   const header=b.records.find(h=>h.method==='eth_getBlockByNumber'&&receipt&&same((h.result as {hash?:string})?.hash,receipt.blockHash))?.result;
   assert(isHash(row.params[0]),'Invalid queried hash');
   out.push({source:kind,hash:row.params[0],receipt,header,finalized:m.get('finalized')})
  }
 }
 return out
}
export function screenObservations(env:Envelope,source='fresh-screen'):Observation[]{
 const b=openScreen(env);assert(quantity(b.chainId)===BigInt(CHAIN),'Wrong chain');
 return b.hashes.map((hash,i)=>({source,hash,receipt:b.rows[i]?.receipt,header:b.rows[i]?.header,recheck:b.rows[i]?.recheck,finalized:b.finalized}))
}
export function receiptFingerprint(o:Observation){
 assert(o.receipt&&o.header&&o.finalized,'Observation missing');
 if(o.source.endsWith('screen')){assert(o.recheck,'Missing header recheck');verifyRecheck(o.header,o.recheck)}
 const r=observeReceipt(o.hash,o.receipt,o.header,o.finalized);
 const h=checkedHeader(o.header);
 const logs=r.logs.map(x=>({index:x.logIndex,emitter:x.address,topics:x.topics,data:x.data})).sort((a,b)=>a.index-b.index);
 const canonical={hash:o.hash,block:r.blockNumber,blockHash:r.blockHash,index:r.transactionIndex,status:r.status,from:r.from,to:r.to,contractAddress:r.contractAddress,gasUsed:r.gasUsed,cumulativeGasUsed:r.cumulativeGasUsed,effectiveGasPrice:r.effectiveGasPrice,headerParent:h.parentHash,headerTransactions:h.transactions,logs};
 const data=JSON.parse(norm(canonical));
 return {data,digest:seal(data).sha256};
}
export function reconcile(caseEnv:Envelope,fresh?:Envelope){
 const obs=[...observations(caseEnv),...(fresh?screenObservations(fresh):[])];
 const rows: {hash:string;source:string;status:string;digest?:string;reason?:string}[]=[];
 const by=new Map<string,ReturnType<typeof receiptFingerprint>>();
 const conflicts=new Set<string>();
 for(const o of obs){
  try{const p=receiptFingerprint(o),key=o.hash.toLowerCase(),prev=by.get(key);if(prev&&prev.digest!==p.digest)conflicts.add(key);else by.set(key,p);
   rows.push({hash:key,source:o.source,status:'MATCHED',digest:p.digest});
  }catch(e){rows.push({hash:o.hash,source:o.source,status:'REFUSED_OR_MISSING',reason:String(e).slice(0,200)})}
 }
 const agreed=[...by.entries()].filter(([k])=>!conflicts.has(k)).map(([hash,p])=>({hash,...p}));
 const repeated=rows.filter(r=>r.status==='MATCHED'&&rows.filter(s=>s.hash===r.hash&&s.status==='MATCHED').length>1).map(r=>r.hash);
 return {classification:conflicts.size?'CONFLICT_REFUSED':rows.some(r=>r.status!=='MATCHED')?'INCOMPLETE_OR_REFUSED':'OBSERVATIONS_MATCHED',rows,conflicts:[...conflicts].sort(),unique:by.size,repeated:[...new Set(repeated)].sort(),agreed,scope:'Exact selected receipt fields and block transaction list comparison. No independent trie or consensus verification; RPC observations and their hashes are not signatures.'}
}
const known:Record<string,{role:string;abi:Abi}>=Object.fromEntries([
 [ref.contracts.curve,'documented KGPT curve',ammoraLaunchPoolV4Abi],
 [ref.contracts.pool,'documented KGPT pool',ammConcentratedPoolV3Abi],
 [ref.contracts.manager,'documented position manager',ammConcentratedPositionManagerV3Abi],
 [launch.graduationAdapter,'SDK graduation adapter',ammoraGraduationAdapterV4Abi],
 [launch.feeVault,'SDK fee vault',feeVaultAbi],
 [ref.contracts.token,'documented KGPT token',erc20Abi],
 [ref.quoteToken,'documented WETH token',erc20Abi],
 [launch.factory,'SDK launch factory',ammoraLaunchFactoryV4Abi],
 [launch.configRegistry,'SDK config registry',ammoraLaunchConfigRegistryV4Abi],
].filter(([a])=>typeof a==='string').map(([a,role,abi])=>[String(a).toLowerCase(),{role:String(role),abi:abi as Abi}]));
export function eventCatalog(r:ReturnType<typeof reconcile>){
 assert(r.classification!=='CONFLICT_REFUSED','Contradictory receipts');
 const rows=r.agreed.flatMap(p=>(p.data.logs as {index:number;emitter:string;topics:Hex[];data:Hex}[]).map(l=>{
  const k=known[l.emitter];let decoding:unknown=null;
  if(k)try{const e=decodeEventLog({abi:k.abi,topics:l.topics as [Hex,...Hex[]],data:l.data,strict:true});decoding=JSON.parse(norm(e))}catch{}
  return {hash:p.hash,block:p.data.block,blockHash:p.data.blockHash,index:l.index,emitter:l.emitter,role:k?.role??'UNPINNED',status:decoding?'PINNED_ABI_DECODED':k?'PINNED_UNKNOWN_EVENT':'UNPINNED_EMITTER',decoding}
 }));
 return {classification:r.classification,rows,decoded:rows.filter(x=>x.decoding).length,scope:'Pinned address and SDK ABI interpretation for documented scope only; no bytecode identity or token legitimacy inferred from ABI decode.'}
}
export type LogProbe={hash:string;block:string;blockHash:string;index:number;address:string;topic:Hex;data:Hex;topics:Hex[]};
export function logProbes(r:ReturnType<typeof reconcile>):LogProbe[]{
 assert(r.classification==='OBSERVATIONS_MATCHED','Complete consistent receipt evidence required');
 const selected=['config','terminal','migrate'];
 return selected.map(id=>{
  const hash=ref.rows.find(x=>x.id===id)!.hash;
  const p=r.agreed.find(x=>same(x.hash,hash));assert(p,'Missing documented receipt '+id);
  const logs=p.data.logs as {index:number;emitter:string;topics:Hex[];data:Hex}[];
  const emitter=id==='config'?launch.configRegistry:id==='terminal'?ref.contracts.curve:launch.graduationAdapter;
  const l=logs.find(x=>same(x.emitter,emitter)&&x.topics.length>0);
  assert(l,'Missing expected pinned emitter log '+id);
  return {hash:p.hash,block:p.data.block,blockHash:p.data.blockHash,index:l.index,address:l.emitter,topic:l.topics[0],data:l.data,topics:l.topics};
 })
}
export function logQuery(p:LogProbe){return {fromBlock:blockHex(BigInt(p.block)),toBlock:blockHex(BigInt(p.block)),address:p.address,topics:[p.topic]}}
export function inspectLogCapture(r:ReturnType<typeof reconcile>,env:Envelope){
 const b=open(env) as {kind:string;schemaVersion:number;endpoint:string;observedAt:string;chainId:unknown;rows:{query:ReturnType<typeof logQuery>;result:unknown}[]};
 assert(b.kind==='exact-block-log-probes'&&b.schemaVersion===1&&b.endpoint===ENDPOINT&&Number.isFinite(Date.parse(b.observedAt))&&Array.isArray(b.rows)&&b.rows.length<=3,'Malformed log capture');
 assert(quantity(b.chainId)===BigInt(CHAIN),'Wrong probe chain');
 const rows=logProbes(r).map((p,i)=>{
  const raw=b.rows[i];if(!raw)return {probe:p,status:'UNOBSERVED'};
  try{
   assert(norm(raw.query)===norm(logQuery(p)),'Unexpected log query');
   assert(Array.isArray(raw.result)&&raw.result.length<=500,'Invalid log query result');
   const seen=new Set<string>();let found=false;
   for(const l of raw.result){
    assert(l&&typeof l==='object'&&l.removed!==true&&same(l.blockHash,p.blockHash)&&quantity(l.blockNumber)===BigInt(p.block)&&same(l.address,p.address)&&Array.isArray(l.topics)&&l.topics.length<=4&&l.topics.every(isHash)&&same(l.topics[0],p.topic)&&isHex(l.data)&&isHash(l.transactionHash),'Foreign or invalid indexed log');
    quantity(l.transactionIndex);const key=String(quantity(l.logIndex));assert(!seen.has(key),'Duplicated block log index');seen.add(key);
    if(same(l.transactionHash,p.hash)&&key===String(p.index)){assert(norm(l.topics)===norm(p.topics)&&same(l.data,p.data),'Receipt/index payload mismatch');const tx=r.agreed.find(x=>x.hash===p.hash)!;assert(quantity(l.transactionIndex)===BigInt(tx.data.index),'Receipt/index transaction index mismatch');found=true}
   }
   assert(found,'Selected receipt log absent from index');return {probe:p,status:'MATCHED',returned:raw.result.length};
  }catch(e){return {probe:p,status:'REFUSED',reason:String(e).slice(0,200)}}
 });
 return {classification:rows.every(x=>x.status==='MATCHED')?'INDEX_SAMPLE_MATCHED':'INCOMPLETE_OR_REFUSED',rows,scope:'Selected exact-block eth_getLogs results agree with receipt logs; no proof of entire index completeness or independent operator.'}
}
