import {encodeFunctionData,decodeFunctionResult,decodeEventLog,erc20Abi,type Hex,type TransactionReceipt} from 'viem';
import {ammConcentratedPositionManagerV3Abi} from '@ammora-protocol/sdk';
import reference from '../evidence/lp-reference.json';
import {CHAIN,assert,same,quantity,blockHex,observeReceipt,verifyRecheck,openFixed,reads,evaluator,capturedScope,coords,checkedHeader,isHex,type Query,type Stage,type Envelope} from './receipt-core.js';
export const lpReference=reference;
const managerAbi=ammConcentratedPositionManagerV3Abi;
const addr=(s:string)=>s as Hex;
const header=(id:string,n:bigint):Query=>({id,method:'eth_getBlockByNumber',params:[blockHex(n),false]});
const call=(id:string,to:Hex,data:Hex,n:bigint):Query=>({id,method:'eth_call',params:[{to,data},blockHex(n)]});
export const lpQueries:Query[]=[
 {id:'chain',method:'eth_chainId',params:[]},{id:'finalized',method:'eth_getBlockByNumber',params:['finalized',false]},
 ...reference.rows.flatMap(r=>{
 const n=BigInt(r.blockNumber),tokenId=BigInt(r.tokenId);
 return [{id:r.id+'.receipt',method:'eth_getTransactionReceipt',params:[r.hash]} as Query,header(r.id+'.header',n),header(r.id+'.beforeHeader',n-1n),
 ...(['before','after'] as const).flatMap(phase=>{
  const b=phase==='before'?n-1n:n;
  return [
   call(r.id+'.'+phase+'.position',addr(r.manager),encodeFunctionData({abi:managerAbi,functionName:'getPosition',args:[tokenId]}),b),
   call(r.id+'.'+phase+'.owner',addr(r.manager),encodeFunctionData({abi:managerAbi,functionName:'ownerOf',args:[tokenId]}),b),
   ...r.assets.map((a,i)=>call(r.id+'.'+phase+'.balance'+i,addr(a.token),encodeFunctionData({abi:erc20Abi,functionName:'balanceOf',args:[addr(r.recipient)]}),b))
  ]
 }),header(r.id+'.recheck',n)]
 })
];
export type VerifiedPayment={hash:string;block:string;recipient:string;asset:string;raw:string;source:'LP'|'FEE_VAULT';position?:string;eventIndex?:number};
export function inspectLP(env:Envelope){
 const b=openFixed(env,'lp-claims',lpQueries),get=reads(b),stages:Stage[]=[],stage=evaluator(stages),verified:VerifiedPayment[]=[];
 const data=(id:string)=>{const v=get(id);assert(isHex(v),'Invalid eth_call response');return v};
 for(const ref of reference.rows){
 const id=ref.id,receipt=()=>{assert(quantity(get('chain'))===BigInt(CHAIN),'Wrong chain');const r=observeReceipt(addr(ref.hash),get(id+'.receipt'),get(id+'.header'),get('finalized'),{number:BigInt(ref.blockNumber),hash:addr(ref.blockHash)});assert(r.status==='success'&&r.transactionIndex===ref.transactionIndex,'Wrong receipt status or index');return r};
 const principal=()=>{const r=receipt();const h=checkedHeader(get(id+'.header')),p=checkedHeader(get(id+'.beforeHeader'));assert(quantity(p.number)===r.blockNumber-1n&&same(h.parentHash,p.hash),'Prior block link mismatch')};
 const matched=(name:string)=>stages.some(s=>s.id===id+name&&s.status==='MATCHED');
 stage(id+'.receipt',()=>{
  const r=receipt(),events=[];
  for(const l of r.logs.filter(l=>same(l.address,ref.manager))){try{const e=decodeEventLog({abi:managerAbi,topics:l.topics,data:l.data,strict:true});if(e.eventName==='PositionFeesClaimed')events.push({event:e.args,log:l})}catch{}}
  assert(events.length===1,'Expected one manager PositionFeesClaimed event');
  const {event:e,log}=events[0];assert(e.tokenId===BigInt(ref.tokenId)&&same(e.recipient,ref.recipient)&&log.logIndex===ref.logIndex,'Manager event identity mismatch');
  assert(e.baseAmount===BigInt(ref.assets[0].amountRaw)&&e.quoteAmount===BigInt(ref.assets[1].amountRaw),'Claim event amount differs');
  return {...coords(r),manager:ref.manager,tokenId:ref.tokenId,recipient:ref.recipient,baseRaw:String(e.baseAmount),quoteRaw:String(e.quoteAmount),eventIndex:String(log.logIndex)}
 });
 stage(id+'.transfers',()=>{
  assert(matched('.receipt'),'Claim receipt prerequisite failed');const r=receipt(),detail:Record<string,string>={};
  for(const [i,a] of ref.assets.entries()){
   let credited=0n,debited=0n,knownSource=0n;
   for(const l of r.logs.filter(l=>same(l.address,a.token))){try{const e=decodeEventLog({abi:erc20Abi,topics:l.topics,data:l.data,strict:true});if(e.eventName==='Transfer'){if(same(e.args.to,ref.recipient)){credited+=e.args.value;if(same(e.args.from,ref.pool)||same(e.args.from,ref.manager))knownSource+=e.args.value}if(same(e.args.from,ref.recipient))debited+=e.args.value}}catch{}}
   assert(credited-debited===BigInt(a.amountRaw)&&knownSource===BigInt(a.amountRaw)&&credited===knownSource&&debited===0n&&credited>0n,'Recipient transfer conservation or source mismatch');
   detail['asset'+i]=a.token;detail['net'+i+'Raw']=String(credited-debited);
  }return detail;
 });
 stage(id+'.balances',()=>{
  assert(matched('.transfers'),'Claim transfers prerequisite failed');principal();const detail:Record<string,string>={};
  for(const [i,a] of ref.assets.entries()){
   const x=decodeFunctionResult({abi:erc20Abi,functionName:'balanceOf',data:data(id+'.before.balance'+i)}),y=decodeFunctionResult({abi:erc20Abi,functionName:'balanceOf',data:data(id+'.after.balance'+i)});
   assert(y-x===BigInt(a.amountRaw),'Exact block balance delta differs');
   detail['asset'+i]=a.token;detail['before'+i+'Raw']=String(x);detail['after'+i+'Raw']=String(y);detail['received'+i+'Raw']=String(y-x)
  }return {...detail,scope:'Block-balance corroboration, not individual transaction state proof'};
 });
 stage(id+'.position',()=>{
  principal();const decode=(phase:string)=>decodeFunctionResult({abi:managerAbi,functionName:'getPosition',data:data(id+'.'+phase+'.position')});
  const owner=(phase:string)=>decodeFunctionResult({abi:managerAbi,functionName:'ownerOf',data:data(id+'.'+phase+'.owner')});
  const a=decode('before'),z=decode('after');assert(same(owner('before'),ref.owner)&&same(owner('after'),ref.owner)&&same(a.pool,ref.pool)&&same(z.pool,ref.pool),'Position owner/pool mismatch');
  assert(a.poolPositionId===z.poolPositionId&&a.unlockedLiquidity===z.unlockedLiquidity&&a.vestedLiquidity===z.vestedLiquidity&&a.permanentLockedLiquidity===z.permanentLockedLiquidity,'Sampled principal changed');
  return {owner:ref.owner,pool:ref.pool,positionId:String(a.poolPositionId),unlockedRaw:String(a.unlockedLiquidity),vestedRaw:String(a.vestedLiquidity),permanentLockedRaw:String(a.permanentLockedLiquidity),feeBaseStoredBeforeRaw:String(a.feeBaseOwed),feeBaseStoredAfterRaw:String(z.feeBaseOwed),feeQuoteStoredBeforeRaw:String(a.feeQuoteOwed),feeQuoteStoredAfterRaw:String(z.feeQuoteOwed),scope:'Stored fee fields are not necessarily full accrued entitlement. Sampled principal state unchanged; no inference about future withdrawal rights.'}
 });
 stage(id+'.recheck',()=>{receipt();verifyRecheck(get(id+'.header'),get(id+'.recheck'));return {block:ref.blockNumber,hash:ref.blockHash}});
 if(['.receipt','.transfers','.balances','.position','.recheck'].every(matched)){for(const a of ref.assets)verified.push({hash:ref.hash,block:ref.blockNumber,recipient:ref.recipient,asset:a.token,raw:a.amountRaw,source:'LP',position:ref.tokenId,eventIndex:ref.logIndex})}
 }
 const matched=stages.filter(s=>s.status==='MATCHED').length;return {schemaVersion:1,kind:'lp-claims',captureSHA256:env.sha256,observedAt:b.observedAt,sourceReference:reference.source,classification:matched===stages.length?'MATCHED_CAPTURE':'INCOMPLETE_OR_REFUSED',coverage:{requests:b.records.length,expected:lpQueries.length,matchedStages:matched,expectedStages:stages.length,verifiedPayments:verified.length},scope:'Two documented KGPT concentrated LP claims only. No simulated claim, new transaction, or entitlement inference. '+capturedScope,stages,verifiedPayments:verified}
}
