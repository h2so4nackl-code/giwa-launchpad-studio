import { sha256, toHex, formatUnits } from 'viem';
import { type AmmoraV4ConfigSnapshot } from '@ammora-protocol/sdk';
import { planTeamConfig as original } from './vendor/team/policy.baseline.js';
import { planTeamConfig as patched, parseTeamRecipientPolicy } from './vendor/team/policy.js';
import capture from '../evidence/capture.json';
import gate from '../evidence/sdk-gate.json';
import replay from '../evidence/replay.json';
import {parseCapture,compareCaptures,type Capture,type Envelope} from './live-core.js';
const CHAIN=91342;
const REGISTRY='0x6d043014972b87406C4757a5f2d655A24e0b0aF9' as const;
const PIN='91832cca13266709595e9628a1fd89205f98f341bb62d0a0cf966e7ac151359c';
export const SDK='0.4.3';
export const demoRoles={configOwner:'0x'+'3'.repeat(40),partnerRecipient:'0x'+'4'.repeat(40),liquidityPartner:'0x'+'5'.repeat(40),leftoverReceiver:'0x'+'6'.repeat(40)};
export type Inputs={id:string,saleRaw:string,thresholdRaw:string}&typeof demoRoles;
export function stable(value:unknown):string{
 return JSON.stringify(value,(_,v)=>typeof v==='bigint'?v.toString():v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
}
export const hash=(v:unknown)=>sha256(toHex(stable(v)));
export function loadCapture(env:typeof capture){return parseCapture(env,PIN)}
export const snapshot=loadCapture(capture);
export const historical={capture:snapshot,digest:PIN,scope:'Historical public RPC capture; one source, 12-confirmation policy, no independent current state or finality verification.'};
export type Dataset=typeof historical;
export function liveDataset(env:Envelope):Dataset{
 const c=parseCapture(env);
 const rows=compareCaptures(snapshot,c);
 if(rows.some(r=>r.status==='IMMUTABLE_DRIFT'))throw Error('Immutable Config drift; planning blocked');
 return {capture:c,digest:env.sha256,scope:c.witness?'Imported two-endpoint RPC-reported-finalized capture (same operator); checksum is not authentication; no current live verification in browser.':'Imported capture; finality and provenance not independently verified.'};
}
export function evidenceFor(d:Dataset){return {chainId:CHAIN,registry:REGISTRY,block:String(d.capture.blockNumber),blockHash:d.capture.blockHash,capturedAt:d.capture.observedAt,sha256:d.digest,scope:d.scope}}
export const sdkGate={baseline:gate.baseline.sdkVersion,candidate:gate.candidate.sdkVersion,decision:gate.decision.status,diagnostics:gate.candidateCompile.diagnostics,sourceDigest:gate.baseline.source.sha256};
export const evidence=evidenceFor(historical);
const raw=(s:string)=>{if(!/^[1-9]\d{0,77}$/.test(s)||BigInt(s)>=(1n<<256n))throw Error('Use a positive raw integer ≤ uint256; no decimal or exponent.');return BigInt(s)};
export function template(id:string,dataset:Dataset=historical){const r=dataset.capture.records.find(r=>String(r.id)===id);if(!r)throw Error('Unknown captured Config ID');return r.snapshot;}
export function defaults(id:string,dataset:Dataset=historical):Inputs{
 const s=template(id,dataset);const c=s.config;
 const locked=c.lockedBaseVesting.cliffUnlockAmount+c.lockedBaseVesting.amountPerPeriod*BigInt(c.lockedBaseVesting.numberOfPeriods);
 return {id,saleRaw:String(c.totalSupply-c.migrationBaseThreshold-locked),thresholdRaw:String(c.migrationQuoteThreshold),...demoRoles};
}
function run(fn:typeof patched,s:AmmoraV4ConfigSnapshot,policy:ReturnType<typeof parseTeamRecipientPolicy>,sale:bigint,threshold:bigint){
 try{
  const p=fn(s,policy,{chainId:CHAIN,registry:REGISTRY},sale,threshold);
  // No executable call data is exported. Bind it through reviewHash and a separate digest.
  const {transaction,...review}=p;
  return {status:'pass' as const,review:JSON.parse(stable(review)),transactionDigest:hash(transaction)};
 }catch(e){return {status:'reject' as const,reason:(e instanceof Error?e.message:'Unknown failure').slice(0,600)}}
}
export function check(input:Inputs,dataset:Dataset=historical){
 const s=template(input.id,dataset),before=stable(s);
 const sale=raw(input.saleRaw),threshold=raw(input.thresholdRaw);
 const policy=parseTeamRecipientPolicy({schemaVersion:1,chainId:CHAIN,registry:REGISTRY,templateId:input.id,templateHash:s.configHash,configOwner:input.configOwner,partnerRecipient:input.partnerRecipient,liquidityPartner:input.liquidityPartner,leftoverReceiver:input.leftoverReceiver});
 const a=run(original,s,policy,sale,threshold),b=run(patched,s,policy,sale,threshold);
 if(before!==stable(s))throw Error('Template mutated');
 const comparison=a.status==='pass'&&b.status==='pass'?(stable(a)===stable(b)?'MATCH':'PLAN_DRIFT'):a.status==='reject'&&b.status==='pass'?'PATCH_ONLY_PASS':a.status==='pass'?'REGRESSION':'BOTH_REJECT';
 const body={schemaVersion:1,studio:'5.0.0',sdk:SDK,evidence:evidenceFor(dataset),template:{id:input.id,configHash:s.configHash,enabled:s.enabled,mode:s.config.migrationMode,quoteToken:s.config.quoteToken,tokenDecimals:s.config.tokenDecimals},input:{id:input.id,saleRaw:input.saleRaw,thresholdRaw:input.thresholdRaw,configOwner:policy.configOwner,partnerRecipient:policy.partnerRecipient,liquidityPartner:policy.liquidityPartner,leftoverReceiver:policy.leftoverReceiver},comparison,original:a,candidate:b,upgrade:sdkGate.decision,execution:'NOT_AUTHORIZED_OR_TESTED',scope:'Offline planning only. Patch not merged upstream. No claim of live acceptance, fee receipt, launch, or reward eligibility.'};
 return {...body,reviewDigest:hash(body)};
}
export type Review=ReturnType<typeof check>;
export function verifyReview(text:string,dataset:Dataset=historical):Review{
 if(text.length>1_000_000)throw Error('Review too large');
 const r=JSON.parse(text);
 if(!r||!r.input||typeof r.reviewDigest!=='string')throw Error('Invalid review');
 const recomputed=check(r.input,dataset);
 if(stable(r)!==stable(recomputed))throw Error('Report does not match exact local recomputation');
 return recomputed;
}
export function formatRaw(value:string,decimals:number){return formatUnits(BigInt(value),decimals)}
export const recordedCounts=Object.fromEntries([...new Set(replay.rows.map(r=>r.classification))].map(k=>[k,replay.rows.filter(r=>r.classification===k).length]));
