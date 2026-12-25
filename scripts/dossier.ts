import {readFileSync,writeFileSync} from 'node:fs';
import {assert,type Envelope} from '../src/receipt-core.js';
import {bundleDossier,inspectDossier,verifyDossier,createDossier} from '../src/dossier.js';
const read=(path:string)=>{const b=readFileSync(path);assert(b.length<=2_500_000,'File too large');return b.toString('utf8')};
const capture=(path:string)=>JSON.parse(read(path)) as Envelope;
try{
 const [mode,...args]=process.argv.slice(2);let dest:string,result:unknown;
 if(mode==='bundle'){assert(args.length===1,'bundle NEW_DOSSIER.json');dest=args[0];result=bundleDossier()}
 else if(mode==='create'){assert(args.length===4,'create CASE.json FRESH.json PROBES.json NEW_DOSSIER.json');dest=args[3];result=createDossier({caseEnv:capture(args[0]),fresh:capture(args[1]),probes:capture(args[2])})}
 else if(mode==='report'){assert(args.length===2,'report DOSSIER.json NEW_REPORT.json');dest=args[1];const r=inspectDossier(capture(args[0]));result=r;if(r.classification!=='OBSERVED_SAMPLE_MATCHED')process.exitCode=2}
 else if(mode==='verify'){assert(args.length===2,'verify DOSSIER.json REPORT.json');verifyDossier(capture(args[0]),read(args[1]));console.log('MATCHES local dossier recomputation');process.exit(0)}
 else throw Error('Usage: dossier -- bundle|create|report|verify');
 writeFileSync(dest,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log('WROTE',dest)
}catch(e){console.error(String(e).slice(0,300));process.exitCode=2}
