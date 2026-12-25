import {assert,open,seal,type Envelope} from './receipt-core.js';
import {bundleSlots,createCase,inspectCase} from './workbench.js';
import {reconcile,eventCatalog,inspectLogCapture} from './reconcile.js';
import fresh from '../evidence/v6-fresh-screen.json';
import probes from '../evidence/v9-log-probes.json';
type Inputs={caseEnv:Envelope;fresh:Envelope;probes:Envelope};
export const bundleDossier=()=>createDossier({caseEnv:createCase(bundleSlots),fresh,probes});
export function createDossier(inputs:Inputs){
 assert(inputs&&Object.keys(inputs).sort().join(',')==='caseEnv,fresh,probes','Invalid dossier inputs');
 const env=seal({kind:'giwa-review-dossier',schemaVersion:1,...inputs});
 assert(env.payload.length<=2_000_000,'Dossier size limit');return env
}
export function inspectDossier(env:Envelope){
 const b=open(env) as Inputs&{kind:string;schemaVersion:number};
 assert(b.kind==='giwa-review-dossier'&&b.schemaVersion===1&&Object.keys(b).sort().join(',')==='caseEnv,fresh,kind,probes,schemaVersion','Invalid dossier schema');
 const initial=inspectCase(b.caseEnv),r=reconcile(b.caseEnv,b.fresh);
 const complete=initial.classification==='OBSERVED_SCOPE_MATCHED'&&r.classification==='OBSERVATIONS_MATCHED';
 const catalog=complete?eventCatalog(r):null,index=complete?inspectLogCapture(r,b.probes):null;
 const result={schemaVersion:1,studioVersion:'10.0.0',dossierSHA256:env.sha256,classification:complete&&index?.classification==='INDEX_SAMPLE_MATCHED'?'OBSERVED_SAMPLE_MATCHED':'INCOMPLETE_OR_REFUSED',scope:'Selected historical GIWA Sepolia sample only. Same operator, no independent consensus/trie verification, no Mainnet or launch qualification. No new transactions.',priorCaseClassification:initial.classification,receipts:{classification:r.classification,unique:r.unique,repeated:r.repeated,conflicts:r.conflicts,observations:r.rows},catalog,index,feeLedger:complete&&index?.classification==='INDEX_SAMPLE_MATCHED'?initial.ledger:null};
 return {...result,reportDigest:seal(result).sha256}
}
export function verifyDossier(env:Envelope,saved:string){
 assert(saved.length<=2_000_000,'Dossier report too large');
 const r=inspectDossier(env);assert(seal(JSON.parse(saved)).sha256===seal(r).sha256,'Dossier report mismatch');return r
}
