import {assert,open,seal,quantity,isHash,same,type Envelope} from './receipt-core.js';
import {inspectLifecycle,openLifecycle} from './lifecycle.js';
import {inspectCompounding,compoundingQueries} from './compounding.js';
import {inspectLP,lpQueries} from './lp.js';
import {inspectScreen,openScreen} from './screen.js';
import {feeLedger} from './ledger.js';
import {openFixed} from './receipt-core.js';
import lifecycle from '../evidence/lifecycle-capture.json';import compounding from '../evidence/compounding-capture.json';import lp from '../evidence/lp-capture.json';import screen from '../evidence/receipt-screen-capture.json';
export const kinds=['lifecycle','compounding','lp-claims','receipt-screen'] as const;
export type Kind=typeof kinds[number];
export type Slots=Partial<Record<Kind,Envelope>>;
const stable=(v:unknown)=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
export const bundleSlots:Slots={lifecycle,compounding,'lp-claims':lp,'receipt-screen':screen};
const inspectByKind=(kind:Kind,env:Envelope)=>kind==='lifecycle'?inspectLifecycle(env):kind==='compounding'?inspectCompounding(env):kind==='lp-claims'?inspectLP(env):inspectScreen(env);
export function createCase(slots:Slots){
 assert(slots&&typeof slots==='object'&&!Array.isArray(slots)&&Object.keys(slots).length>=1&&Object.keys(slots).every(k=>kinds.includes(k as Kind)),'Invalid evidence case slots');
 const ordered:Slots={};for(const k of kinds){const e=slots[k];if(e){inspectByKind(k,e);ordered[k]=e}}
 const result=seal({schemaVersion:1,kind:'studio-case',slots:ordered});assert(result.payload.length<=2_000_000,'Case size bound exceeded');return result
}
export function openCase(env:Envelope):Slots{
 const b=open(env) as {schemaVersion:number;kind:string;slots:Slots};assert(b&&b.schemaVersion===1&&b.kind==='studio-case'&&Object.keys(b).sort().join(',')==='kind,schemaVersion,slots','Invalid case envelope');
 assert(stable(createCase(b.slots))===stable(env),'Case is not in canonical slot order or contains unknown fields');return b.slots
}
type HeaderCoordinate={number:bigint;hash:string;source:Kind};
type TxCoordinate={hash:string;blockNumber:bigint;blockHash:string;source:Kind};
export function inspectCase(env:Envelope){
 const slots=openCase(env),headers:HeaderCoordinate[]=[],txs:TxCoordinate[]=[],reports:Record<string,unknown>={},coverage:Record<string,{status:string;digest?:string}>={};
 function collect(source:Kind,data:unknown){if(data&&typeof data==='object'){const d=data as Record<string,unknown>;try{if(isHash(d.hash)&&typeof d.number==='string')headers.push({number:quantity(d.number),hash:d.hash,source});if(isHash(d.transactionHash)&&isHash(d.blockHash)&&typeof d.blockNumber==='string')txs.push({hash:d.transactionHash,blockNumber:quantity(d.blockNumber),blockHash:d.blockHash,source})}catch{/* malformed data already refused by individual inspector */}}}
 for(const k of kinds){
  const cap=slots[k];if(!cap){coverage[k]={status:'MISSING'};continue}
  const r=inspectByKind(k,cap);reports[k]=r;coverage[k]={status:r.classification,digest:cap.sha256};
  if(k==='lifecycle')for(const q of openLifecycle(cap).records)collect(k,q.result);
  else if(k==='compounding'||k==='lp-claims')for(const q of openFixed(cap,k,k==='compounding'?compoundingQueries:lpQueries).records)collect(k,q.result);
  else{const b=openScreen(cap);collect(k,b.finalized);for(const l of b.rows){collect(k,l.receipt);collect(k,l.header);collect(k,l.recheck)}}
 }
 const conflicts:string[]=[];const hm=new Map<string,HeaderCoordinate>(),tm=new Map<string,TxCoordinate>();
 for(const h of headers){const key=String(h.number);const old=hm.get(key);if(old&&!same(old.hash,h.hash))conflicts.push('Block '+key+' differs across '+old.source+' / '+h.source);else hm.set(key,h)}
 for(const t of txs){const key=t.hash.toLowerCase(),old=tm.get(key);if(old&&(old.blockNumber!==t.blockNumber||!same(old.blockHash,t.blockHash)))conflicts.push('Transaction '+key+' differs across '+old.source+' / '+t.source);else tm.set(key,t);const h=hm.get(String(t.blockNumber));if(h&&!same(h.hash,t.blockHash))conflicts.push('Receipt/block mismatch '+key);}
 const conflictList=[...new Set(conflicts)].sort();
 const all=kinds.every(k=>['MATCHED_CAPTURE','ALL_RECEIPTS_MATCHED'].includes(coverage[k].status));
 const inputs=[] as Parameters<typeof feeLedger>[0];if(slots.lifecycle)inputs.push({kind:'lifecycle',capture:slots.lifecycle});if(slots['lp-claims'])inputs.push({kind:'lp-claims',capture:slots['lp-claims']});
 const ledger=conflictList.length||!inputs.length?null:feeLedger(inputs);
 const result={schemaVersion:1,kind:'studio-workbench-report',studioVersion:'5.0.0',caseSHA256:env.sha256,classification:conflictList.length?'CONFLICT_REFUSED':all&&ledger?.classification==='OBSERVED_SAMPLE_MATCHED'?'OBSERVED_SCOPE_MATCHED':'INCOMPLETE_OR_REFUSED',coverage,conflicts:conflictList,uniqueHeaderCount:hm.size,uniqueReceiptCount:tm.size,ledger,reports,scope:'Offline recomputation of selected captures, not a new network read, independent chain proof or production qualification. Different fixtures, actors, timestamps and assets remain distinct. Any cross-capture canonical coordinate conflict suppresses ledger totals. Missing observations never filled from bundled evidence.'};
 return {...result,reportDigest:seal(result).sha256}
}
export function verifyCaseReport(env:Envelope,text:string){assert(text.length<=2_000_000,'Report too large');const r=inspectCase(env);assert(stable(r)===stable(JSON.parse(text)),'Saved case report differs from local recomputation');return r}
export function compareCases(a:Envelope,b:Envelope){
 const x=inspectCase(a),y=inspectCase(b);return {schemaVersion:1,kind:'case-comparison',base:x.caseSHA256,candidate:y.caseSHA256,baseClassification:x.classification,candidateClassification:y.classification,changes:kinds.map(k=>({kind:k,base:x.coverage[k],candidate:y.coverage[k],status:x.coverage[k].digest===y.coverage[k].digest?'UNCHANGED_CAPTURE':'DIFFERENT_OR_MISSING_CAPTURE'})),scope:'Digest and classification comparison only; differing sample coverage is not a chain regression.'}
}
