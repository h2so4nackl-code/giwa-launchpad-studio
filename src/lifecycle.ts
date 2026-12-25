import {sha256,toHex} from 'viem';
export function sealLifecycle(body:unknown){const payload=JSON.stringify(body);return {schemaVersion:1,sha256:sha256(toHex(payload)).slice(2),payload}}
import {decodeEventLog,decodeFunctionResult,erc20Abi,formatTransactionReceipt,zeroAddress,type Hex,type TransactionReceipt,type RpcTransactionReceipt} from 'viem';
import {parseAmmoraV4ConfigCreatedReceipt,parseAmmoraV4LaunchCreatedReceipt,parseAmmoraV4SwapReceipt,parseAmmoraV4MigratedReceipt,ammoraLaunchPoolV4Abi,ammoraGraduationAdapterV4Abi,ammConcentratedPoolV3Abi,feeVaultAbi} from '@ammora-protocol/sdk';
import {lifecycleQueries,launch,ref,addr} from './lifecycle-reads.js';
const SOURCE='https://sepolia-rpc.giwa.io';
const hex=(x:unknown):x is Hex=>typeof x==='string'&&/^0x[0-9a-f]*$/i.test(x);
const hash=(x:unknown):x is Hex=>hex(x)&&x.length===66;
const same=(a:unknown,b:unknown)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();
const eq=(a:unknown,b:unknown,msg:string)=>{if(!same(a,b))throw Error(msg)};
const requireTruth=(b:unknown,m:string)=>{if(!b)throw Error(m)};
const quantity=(x:unknown)=>{if(typeof x!=='string'||!/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(x)||x.length>66)throw Error('Invalid RPC quantity');return BigInt(x)};
export type LifecycleEnvelope=ReturnType<typeof sealLifecycle>;
type RecordRow={id:string;method:string;params:unknown[];result:unknown};
type Body={schemaVersion:1;endpoint:string;observedAt:string;records:RecordRow[]};
export function openLifecycle(env:LifecycleEnvelope):Body{
 if(!env||Object.keys(env).sort().join(',')!=='payload,schemaVersion,sha256'||env.schemaVersion!==1||typeof env.payload!=='string'||env.payload.length>2_000_000||env.sha256!==sha256(toHex(env.payload)).slice(2))throw Error('Lifecycle capture integrity mismatch');
 const b=JSON.parse(env.payload,(k,v)=>{if(['__proto__','constructor','prototype'].includes(k))throw Error('Unsafe key');return v}) as Body;
 if(!b||b.schemaVersion!==1||b.endpoint!==SOURCE||!Number.isFinite(Date.parse(b.observedAt))||!Array.isArray(b.records)||b.records.length>lifecycleQueries.length)throw Error('Invalid lifecycle capture metadata');
 b.records.forEach((r,i)=>{
  const q=lifecycleQueries[i];if(!r||r.id!==q.id||r.method!==q.method||JSON.stringify(r.params)!==JSON.stringify(q.params)||!Object.hasOwn(r,'result'))throw Error('RPC record order, identity or parameters differ');
 });
 return b;
}
type Stage={id:string;status:'MATCHED'|'UNOBSERVED'|'REFUSED';details:Record<string,string>;reason?:string};
export function inspectLifecycle(env:LifecycleEnvelope){
 const b=openLifecycle(env),records=new Map(b.records.map(r=>[r.id,r.result])),stages:Stage[]=[];
 const get=(id:string)=>{if(!records.has(id)||records.get(id)==null)throw new Unobserved(id);return records.get(id)};
 const globalFailure=()=>{try{requireTruth(quantity(get('chain'))===91342n,'Wrong chain'); const fin=get('finalized') as Record<string,unknown>;requireTruth(hash(fin.hash),'Invalid finalized hash');const n=quantity(fin.number);return {number:n,error:''}}catch(e){return {number:null,error:String(e)}}};
 const global=globalFailure();
 function stage(id:string,f:()=>Record<string,string>){
  try{if(global.error)throw Error(global.error);stages.push({id,status:'MATCHED',details:f()})}
  catch(e){stages.push({id,status:e instanceof Unobserved?'UNOBSERVED':'REFUSED',details:{},reason:String(e).slice(0,240)})}
 }
 function receipt(id:string):TransactionReceipt{
  const exp=ref.rows.find(r=>r.id===id)!;
  const r=get(id+'.receipt') as RpcTransactionReceipt,h=get(id+'.header') as Record<string,unknown>;
  eq(r.transactionHash,exp.hash,'Receipt hash mismatch');
  requireTruth(quantity(r.blockNumber)===BigInt(exp.blockNumber),'Receipt block number mismatch');eq(r.blockHash,exp.blockHash,'Receipt block hash mismatch');
  requireTruth(r.status==='0x1','Receipt unsuccessful');eq(h.hash,exp.blockHash,'Canonical header mismatch');requireTruth(quantity(h.number)===BigInt(exp.blockNumber),'Header block mismatch');
  requireTruth(global.number!==null&&global.number>=BigInt(exp.blockNumber),'Receipt not below reported finalized head');
  const index=Number(quantity(r.transactionIndex));requireTruth(Array.isArray(h.transactions)&&index<h.transactions.length&&same(h.transactions[index],exp.hash),'Transaction not at header index');
  requireTruth(Array.isArray(r.logs)&&r.logs.length<=500,'Invalid receipt logs');
  const seen=new Set<string>();
  for(const l of r.logs){eq(l.transactionHash,exp.hash,'Foreign log transaction');eq(l.blockHash,exp.blockHash,'Foreign log block');requireTruth(quantity(l.blockNumber)===BigInt(exp.blockNumber)&&quantity(l.transactionIndex)===BigInt(index),'Foreign log coordinate');const logIndex=String(quantity(l.logIndex));requireTruth(l.removed!==true&&!seen.has(logIndex),'Removed or duplicate log');seen.add(logIndex);requireTruth(hex(l.data)&&Array.isArray(l.topics)&&l.topics.every(hash),'Invalid log encoding')}
  return formatTransactionReceipt(r);
 }
 const coord=(r:TransactionReceipt)=>({transaction:r.transactionHash,block:String(r.blockNumber),blockHash:r.blockHash});
 const str=(v:unknown)=>String(v);
 function event(r:TransactionReceipt,emitter:string,abi:Parameters<typeof decodeEventLog>[0]['abi'],name:string){
   const events=[];
   for(const l of r.logs.filter(l=>same(l.address,emitter))){
    try{const e=decodeEventLog({abi,topics:l.topics,data:l.data,strict:true});if(e.eventName===name)events.push(e)}catch{}
   }
   if(events.length!==1)throw Error('Expected exactly one '+name+' from pinned emitter');
   return events[0].args as unknown as Record<string,unknown>;
 }
 const data=(id:string)=>{const v=get(id);if(!hex(v)||v.length!==66)throw Error('Invalid fixed-size state response '+id);return v};
 const status=(id:string)=>decodeFunctionResult({abi:ammoraLaunchPoolV4Abi,functionName:'status',data:data(id+'.status')});
 const pool=(id:string)=>decodeFunctionResult({abi:ammoraLaunchPoolV4Abi,functionName:'canonicalPool',data:data(id+'.pool')});
 const stateHeaders=(id:string)=>{
  const e=ref.rows.find(r=>r.id===id)!;const h=get(id+'.header') as Record<string,unknown>;eq(h.hash,e.blockHash,'Read block mismatch');requireTruth(quantity(h.number)===BigInt(e.blockNumber),'Read block number mismatch');
 };
 stage('config',()=>{const r=receipt('config'),p=parseAmmoraV4ConfigCreatedReceipt(r,launch.configRegistry);requireTruth(p.configId===25n,'Wrong Config ID');eq(p.configHash,ref.contracts.config.hash,'Config hash differs');eq(p.quoteToken,ref.quoteToken,'Config quote token mismatch');return {...coord(r),configId:str(p.configId),configHash:p.configHash,feePolicyVersion:p.feePolicyVersion}});
 stage('launch',()=>{requireTruth(stages[0]?.status==='MATCHED','Config prerequisite not matched');const r=receipt('launch'),p=parseAmmoraV4LaunchCreatedReceipt(r,launch.factory);eq(p.token,ref.contracts.token,'Launch token mismatch');eq(p.curve,ref.contracts.curve,'Launch curve mismatch');eq(p.configHash,ref.contracts.config.hash,'Launch Config hash mismatch');requireTruth(p.configId===25n,'Launch Config ID mismatch');return {...coord(r),token:p.token,curve:p.curve,configId:str(p.configId)}});
 for(const id of ['buy','sell','terminal'])stage(id,()=>{requireTruth(stages.find(s=>s.id==='launch')?.status==='MATCHED','Launch prerequisite not matched');const r=receipt(id),p=parseAmmoraV4SwapReceipt(r,addr(ref.contracts.curve));requireTruth(p.baseForQuote===(id==='sell'),'Swap direction mismatch');requireTruth(p.requestedAmountIn===p.consumedAmountIn+p.amountLeft&&p.consumedAmountIn>0n&&p.amountOut>0n,'Swap amount reconciliation failed');if(id==='terminal')requireTruth(p.amountLeft>0n,'Expected terminal partial fill');return {...coord(r),side:p.baseForQuote?'BASE_TO_QUOTE':'QUOTE_TO_BASE',requestedRaw:str(p.requestedAmountIn),consumedRaw:str(p.consumedAmountIn),unusedInputRaw:str(p.amountLeft),outputRaw:str(p.amountOut),feeRaw:str(p.fee)}});
 stage('readiness',()=>{requireTruth(stages.find(s=>s.id==='terminal')?.status==='MATCHED','Terminal swap not matched');stateHeaders('terminal');const n=status('terminal'),p=pool('terminal');requireTruth(n===2,'Terminal status is not ReadyToMigrate (2)');eq(p,zeroAddress,'Unexpected pool before migration');return {status:'2 / ReadyToMigrate',block:ref.rows.find(r=>r.id==='terminal')!.blockNumber,canonicalPool:p,conclusion:'READY ONLY; no migration proven by this state'}});
 stage('migration',()=>{requireTruth(stages.find(s=>s.id==='launch')?.status==='MATCHED','Launch prerequisite not matched');const r=receipt('migrate'),p=parseAmmoraV4MigratedReceipt(r,addr(ref.contracts.curve));eq(p.canonicalPool,ref.contracts.pool,'Migration pool mismatch');eq(p.feePolicyVersion,stages.find(s=>s.id==='config')?.details.feePolicyVersion,'Migration fee policy version mismatch');requireTruth(p.configId===25n&&p.baseAmount>0n&&p.quoteAmount>0n&&p.liquidity>0n,'Migration config or liquidity mismatch');return {...coord(r),canonicalPool:p.canonicalPool,baseRaw:str(p.baseAmount),quoteRaw:str(p.quoteAmount),liquidityRaw:str(p.liquidity)}});
 stage('poolRegistration',()=>{requireTruth(stages.find(s=>s.id==='migration')?.status==='MATCHED','Migration receipt prerequisite not matched');stateHeaders('migrate');requireTruth(status('migrate')===3,'Migration status not Migrated (3)');eq(pool('migrate'),ref.contracts.pool,'Curve pool differs');const registered=decodeFunctionResult({abi:ammoraGraduationAdapterV4Abi,functionName:'isGraduatedPool',data:data('migrate.registered')});const binding=decodeFunctionResult({abi:ammoraGraduationAdapterV4Abi,functionName:'graduatedPool',data:data('migrate.binding')});requireTruth(registered===true,'Adapter does not recognize pool');eq(binding,ref.contracts.pool,'Adapter curve binding differs');return {status:'3 / Migrated',pool:binding,registered:'true',block:ref.rows.find(r=>r.id==='migrate')!.blockNumber}});
 for(const id of ['poolBuy','poolSell'])stage(id,()=>{requireTruth(stages.find(s=>s.id==='migration')?.status==='MATCHED','Migration receipt prerequisite not matched');const r=receipt(id),a=event(r,ref.contracts.pool,ammConcentratedPoolV3Abi,'Swap');eq(a.tokenIn,id==='poolBuy'?ref.quoteToken:ref.contracts.token,'Pool swap input token mismatch');requireTruth(typeof a.amountIn==='bigint'&&a.amountIn>0n&&typeof a.amountOut==='bigint'&&a.amountOut>0n,'Zero or invalid pool swap');return {...coord(r),tokenIn:str(a.tokenIn),amountInRaw:str(a.amountIn),amountOutRaw:str(a.amountOut)}});
 for(const [i,id] of ['quoteClaim','baseClaim'].entries()){
  const c=ref.claims[i];
  stage(id+'Receipt',()=>{const r=receipt(id),a=event(r,launch.feeVault,feeVaultAbi,'Claimed');eq(a.token,c.token,'Claim asset mismatch');eq(a.recipient,c.payout,'Claim recipient mismatch');requireTruth(typeof a.amount==='bigint'&&a.amount===BigInt(c.grossAmountRaw)&&a.amount>0n,'Claim amount mismatch or zero');let transfer=0n;for(const l of r.logs.filter(l=>same(l.address,c.token))){try{const e=decodeEventLog({abi:erc20Abi,topics:l.topics,data:l.data,strict:true});if(e.eventName==='Transfer'&&same(e.args.from,launch.feeVault)&&same(e.args.to,c.payout))transfer+=e.args.value}catch{}}requireTruth(transfer===BigInt(c.netAmountRaw)&&transfer>0n,'Claim transfer mismatch');return {...coord(r),token:c.token,payout:c.payout,grossRaw:str(a.amount),transferRaw:str(transfer),attribution:'Aggregate beneficiary/token FeeVault payout, not per-launch income'}});
  stage(id+'Balance',()=>{requireTruth(stages.find(s=>s.id===id+'Receipt')?.status==='MATCHED','Claim receipt prerequisite not matched');const r=receipt(id);const h=get(id+'.beforeHeader') as Record<string,unknown>;requireTruth(quantity(h.number)===r.blockNumber-1n&&hash(h.hash),'Missing previous block header');const claimBlock=get(id+'.header') as Record<string,unknown>;eq(claimBlock.parentHash,h.hash,'Prior block hash mismatch');
   const claimable=(key:string)=>decodeFunctionResult({abi:feeVaultAbi,functionName:'claimable',data:data(id+'.'+key)});
   const balance=(key:string)=>decodeFunctionResult({abi:erc20Abi,functionName:'balanceOf',data:data(id+'.'+key)});
   const before=claimable('entitlementBefore'),after=claimable('entitlementAfter'),balanceBefore=balance('balanceBefore'),balanceAfter=balance('balanceAfter');
   requireTruth(before-after===BigInt(c.grossAmountRaw),'Entitlement decrease differs from claim');requireTruth(balanceAfter-balanceBefore===BigInt(c.netAmountRaw),'Recipient exact block delta differs from transfer');return {entitlementBeforeRaw:str(before),entitlementAfterRaw:str(after),balanceBeforeRaw:str(balanceBefore),balanceAfterRaw:str(balanceAfter),receivedRaw:str(balanceAfter-balanceBefore),block:str(r.blockNumber),attribution:'Block-balance corroboration, not individual transaction state proof'};
  });
 }
 let finalRecheck=false;try{const h=get('highest.recheck') as Record<string,unknown>,e=ref.rows.at(-1)!;finalRecheck=same(h.hash,e.blockHash)&&quantity(h.number)===BigInt(e.blockNumber)}catch{}
 const matched=stages.filter(s=>s.status==='MATCHED').length;
 return {schemaVersion:1,captureSHA256:env.sha256,chainId:91342,source:b.endpoint,observedAt:b.observedAt,sourceReference:ref.source,finalizedHeadReported:global.number===null?null:String(global.number),finalRecheck,coverage:{requests:b.records.length,expected:lifecycleQueries.length,matchedStages:matched,expectedStages:stages.length},classification:matched===stages.length&&finalRecheck?'MATCHED_CAPTURE':'INCOMPLETE_OR_REFUSED',scope:'Historical single-operator RPC observations and offline SDK decoding; no receipt-trie, consensus or archive state proof; checksum is integrity only. No transactions or signing. No reward or Mainnet qualification.',stages};
}
class Unobserved extends Error{constructor(id:string){super('Missing read '+id)}}
export type LifecycleReport=ReturnType<typeof inspectLifecycle>;
const stableJSON=(value:unknown):string=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export function verifyLifecycleReport(text:string,env:LifecycleEnvelope){
 if(text.length>500_000)throw Error('Lifecycle report too large');
 const expected=inspectLifecycle(env),actual=JSON.parse(text);
 if(stableJSON(actual)!==stableJSON(expected))throw Error('Saved lifecycle report differs from local recomputation');
 return expected;
}
