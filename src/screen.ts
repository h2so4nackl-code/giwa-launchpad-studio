import {decodeEventLog,erc20Abi,type Hex} from 'viem';
import {ENDPOINT,CHAIN,assert,isHash,same,quantity,observeReceipt,verifyRecheck,open,seal,checkedHeader,capturedScope,type Envelope} from './receipt-core.js';
import {compounding} from './compounding.js';
import compoundingCapture from '../evidence/compounding-capture.json';
export type ScreenRow={hash:Hex;receipt?:unknown;header?:unknown;recheck?:unknown};
export type ScreenBody={schemaVersion:1;kind:'receipt-screen';endpoint:string;observedAt:string;provenance:string;chainId:unknown;finalized:unknown;hashes:Hex[];rows:ScreenRow[]};
export function validatedHashes(hashes:unknown):Hex[]{
 assert(Array.isArray(hashes)&&hashes.length>=1&&hashes.length<=8&&hashes.every(isHash),'Provide 1–8 valid transaction hashes');
 const canonical=hashes.map(h=>h.toLowerCase() as Hex);assert(new Set(canonical).size===canonical.length,'Duplicate transaction hash');return canonical
}
export function openScreen(env:Envelope):ScreenBody{
 const b=open(env) as ScreenBody;assert(b&&b.schemaVersion===1&&b.kind==='receipt-screen'&&b.endpoint===ENDPOINT&&Number.isFinite(Date.parse(b.observedAt))&&typeof b.provenance==='string'&&b.provenance.length<=350,'Invalid receipt screen metadata');
 const hashes=validatedHashes(b.hashes);assert(Array.isArray(b.rows)&&b.rows.length<=hashes.length,'Invalid screen coverage');
 b.rows.forEach((r,i)=>assert(r&&same(r.hash,hashes[i])&&Object.keys(r).every(k=>['hash','receipt','header','recheck'].includes(k)),'Receipt sequence or unsupported row'));
 return b
}
export function inspectScreen(env:Envelope){
 const b=openScreen(env),hashes=validatedHashes(b.hashes);let global:string|undefined;
 try{assert(quantity(b.chainId)===BigInt(CHAIN),'Wrong chain');checkedHeader(b.finalized)}catch(e){global=String(e)}
 const rows=hashes.map((hash,i)=>{
  const raw=b.rows[i];if(global)return {hash,status:'REFUSED',reason:global};
  if(!raw?.receipt||!raw.header||!raw.recheck)return {hash,status:'UNOBSERVED',reason:'Receipt/header/recheck missing; no transaction success inferred'};
  try{
   const r=observeReceipt(hash,raw.receipt,raw.header,b.finalized);verifyRecheck(raw.header,raw.recheck);
   const transfers=[] as {emitter:string;from:string;to:string;raw:string;index:number}[];
   // Only ERC20 Transfer-shaped events. No issuer, asset validity or payment attribution inferred.
   for(const l of r.logs){try{const e=decodeEventLog({abi:erc20Abi,topics:l.topics,data:l.data,strict:true});if(e.eventName==='Transfer')transfers.push({emitter:l.address,from:e.args.from,to:e.args.to,raw:String(e.args.value),index:l.logIndex})}catch{}}
   return {hash,status:r.status==='success'?'RPC_SUCCESS_MATCHED':'RPC_REVERTED_MATCHED',block:String(r.blockNumber),blockHash:r.blockHash,transactionIndex:r.transactionIndex,from:r.from,to:r.to,gasUsedRaw:String(r.gasUsed),logCount:r.logs.length,transferShapes:transfers};
  }catch(e){return {hash,status:'REFUSED',reason:String(e).slice(0,240)}}
 });
 const matched=rows.filter(r=>r.status.endsWith('_MATCHED')).length;
 return {schemaVersion:1,kind:'receipt-screen',captureSHA256:env.sha256,observedAt:b.observedAt,source:b.endpoint,provenance:b.provenance,
 classification:matched===hashes.length?'ALL_RECEIPTS_MATCHED':'INCOMPLETE_OR_REFUSED',
 coverage:{requested:hashes.length,matched,success:rows.filter(r=>r.status==='RPC_SUCCESS_MATCHED').length,reverted:rows.filter(r=>r.status==='RPC_REVERTED_MATCHED').length,unobserved:rows.filter(r=>r.status==='UNOBSERVED').length,refused:rows.filter(r=>r.status==='REFUSED').length},
 scope:capturedScope+' Generic receipt screening does not authenticate contract roles, token issuers, balances, fees or payments. Transfer-shaped logs are not proof of actual token value.',rows};
}
export function bundledReceiptScreen(){
 const b=JSON.parse(compoundingCapture.payload),m=new Map<string,unknown>(b.records.map((r:{id:string;result:unknown})=>[r.id,r.result]));
 return seal({schemaVersion:1,kind:'receipt-screen',endpoint:ENDPOINT,observedAt:b.observedAt,provenance:'Projection of actual v2 compounding capture '+compoundingCapture.sha256+'; no new RPC requests',chainId:m.get('chain'),finalized:m.get('finalized'),hashes:[compounding.hash],rows:[{hash:compounding.hash,receipt:m.get('receipt'),header:m.get('header'),recheck:m.get('recheck')}]});
}
