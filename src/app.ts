import {snapshot,evidenceFor,historical,liveDataset,sdkGate,recordedCounts,template,defaults,check,verifyReview,formatRaw,type Inputs,type Review,type Dataset} from './core.js';
import {compareCaptures} from './live-core.js';
import bundledLive from '../evidence/live-initial.json';
import pilot from '../evidence/finalized-pilot.json';
import lifecycle from '../evidence/lifecycle-capture.json';
import {inspectLifecycle,verifyLifecycleReport,type LifecycleEnvelope,type LifecycleReport} from './lifecycle.js';
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const set=(id:string,v:string)=>{$(id).textContent=v};
const field=(id:string)=>$<HTMLInputElement>(id);
const ids=['id','saleRaw','thresholdRaw','configOwner','partnerRecipient','liquidityPartner','leftoverReceiver'] as const;
let current:Review|undefined;
let dataset:Dataset=historical;
const selector=$<HTMLSelectElement>('id');
function populate(){selector.replaceChildren();for(const row of dataset.capture.records){const o=document.createElement('option');o.value=String(row.id);o.textContent='Config #'+row.id+' · '+(row.snapshot.enabled?'enabled at capture':'disabled')+' · '+(row.snapshot.config.migrationMode===0?'concentrated':'other mode');selector.append(o)}selector.value=dataset.capture.ids.some(id=>id===12n)?'12':String(dataset.capture.ids[0]);}
function provenance(){const evidence=evidenceFor(dataset);set('provenance','GIWA Sepolia · chain '+evidence.chainId+' · block '+evidence.block+'\nCaptured '+evidence.capturedAt+'\nBlock hash '+evidence.blockHash+'\nSHA-256 '+evidence.sha256+'\n'+evidence.scope)}
function activate(next:Dataset){dataset=next;populate();reset();provenance()}
function showCompare(next:Dataset){const rows=compareCaptures(snapshot,next.capture);set('liveResult','Block '+next.capture.blockNumber+' · nextConfigId '+next.capture.nextConfigId+'\n'+rows.map(r=>'Config '+r.id+': '+r.status+(r.changed.length?' ('+r.changed.join(', ')+')':'')).join('\n'));activate(next)}
function invalidate(){current=undefined;field('download').disabled=true;set('status','INPUT CHANGED · preview again');$('status').className='pill warn';set('result','');set('economics','');set('roles','');set('digest','');}
function reset(){const d=defaults(selector.value,dataset);for(const id of ids)if(id!=='id')field(id).value=d[id];invalidate();const c=template(selector.value,dataset).config;set('templateInfo','Token decimals: '+c.tokenDecimals+' · Quote token: '+c.quoteToken+' · Initial cliff fee: '+c.cliffFeeBps+' bps');}
function values():Inputs{return Object.fromEntries(ids.map(k=>[k,field(k).value.trim()])) as Inputs}
function render(r:Review){
 current=r; const yes=r.comparison==='MATCH';$('status').className='pill '+(yes?'good':'warn');set('status',r.comparison.replaceAll('_',' ')+' · NO EXECUTION');
 const result=r.candidate.status==='pass'?'Proposed local patch accepted the unsigned plan.':'Proposed local patch refused: '+r.candidate.reason;
 set('result',(r.original.status==='pass'?'Published example accepted.':'Published example refused: '+r.original.reason)+'\n'+result);
 if(r.candidate.status==='pass'){
  const p=r.candidate.review;const e=p.economics;const dec=r.template.tokenDecimals;
  set('economics',[
   'Sale allocation: '+formatRaw(e.saleAllocationRaw,dec)+' token',
   'Migration base: '+formatRaw(e.grossMigrationBaseRaw,dec)+' token',
   'Locked base: '+formatRaw(e.lockedBaseRaw,dec)+' token',
   'Total supply: '+formatRaw(e.totalSupplyRaw,dec)+' token',
   'Migration gross quote: '+e.grossMigrationQuoteRaw+' raw quote units',
   'Migration quote fee: '+e.migrationQuoteFeeRaw+' raw quote units',
   'Quote surplus to protocol: '+e.quoteSurplusToProtocolRaw+' raw quote units',
   'Creator share of non-protocol pre-graduation fees: '+p.config.creatorShareOfNonProtocolBps+' bps',
   'Post-graduation fee: '+p.config.postMigrationFeeBps+' bps (policy, not received income)'
  ].join('\n'));
  set('roles',Object.entries(p.recipients).map(([k,v])=>k+': '+(typeof v==='string'?v:JSON.stringify(v))).join('\n'));
 } else {set('economics','No accepted candidate plan.');set('roles','Not evaluated: candidate refused.');}
 set('digest','Review digest: '+r.reviewDigest+'\n'+(r.candidate.status==='pass'?'SDK review hash: '+r.candidate.review.reviewHash:''));field('download').disabled=false;
}
populate();reset();provenance();
selector.addEventListener('change',reset);
for(const id of ids.filter(v=>v!=='id'))field(id).addEventListener('input',invalidate);
$('form').addEventListener('submit',e=>{e.preventDefault();invalidate();try{render(check(values(),dataset))}catch(err){set('status','INPUT REFUSED');set('result',String(err));}});
$('download').addEventListener('click',()=>{if(!current)return;const a=document.createElement('a');const url=URL.createObjectURL(new Blob([JSON.stringify(current,null,2)],{type:'application/json'}));a.href=url;a.download='giwa-review-config-'+current.input.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
field('reviewFile').addEventListener('change',async()=>{const f=field('reviewFile').files?.[0];if(!f)return;try{if(f.size>1_000_000)throw Error('Review too large');const r=verifyReview(await f.text(),dataset);set('verifyResult','MATCHES local recomputation. Not proof of on-chain acceptance. '+r.reviewDigest)}catch(e){set('verifyResult','REFUSED: '+String(e))}finally{field('reviewFile').value=''}});
$('useHistorical').addEventListener('click',()=>{activate(historical);set('liveResult','Historical capture selected.')});
$('useBundledLive').addEventListener('click',()=>{try{showCompare(liveDataset(bundledLive))}catch(e){set('liveResult','REFUSED: '+String(e));activate(historical)}});
$('usePilot').addEventListener('click',()=>{try{showCompare(liveDataset(pilot))}catch(e){set('liveResult','REFUSED: '+String(e));activate(historical)}});
field('liveFile').addEventListener('change',async()=>{const f=field('liveFile').files?.[0];if(!f)return;try{if(f.size>2_200_000)throw Error('Capture too large');showCompare(liveDataset(JSON.parse(await f.text())))}catch(e){set('liveResult','REFUSED: '+String(e));activate(historical)}finally{field('liveFile').value=''}});
set('gate','SDK '+sdkGate.baseline+' → '+sdkGate.candidate+': '+sdkGate.decision+' · '+sdkGate.diagnostics.length+' compiler errors');
set('gateDetails',sdkGate.diagnostics.map(d=>d.file+':'+d.line+' TS'+d.code+' '+d.message).join('\n'));
set('matrix',Object.entries(recordedCounts).map(([k,v])=>k.replaceAll('_',' ')+': '+v).join(' · '));

let lifecycleEnvelope:LifecycleEnvelope|undefined;
let lifecycleResult:LifecycleReport|undefined;
const stageLabels:Record<string,string>={config:'Config registered',launch:'Token and curve created',buy:'Curve buy',sell:'Curve sell',terminal:'Terminal partial fill',readiness:'Threshold-ready (not migrated)',migration:'Separate migration receipt',poolRegistration:'Graduated pool registration',poolBuy:'Graduated pool buy',poolSell:'Graduated pool sell',quoteClaimReceipt:'WETH FeeVault claim / transfer',quoteClaimBalance:'WETH entitlement and balance reconciliation',baseClaimReceipt:'KGPT FeeVault claim / transfer',baseClaimBalance:'KGPT entitlement and balance reconciliation'};
function resetLifecycle(){lifecycleEnvelope=undefined;lifecycleResult=undefined;field('downloadLifecycle').disabled=true;field('downloadLifecycleCapture').disabled=true;set('lifecycleSummary','');set('lifecycleDetails','');set('lifecycleVerify','')}
function loadLifecycle(env:LifecycleEnvelope){const r=inspectLifecycle(env);lifecycleEnvelope=env;lifecycleResult=r;
 field('downloadLifecycle').disabled=false;field('downloadLifecycleCapture').disabled=false;
 set('lifecycleSummary',r.classification+' · '+r.coverage.matchedStages+'/'+r.coverage.expectedStages+' stage checks · '+r.coverage.requests+'/'+r.coverage.expected+' RPC observations · final block recheck '+(r.finalRecheck?'matched':'not matched')+'\nObserved '+r.observedAt+' · '+r.source+'\nRPC-reported finalized head '+r.finalizedHeadReported+'\nCapture SHA-256 '+r.captureSHA256+'\n'+r.scope);
 set('lifecycleDetails',r.stages.map(s=>stageLabels[s.id]+' — '+s.status+'\n'+Object.entries(s.details).map(([k,v])=>k+': '+v).join('\n')+(s.reason?'\n'+s.reason:'')).join('\n\n'));
}
function saveLocal(name:string,data:unknown){const a=document.createElement('a');const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
$('useLifecycle').addEventListener('click',()=>{resetLifecycle();try{loadLifecycle(lifecycle)}catch(e){set('lifecycleSummary','REFUSED: '+String(e))}});
field('lifecycleFile').addEventListener('change',async()=>{const f=field('lifecycleFile').files?.[0];if(!f)return;resetLifecycle();try{if(f.size>2_200_000)throw Error('Capture too large');loadLifecycle(JSON.parse(await f.text()))}catch(e){set('lifecycleSummary','REFUSED: '+String(e))}finally{field('lifecycleFile').value=''}});
$('downloadLifecycle').addEventListener('click',()=>{if(lifecycleResult)saveLocal('giwa-lifecycle-report.json',lifecycleResult)});
$('downloadLifecycleCapture').addEventListener('click',()=>{if(lifecycleEnvelope)saveLocal('giwa-lifecycle-capture.json',lifecycleEnvelope)});
field('lifecycleReportFile').addEventListener('change',async()=>{const f=field('lifecycleReportFile').files?.[0];if(!f)return;try{if(!lifecycleEnvelope)throw Error('Select matching capture first');if(f.size>500_000)throw Error('Report too large');verifyLifecycleReport(await f.text(),lifecycleEnvelope);set('lifecycleVerify','MATCHES local recomputation; not a new network verification.')}catch(e){set('lifecycleVerify','REFUSED: '+String(e))}finally{field('lifecycleReportFile').value=''}});
resetLifecycle();loadLifecycle(lifecycle);

// v2: separate documented compounding fixture; never treated as a KGPT launch.
import compoundingCapture from '../evidence/compounding-capture.json';
import {inspectCompounding} from './compounding.js';
import type {Envelope} from './receipt-core.js';
function simpleInspection(prefix:string,initial:Envelope,inspect:(env:Envelope)=>{classification:string;scope:string;coverage:unknown;stages?:unknown},onReport?:(env:Envelope,result:unknown)=>void){
 let selected:Envelope|undefined,report:ReturnType<typeof inspect>|undefined;
 function clear(){selected=undefined;report=undefined;field(prefix+'Save').disabled=true;set(prefix+'Result','')}
 function load(e:Envelope){clear();const r=inspect(e);selected=e;report=r;field(prefix+'Save').disabled=false;set(prefix+'Result',r.classification+'\n'+r.scope+'\n'+JSON.stringify(r,null,2));onReport?.(e,r)}
 $(prefix+'Bundled').addEventListener('click',()=>{try{load(initial)}catch(e){set(prefix+'Result','REFUSED: '+String(e))}});
 field(prefix+'Input').addEventListener('change',async()=>{const f=field(prefix+'Input').files?.[0];if(!f)return;clear();try{if(f.size>2_200_000)throw Error('Capture too large');load(JSON.parse(await f.text()))}catch(e){set(prefix+'Result','REFUSED: '+String(e))}finally{field(prefix+'Input').value=''}});
 $(prefix+'Save').addEventListener('click',()=>{if(report&&selected)saveLocal('giwa-'+prefix+'-inspection.json',report)});
 clear();load(initial);
}
simpleInspection('compounding',compoundingCapture,inspectCompounding);
// v3: bounded receipt screen on user-supplied public transaction hashes.
import {bundledReceiptScreen,inspectScreen,validatedHashes} from './screen.js';
simpleInspection('screen',bundledReceiptScreen(),inspectScreen);
$('screenCommand').addEventListener('click',()=>{try{const raw=field('screenHashes').value.trim().split(/[\s,]+/),hashes=validatedHashes(raw);set('screenCommandResult','npm run receipt:screen -- capture my-receipts.json '+hashes.join(' ')+'\nRun in the project directory; then import the JSON above. The browser stays offline.')}catch(e){set('screenCommandResult','REFUSED: '+String(e))}});
// v4: LP claim proof and observed fee ledger.
import lpCapture from '../evidence/lp-capture.json';
import {inspectLP} from './lp.js';
import {feeLedger,type PaymentInput} from './ledger.js';
simpleInspection('lp',lpCapture,inspectLP);
let selectedLP:Envelope|undefined=lpCapture;
let currentLedger:ReturnType<typeof feeLedger>|undefined;
function ledgerRender(forceBundled=false){
 const inputs:PaymentInput[]=[];
 const life=forceBundled?lifecycle:lifecycleEnvelope;
 const lp=forceBundled?lpCapture:selectedLP;
 if(life)inputs.push({kind:'lifecycle',capture:life});if(lp)inputs.push({kind:'lp-claims',capture:lp});
 currentLedger=undefined;field('ledgerSave').disabled=true;
 if(!inputs.length){set('ledgerResult','No selected evidence. Explicitly load bundled evidence or import captures.');return}
 currentLedger=feeLedger(inputs);set('ledgerResult',currentLedger.classification+'\n'+currentLedger.scope+'\n'+JSON.stringify(currentLedger,null,2));field('ledgerSave').disabled=false;
}
$('ledgerBundled').addEventListener('click',()=>{selectedLP=lpCapture;ledgerRender(true)});
field('ledgerLPInput').addEventListener('change',async()=>{const f=field('ledgerLPInput').files?.[0];if(!f)return;selectedLP=undefined;currentLedger=undefined;field('ledgerSave').disabled=true;try{if(f.size>2_200_000)throw Error('Capture too large');const n=JSON.parse(await f.text());inspectLP(n);selectedLP=n;ledgerRender()}catch(e){set('ledgerResult','REFUSED: '+String(e))}finally{field('ledgerLPInput').value=''}});
$('ledgerSave').addEventListener('click',()=>{if(currentLedger)saveLocal('giwa-fee-ledger.json',currentLedger)});
ledgerRender(true);

// v5: explicit offline evidence case with re-computation and comparison.
import {bundleSlots,createCase,openCase,inspectCase,verifyCaseReport,compareCases,kinds,type Slots,type Kind} from './workbench.js';
let caseSelection:Slots={};let caseEnvelope:Envelope|undefined;let caseReport:ReturnType<typeof inspectCase>|undefined;
function clearCase(){caseSelection={};caseEnvelope=undefined;caseReport=undefined;for(const id of ['caseSave','caseReportSave','caseCompare'])field(id).disabled=true;set('caseResult','No active evidence case.');set('caseVerify','')}
function loadCase(slots:Slots){const next=createCase(slots),report=inspectCase(next);caseSelection=openCase(next);caseEnvelope=next;caseReport=report;for(const id of ['caseSave','caseReportSave','caseCompare'])field(id).disabled=false;set('caseResult',report.classification+' · '+report.uniqueReceiptCount+' unique observed receipt coordinates · '+report.uniqueHeaderCount+' observed block coordinates\n'+report.scope+'\n'+JSON.stringify({coverage:report.coverage,conflicts:report.conflicts,observedSubtotals:report.ledger?.observedSubtotals??null,reportDigest:report.reportDigest},null,2));set('caseVerify','')}
$('caseBundled').addEventListener('click',()=>{clearCase();loadCase(bundleSlots)});
$('caseClear').addEventListener('click',clearCase);
field('caseInput').addEventListener('change',async()=>{const f=field('caseInput').files?.[0];if(!f)return;clearCase();try{if(f.size>2_500_000)throw Error('Case too large');loadCase(openCase(JSON.parse(await f.text())))}catch(e){set('caseResult','REFUSED: '+String(e))}finally{field('caseInput').value=''}});
field('caseCapture').addEventListener('change',async()=>{const f=field('caseCapture').files?.[0];if(!f)return;const previous=caseSelection;clearCase();try{if(f.size>2_200_000)throw Error('Capture too large');const kind=field('caseKind').value as Kind;if(!kinds.includes(kind))throw Error('Unknown evidence kind');loadCase({...previous,[kind]:JSON.parse(await f.text())})}catch(e){set('caseResult','REFUSED: '+String(e)+'\nSelection cleared; reload explicitly.')}finally{field('caseCapture').value=''}});
$('caseSave').addEventListener('click',()=>{if(caseEnvelope)saveLocal('giwa-evidence-case.json',caseEnvelope)});
$('caseReportSave').addEventListener('click',()=>{if(caseReport)saveLocal('giwa-workbench-report.json',caseReport)});
$('caseCompare').addEventListener('click',()=>{if(caseEnvelope){const diff=compareCases(createCase(bundleSlots),caseEnvelope);set('caseVerify',JSON.stringify(diff,null,2))}});
field('caseReportInput').addEventListener('change',async()=>{const f=field('caseReportInput').files?.[0];if(!f)return;try{if(!caseEnvelope)throw Error('Load matching case first');if(f.size>2_000_000)throw Error('Report too large');verifyCaseReport(caseEnvelope,await f.text());set('caseVerify','MATCHES local case recomputation. Not a new chain check.')}catch(e){set('caseVerify','REFUSED: '+String(e))}finally{field('caseReportInput').value=''}});
clearCase();loadCase(bundleSlots);

// v10: explicit cross-capture review dossier, never a network or wallet operation.
import {bundleDossier,inspectDossier,verifyDossier} from './dossier.js';
let dossierEnv:Envelope|undefined,dossierResult:ReturnType<typeof inspectDossier>|undefined;
function filterDossier(){const q=field('dossierFilter').value.toLowerCase(),rows=dossierResult?.catalog?.rows??[];const m=rows.filter(x=>JSON.stringify(x).toLowerCase().includes(q));set('dossierEvents',m.length+' matching logs; displaying up to 25\n'+JSON.stringify(m.slice(0,25),null,2))}
function clearDossier(){dossierEnv=undefined;dossierResult=undefined;field('dossierSave').disabled=true;field('dossierReport').disabled=true;set('dossierResult','No active dossier');set('dossierVerify','');filterDossier()}
function loadDossier(e:Envelope){clearDossier();const r=inspectDossier(e);dossierEnv=e;dossierResult=r;field('dossierSave').disabled=false;field('dossierReport').disabled=false;set('dossierResult',r.classification+' · '+r.receipts.unique+' unique receipts · '+r.receipts.repeated.length+' repeated receipts · '+(r.catalog?.decoded??0)+' decoded logs · '+(r.index?.rows.filter(x=>x.status==='MATCHED').length??0)+' matched index probes\n'+r.scope+'\nReport digest '+r.reportDigest);filterDossier()}
$('dossierBundled').addEventListener('click',()=>{try{loadDossier(bundleDossier())}catch(e){set('dossierResult','REFUSED: '+String(e))}});
$('dossierClear').addEventListener('click',clearDossier);
field('dossierFilter').addEventListener('input',filterDossier);
field('dossierInput').addEventListener('change',async()=>{const f=field('dossierInput').files?.[0];if(!f)return;clearDossier();try{if(f.size>2_500_000)throw Error('Dossier too large');loadDossier(JSON.parse(await f.text()))}catch(e){set('dossierResult','REFUSED: '+String(e))}finally{field('dossierInput').value=''}});
$('dossierSave').addEventListener('click',()=>{if(dossierEnv)saveLocal('giwa-dossier.json',dossierEnv)});
$('dossierReport').addEventListener('click',()=>{if(dossierResult)saveLocal('giwa-dossier-report.json',dossierResult)});
field('dossierVerifyFile').addEventListener('change',async()=>{const f=field('dossierVerifyFile').files?.[0];if(!f)return;try{if(!dossierEnv)throw Error('Load matching dossier');if(f.size>2_000_000)throw Error('Report too large');verifyDossier(dossierEnv,await f.text());set('dossierVerify','MATCHES local dossier recomputation')}catch(e){set('dossierVerify','REFUSED: '+String(e))}finally{field('dossierVerifyFile').value=''}});
clearDossier();loadDossier(bundleDossier());

// v20: bounded transaction, header, bytecode and payment cross-check dashboard.
import qualificationCapture from '../evidence/v20-qualification-capture.json';
import {report as qualificationReport,reportCSV,verifyQualification} from './qualification.js';
let qualificationEnv:Envelope|undefined,qualificationResult:ReturnType<typeof qualificationReport>|undefined;
function loadQualification(e:Envelope){
 qualificationEnv=undefined;qualificationResult=undefined;field('qualificationSave').disabled=true;field('qualificationCSV').disabled=true;
 const r=qualificationReport(bundleDossier(),e);qualificationResult=r;qualificationEnv=e;
 set('qualificationResult',r.classification+' · '+r.rows.filter(x=>x.status==='MATCHED').length+'/'+r.expectedCount+' reads matched · '+r.logCount+' unique block log coordinates\n'+r.scope+'\n'+JSON.stringify(r,null,2));
 field('qualificationSave').disabled=false;field('qualificationCSV').disabled=false;
}
$('qualificationBundled').addEventListener('click',()=>{try{loadQualification(qualificationCapture)}catch(e){set('qualificationResult','REFUSED: '+String(e))}});
field('qualificationInput').addEventListener('change',async()=>{const f=field('qualificationInput').files?.[0];if(!f)return;qualificationEnv=undefined;qualificationResult=undefined;field('qualificationSave').disabled=true;field('qualificationCSV').disabled=true;try{if(f.size>2_500_000)throw Error('Capture too large');loadQualification(JSON.parse(await f.text()))}catch(e){set('qualificationResult','REFUSED: '+String(e))}finally{field('qualificationInput').value=''}});
$('qualificationSave').addEventListener('click',()=>{if(qualificationResult)saveLocal('giwa-qualification-report.json',qualificationResult)});
$('qualificationCSV').addEventListener('click',()=>{if(qualificationResult){const u=URL.createObjectURL(new Blob([reportCSV(qualificationResult)],{type:'text/csv'}));const a=document.createElement('a');a.href=u;a.download='giwa-timeline.csv';a.click();URL.revokeObjectURL(u)}});
field('qualificationVerifyFile').addEventListener('change',async()=>{const f=field('qualificationVerifyFile').files?.[0];if(!f)return;try{if(!qualificationEnv)throw Error('Load matching capture');if(f.size>2_500_000)throw Error('Report too large');verifyQualification(bundleDossier(),qualificationEnv,JSON.parse(await f.text()));set('qualificationVerify','MATCHES local qualification recomputation')}catch(e){set('qualificationVerify','REFUSED: '+String(e))}finally{field('qualificationVerifyFile').value=''}});
loadQualification(qualificationCapture);
