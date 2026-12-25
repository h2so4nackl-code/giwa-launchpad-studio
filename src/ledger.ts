import {inspectLifecycle} from './lifecycle.js';
import {inspectLP,type VerifiedPayment} from './lp.js';
import {assert,isHash,isAddress,type Envelope} from './receipt-core.js';
export type PaymentInput={kind:'lifecycle'|'lp-claims';capture:Envelope};
const stable=(v:unknown)=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
export function deduplicatePayments(payments:VerifiedPayment[]){
 const map=new Map<string,VerifiedPayment>(),conflicts=new Set<string>();let duplicates=0;
 for(const p of payments){
  assert(isHash(p.hash)&&isAddress(p.recipient)&&isAddress(p.asset)&&typeof p.raw==='string'&&/^[1-9]\d{0,77}$/.test(p.raw)&&/^[1-9]\d{0,23}$/.test(p.block),'Invalid payment identity or amount');
  const key=[p.hash,p.asset,p.recipient].map(x=>x.toLowerCase()).join(':');const canon={...p,hash:p.hash.toLowerCase(),asset:p.asset.toLowerCase(),recipient:p.recipient.toLowerCase()};
  const old=map.get(key);if(!old){map.set(key,canon);continue}
  if(stable(old)===stable(canon))duplicates++;else conflicts.add(key);
 }
 const rows=[...map.entries()].filter(([k])=>!conflicts.has(k)).map(([,v])=>v).sort((a,b)=>a.hash.localeCompare(b.hash)||a.asset.localeCompare(b.asset)||a.recipient.localeCompare(b.recipient));
 const groups=new Map<string,{asset:string;recipient:string;source:VerifiedPayment['source'];raw:bigint;count:number}>();
 for(const p of rows){const key=[p.asset,p.recipient,p.source].join(':');let group=groups.get(key);if(!group){group={asset:p.asset,recipient:p.recipient,source:p.source,raw:0n,count:0};groups.set(key,group)}group.raw+=BigInt(p.raw);group.count++}
 return {rows,duplicates,conflicts:[...conflicts].sort(),observedSubtotals:[...groups.values()].map(g=>({...g,raw:String(g.raw)})).sort((a,b)=>a.asset.localeCompare(b.asset)||a.source.localeCompare(b.source)||a.recipient.localeCompare(b.recipient))}
}
export function feeLedger(inputs:PaymentInput[]){
 assert(Array.isArray(inputs)&&inputs.length>=1&&inputs.length<=8,'Provide 1–8 verified-scope captures');
 const payments:VerifiedPayment[]=[],sources=[] as {kind:PaymentInput['kind'];digest:string;status:string;payments:number;reason?:string}[];
 for(const {kind,capture} of inputs){
  try{
   assert(kind==='lifecycle'||kind==='lp-claims','Generic receipt screen is not payout evidence');
   if(kind==='lifecycle'){
    const r=inspectLifecycle(capture),rows:VerifiedPayment[]=[];
    if(r.classification==='MATCHED_CAPTURE'){
     for(const id of ['quoteClaim','baseClaim']){
      const event=r.stages.find(s=>s.id===id+'Receipt')!,balance=r.stages.find(s=>s.id===id+'Balance')!;
      assert(event.status==='MATCHED'&&balance.status==='MATCHED'&&event.details.transferRaw===balance.details.receivedRaw,'FeeVault proof mismatch');
      rows.push({hash:event.details.transaction,block:event.details.block,asset:event.details.token,recipient:event.details.payout,raw:event.details.transferRaw,source:'FEE_VAULT'});
     }
    }
    sources.push({kind,digest:capture.sha256,status:r.classification,payments:rows.length});payments.push(...rows)
   }else{
    const r=inspectLP(capture);const rows=r.classification==='MATCHED_CAPTURE'?r.verifiedPayments:[];sources.push({kind,digest:capture.sha256,status:r.classification,payments:rows.length});payments.push(...rows)
   }
  }catch(e){sources.push({kind,digest:capture?.sha256??'unavailable',status:'REFUSED',payments:0,reason:String(e).slice(0,200)})}
 }
 const totals=deduplicatePayments(payments);
 const complete=totals.conflicts.length===0&&sources.every(s=>s.status==='MATCHED_CAPTURE')&&sources.some(s=>s.kind==='lifecycle')&&sources.some(s=>s.kind==='lp-claims');
 return {schemaVersion:1,kind:'fee-ledger',classification:complete?'OBSERVED_SAMPLE_MATCHED':'INCOMPLETE_OR_CONFLICT',sources,...totals,scope:'Deduplicated observed testnet payments only, grouped by recipient, asset and source. No conversion or fiat value; WETH FeeVault aggregate is never per-launch revenue. No completeness claim for all trades/fees, no user income, no entitlement inference. Incomplete/conflicting sources excluded from subtotals.'}
}
