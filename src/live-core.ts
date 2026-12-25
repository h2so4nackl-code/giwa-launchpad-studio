import {sha256,toHex} from 'viem';
import type {AmmoraV4ConfigSnapshot} from '@ammora-protocol/sdk';
export const chain=91342;
export const registry='0x6d043014972b87406C4757a5f2d655A24e0b0aF9';
export const slot='v4-auto-route-20260917';
export const rpcUrls=['https://sepolia-rpc.giwa.io','https://sepolia-rpc-flashblocks.giwa.io'] as const;
export const methods=['eth_chainId','eth_getBlockByNumber','eth_blockNumber','eth_getCode','eth_call'] as const;
export const isReadMethod=(s:string)=>methods.includes(s as typeof methods[number]);
export type Capture={schemaVersion:1;chainId:number;registry:string;slot:string;blockNumber:bigint;blockHash:string;observedAt:string;nextConfigId:bigint;ids:bigint[];records:{id:bigint;kind:'snapshot';snapshot:AmmoraV4ConfigSnapshot}[];witness?:{mode:'RPC_REPORTED_FINALIZED';endpoints:readonly string[];heads:{number:string;hash:string}[];coreBindingsChecked:boolean;readsCompared:number}};
export type Envelope={schemaVersion:number;sha256:string;payload:string};
const hex32=(s:unknown):s is string=>typeof s==='string'&&/^0x[0-9a-f]{64}$/i.test(s);
const addr=(s:unknown)=>typeof s==='string'&&/^0x[0-9a-f]{40}$/i.test(s);
const big=(x:unknown):x is bigint=>typeof x==='bigint';
export function envelope(data:Capture):Envelope{const payload=JSON.stringify(data,(_,v)=>typeof v==='bigint'?{$bigint:v.toString()}:v);return {schemaVersion:1,sha256:sha256(toHex(payload)).slice(2),payload}}
export function parseCapture(env:Envelope,expectedDigest?:string):Capture{
 if(!env||Object.keys(env).sort().join(',')!=='payload,schemaVersion,sha256'||env.schemaVersion!==1||typeof env.payload!=='string'||env.payload.length>2_000_000||typeof env.sha256!=='string'||!/^[a-f0-9]{64}$/.test(env.sha256)||sha256(toHex(env.payload)).slice(2)!==env.sha256||(expectedDigest&&env.sha256!==expectedDigest))throw Error('Capture integrity mismatch');
 const d=JSON.parse(env.payload,(k,v)=>{
  if(['__proto__','constructor','prototype'].includes(k))throw Error('Unsafe key');
  if(v&&typeof v==='object'&&Object.hasOwn(v,'$bigint')){
   if(Object.keys(v).length!==1||typeof v.$bigint!=='string'||! /^(0|[1-9]\d{0,99}|-[1-9]\d{0,99})$/.test(v.$bigint))throw Error('Invalid bigint tag');
   return BigInt(v.$bigint);
  }
  return v;
 }) as Capture;
 if(!d||d.schemaVersion!==1||d.chainId!==chain||d.registry!==registry||d.slot!==slot||!big(d.blockNumber)||d.blockNumber<=0n||!hex32(d.blockHash)||!big(d.nextConfigId)||d.nextConfigId<=0n||typeof d.observedAt!=='string'||!Number.isFinite(Date.parse(d.observedAt))||!Array.isArray(d.ids)||!Array.isArray(d.records)||d.ids.length<1||d.ids.length>24||d.ids.length!==d.records.length)throw Error('Invalid capture metadata');
 let last=0n;
 for(let i=0;i<d.ids.length;i++){
  const id=d.ids[i],r=d.records[i],s=r?.snapshot;
  if(!big(id)||id<=last||id>=d.nextConfigId||r?.id!==id||r.kind!=='snapshot'||s?.configId!==id||s.asOfBlock!==d.blockNumber||!hex32(s.configHash)||typeof s.enabled!=='boolean'||!addr(s.feePolicy)||!hex32(s.feePolicyVersion)||!s.identity||!addr(s.identity.owner)||!addr(s.identity.feeClaimer)||!big(s.identity.createdAtBlock)||s.identity.createdAtBlock>d.blockNumber||!s.config||!addr(s.config.quoteToken)||!Array.isArray(s.segments)||!s.segments.length||s.segments.length>256)throw Error('Invalid Config evidence or coverage');
  last=id;
 }
 if(d.witness&&(d.witness.mode!=='RPC_REPORTED_FINALIZED'||d.witness.coreBindingsChecked!==true||d.witness.readsCompared!==d.records.length||!Array.isArray(d.witness.endpoints)||JSON.stringify(d.witness.endpoints)!==JSON.stringify(rpcUrls)||!Array.isArray(d.witness.heads)||d.witness.heads.length!==2||d.witness.heads.some(h=>!h||typeof h.number!=='string'||!/^[1-9]\d{0,24}$/.test(h.number)||BigInt(h.number)<d.blockNumber||!hex32(h.hash))))throw Error('Invalid endpoint witness');
 return d;
}
const stringify=(v:unknown)=>JSON.stringify(v,(_,x)=>typeof x==='bigint'?{$bigint:x.toString()}:x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
export function equalCanonical(a:unknown,b:unknown){return stringify(a)===stringify(b)}
export function compareCaptures(base:Capture,next:Capture){
 if(base.chainId!==next.chainId||base.registry!==next.registry||base.slot!==next.slot||next.blockNumber<base.blockNumber||(next.blockNumber===base.blockNumber&&next.blockHash!==base.blockHash))throw Error('Capture chronology or identity mismatch');
 if(next.nextConfigId<base.nextConfigId)throw Error('Registry bound regressed');
 const ids=[...new Set([...base.ids,...next.ids])].sort((a,b)=>a<b?-1:1);
 return ids.map(id=>{
  const a=base.records.find(r=>r.id===id)?.snapshot,b=next.records.find(r=>r.id===id)?.snapshot;
  if(!a||!b)return {id:String(id),status:!a?'NEWLY_OBSERVED':'NOT_RECHECKED',changed:[] as string[]};
  const {asOfBlock:_,...ar}=a,{asOfBlock:__,...br}=b;
  const keys=[...new Set([...Object.keys(ar),...Object.keys(br)])].sort() as (keyof typeof ar)[];
  const changed=keys.filter(k=>!equalCanonical(ar[k],br[k]));
  const status=changed.length===0?'UNCHANGED':changed.some(k=>['configHash','config','segments','identity'].includes(k))?'IMMUTABLE_DRIFT':changed.length===1&&changed[0]==='enabled'?'ENABLED_CHANGED':'POLICY_OR_METADATA_CHANGED';
  return {id:String(id),status,changed};
 });
}
export interface ReadSource{
 endpoint:string; chainId():Promise<number>; finalized():Promise<{number:bigint;hash:string}>; block(n:bigint):Promise<{number:bigint;hash:string}>; verifyCore(n:bigint):Promise<void>; nextId(n:bigint):Promise<bigint>; read(id:bigint,n:bigint):Promise<AmmoraV4ConfigSnapshot>;
}
export async function collect(sources:readonly ReadSource[],now=()=>new Date().toISOString(),pause=async()=>{},mode:'pilot'|'full'='full'):Promise<Envelope>{
 if(sources.length!==2||JSON.stringify(sources.map(s=>s.endpoint))!==JSON.stringify(rpcUrls))throw Error('Two pinned GIWA endpoints required');
 const both=async <T>(fn:(s:ReadSource)=>Promise<T>)=>Promise.all(sources.map(fn));
 const chains=await both(s=>s.chainId());if(chains.some(c=>c!==chain))throw Error('Chain mismatch');
 const heads=await both(s=>s.finalized());if(heads.some(h=>!big(h.number)||h.number<=0n||!hex32(h.hash)))throw Error('Finalized head unavailable');
 const blockNumber=heads[0].number<heads[1].number?heads[0].number:heads[1].number;
 const blocks=await both(s=>s.block(blockNumber));
 if(blocks.some((b,i)=>b.number!==blockNumber||!hex32(b.hash)||(heads[i].number===blockNumber&&heads[i].hash!==b.hash))||blocks[0].hash!==blocks[1].hash)throw Error('Block hash disagreement');
 await both(s=>s.verifyCore(blockNumber));
 const upper=await both(s=>s.nextId(blockNumber));if(upper[0]!==upper[1]||upper[0]<=16n)throw Error('Registry bound mismatch or incomplete historical coverage');
 const ids=mode==='pilot'?[12n,13n,14n,15n]:Array.from({length:16},(_,i)=>BigInt(i+1));
 // The last eight registered IDs are an additional bounded sample, not the whole registry.
 if(mode==='full')for(let i=upper[0]-8n;i<upper[0];i++)if(i>16n)ids.push(i);
 const records:Capture['records']=[];
 for(const id of ids){
  const pair=await both(s=>s.read(id,blockNumber));
  if(pair.some(s=>s.configId!==id||s.asOfBlock!==blockNumber)||!equalCanonical(...pair as [AmmoraV4ConfigSnapshot,AmmoraV4ConfigSnapshot]))throw Error('Config disagreement at ID '+id);
  records.push({id,kind:'snapshot',snapshot:pair[0]});await pause();
 }
 const end=await both(s=>s.block(blockNumber));if(end.some(b=>b.number!==blockNumber||b.hash!==blocks[0].hash))throw Error('Block changed during capture');
 const packed=envelope({schemaVersion:1,chainId:chain,registry,slot,blockNumber,blockHash:blocks[0].hash,observedAt:now(),nextConfigId:upper[0],ids,records,witness:{mode:'RPC_REPORTED_FINALIZED',endpoints:rpcUrls,heads:heads.map(h=>({number:String(h.number),hash:h.hash})),coreBindingsChecked:true,readsCompared:records.length}});
 parseCapture(packed);return packed;
}
