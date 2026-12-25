import {assert,open,seal,quantity,isHash,isAddress,isHex,same,CHAIN,ENDPOINT,blockHex,checkedHeader,verifyRecheck,type Envelope,type Query} from './receipt-core.js';
import {bundleDossier,inspectDossier} from './dossier.js';
import {reconcile} from './reconcile.js';
import {keccak256,type Hex} from 'viem';
type Dict=Record<string,any>;
const body=(e:Envelope)=>open(e) as Dict;
export function queryPlan(dossier:Envelope):Query[]{
 const b=body(dossier), r=reconcile(b.caseEnv,b.fresh);
 assert(r.classification==='OBSERVATIONS_MATCHED','Complete selected observations required');
 const p=r.agreed.slice(0,8), blocks=[...new Map(p.map(x=>[x.data.block,x])).values()].slice(0,3);
 const code=r.agreed.flatMap(x=>x.data.logs.filter((l:Dict)=>l.topics.length).map((l:Dict)=>({address:l.emitter,block:x.data.block})));
 const contracts=[...new Map(code.map(x=>[x.address,x])).values()].slice(0,4);
 return [{id:'chain',method:'eth_chainId',params:[]},...p.map(x=>({id:'tx:'+x.hash,method:'eth_getTransactionByHash',params:[x.hash]})),...blocks.map(x=>({id:'header:'+x.data.blockHash,method:'eth_getBlockByHash',params:[x.data.blockHash,false]})),...contracts.map(x=>({id:'code:'+x.address,method:'eth_getCode',params:[x.address,blockHex(BigInt(x.block))]}))];
}
export function txMatch(tx:Dict,p:Dict){
 assert(tx&&same(tx.hash,p.hash)&&same(tx.blockHash,p.blockHash)&&quantity(tx.blockNumber)===BigInt(p.block)&&quantity(tx.transactionIndex)===BigInt(p.index),'Transaction coordinates mismatch');
 assert(same(tx.from,p.from)&&(tx.to===null?p.to===null:same(tx.to,p.to)),'Transaction parties mismatch');
 assert(isHex(tx.input)&&isAddress(tx.from)&&(tx.to===null||isAddress(tx.to)),'Invalid input/parties');
 const gas=quantity(tx.gas), used=BigInt(p.gasUsed);assert(used<=gas,'Receipt gas exceeds transaction limit');
 const value=quantity(tx.value),nonce=quantity(tx.nonce);
 return {gasLimit:String(gas),gasUsed:String(used),executionFeeRaw: String(used*BigInt(p.effectiveGasPrice)),valueRaw:String(value),nonce:String(nonce),inputBytes:(tx.input.length-2)/2,selector:tx.input.length>=10?tx.input.slice(0,10):null,inputDigest:keccak256(tx.input as Hex)};
}
export function codeIdentity(code:unknown){assert(isHex(code)&&code.length<=1_000_002,'Malformed or oversized bytecode');return {byteLength:(code.length-2)/2,digest:keccak256(code),status:code==='0x'?'EMPTY_AT_OBSERVED_BLOCK':'NONEMPTY_AT_OBSERVED_BLOCK'}}
export function blockIdentity(h:unknown,p:Dict){const header=checkedHeader(h);assert(same(header.hash,p.blockHash)&&quantity(header.number)===BigInt(p.block)&&same(header.parentHash,p.headerParent)&&JSON.stringify(header.transactions.map(x=>x.toLowerCase()))===JSON.stringify(p.headerTransactions),'Block-by-hash discrepancy');return {block:p.block,hash:p.blockHash,transactionCount:header.transactions.length}}
export function timeline(r:ReturnType<typeof reconcile>){
 return r.agreed.map(x=>({hash:x.hash,block:x.data.block,index:x.data.index,status:x.data.status,logs:x.data.logs.length})).sort((a,b)=>BigInt(a.block)<BigInt(b.block)?-1:BigInt(a.block)>BigInt(b.block)?1:a.index-b.index)
}
export function logCoverage(d:ReturnType<typeof inspectDossier>){
 const rows=d.catalog?.rows??[];const m=new Map<string,{emitter:string;role:string;total:number;decoded:number}>();
 for(const x of rows){const a=m.get(x.emitter)??{emitter:x.emitter,role:x.role,total:0,decoded:0};a.total++;if(x.decoding)a.decoded++;m.set(x.emitter,a)}
 return [...m.values()].sort((a,b)=>a.emitter.localeCompare(b.emitter))
}
export function eventCoordinates(r:ReturnType<typeof reconcile>){
 const seen=new Set<string>();let count=0;
 for(const x of r.agreed)for(const l of x.data.logs){const k=x.data.blockHash+':'+l.index;assert(!seen.has(k),'Duplicate block-wide log coordinate');seen.add(k);count++}
 return count
}
export function paymentCrossReference(d:ReturnType<typeof inspectDossier>){
 if(!d.feeLedger||!d.catalog)return [];
 return d.feeLedger.rows.map(p=>{const hits=d.catalog!.rows.filter(l=>same(l.hash,p.hash)&&same(l.emitter,p.asset)&& (l.decoding as Dict|null)?.eventName==='Transfer').filter(l=>{const a=(l.decoding as Dict).args;return same(a.to,p.recipient)&&String(a.value)===p.raw});return {hash:p.hash,asset:p.asset,recipient:p.recipient,raw:p.raw,source:p.source,matchedTransferCount:hits.length,status:hits.length===1?'CORROBORATED':'UNCONFIRMED'}})
}
export function report(dossier:Envelope,capture:Envelope){
 const d=inspectDossier(dossier), b=body(dossier), r=reconcile(b.caseEnv,b.fresh),plan=queryPlan(dossier), c=body(capture);
 assert(c.kind==='giwa-qualification-reads'&&c.schemaVersion===1&&c.endpoint===ENDPOINT&&Number.isFinite(Date.parse(c.observedAt))&&c.dossierDigest===dossier.sha256&&Array.isArray(c.records)&&c.records.length<=plan.length,'Capture identity mismatch');
 let chainOkay=false;
 const rows=plan.map((q,i)=>{
 const rec=c.records[i];if(!rec)return {id:q.id,status:'UNOBSERVED'};
 try{assert(rec.id===q.id&&rec.method===q.method&&JSON.stringify(rec.params)===JSON.stringify(q.params),'Query mismatch');
 let detail:unknown;
 if(q.id==='chain'){assert(quantity(rec.result)===BigInt(CHAIN),'Wrong chain');chainOkay=true;detail={chain:CHAIN}}
 else {assert(chainOkay,'Chain unverified');
 if(q.id.startsWith('tx:'))detail=txMatch(rec.result,r.agreed.find(p=>p.hash===q.params[0])!.data);
 else if(q.id.startsWith('header:'))detail=blockIdentity(rec.result,r.agreed.find(p=>p.data.blockHash===q.params[0])!.data);
 else detail=codeIdentity(rec.result)}
 return {id:q.id,status:'MATCHED',detail};
 }catch(e){return {id:q.id,status:'REFUSED',reason:String(e).slice(0,200)}}
 });
 const payment=paymentCrossReference(d), logCount=eventCoordinates(r);
 const complete=d.classification==='OBSERVED_SAMPLE_MATCHED'&&rows.every(x=>x.status==='MATCHED');
 const out={studioVersion:'20.0.0',classification:complete?'BOUNDED_OBSERVATIONS_MATCHED':'INCOMPLETE_OR_REFUSED',scope:'Historical GIWA Sepolia selected observations, same RPC operator; no cryptographic inclusion, bytecode source authentication, fee completeness, current deployment readiness or transaction execution.',dossierDigest:dossier.sha256,captureDigest:capture.sha256,observedCount:c.records.length,expectedCount:plan.length,rows,timeline:timeline(r),logCount,coverage:logCoverage(d),payments:complete?payment:null};
 return {...out,reportDigest:seal(out).sha256}
}
export function reportCSV(r:ReturnType<typeof report>){return ['block,index,transaction,status,log_count',...r.timeline.map(x=>[x.block,x.index,x.hash,x.status,x.logs].join(','))].join('\n')+'\n'}
export function verifyQualification(d:Envelope,c:Envelope,saved:unknown){const result=report(d,c);assert(seal(saved).sha256===seal(result).sha256,'Qualification report mismatch');return result}
export function compareQualification(d:Envelope,reference:Envelope,candidate:Envelope){
 const a=report(d,reference),b=report(d,candidate);
 const rows=a.rows.map((x,i)=>({id:x.id,status:x.status!=='MATCHED'||b.rows[i].status!=='MATCHED'?'UNCOMPARABLE':seal(x.detail).sha256===seal(b.rows[i].detail).sha256?'UNCHANGED_OBSERVATION':'CHANGED_OBSERVATION'}));
 return {reference:a.captureDigest,candidate:b.captureDigest,classification:rows.every(x=>x.status==='UNCHANGED_OBSERVATION')?'UNCHANGED_SELECTED_OBSERVATIONS':rows.some(x=>x.status==='CHANGED_OBSERVATION')?'OBSERVATION_DRIFT':'INCOMPLETE',rows,scope:'Comparison at fixed historic coordinates only. Changed observation is not proof of actual upgrade or malicious activity.'}
}
