import {readFileSync,writeFileSync} from 'node:fs';
import {bundleDossier} from '../src/dossier.js';
import {report,reportCSV,verifyQualification,compareQualification} from '../src/qualification.js';
import {assert} from '../src/receipt-core.js';
try{
 const [mode,input,output,comparison]=process.argv.slice(2);assert((mode==='compare'?process.argv.length===6:process.argv.length===5)&&input&&output,'Usage: qualification report|csv|verify CAPTURE.json OUTPUT_OR_REPORT.json or compare REF.json CANDIDATE.json OUTPUT.json');
 const read=(p:string)=>{const b=readFileSync(p);assert(b.length<=2_500_000,'File too large');return JSON.parse(b.toString('utf8'))};
 const cap=read(input),d=bundleDossier();
 if(mode==='compare'){const r=compareQualification(d,cap,read(output));writeFileSync(comparison,JSON.stringify(r,null,2)+'\n',{flag:'wx'});console.log(r.classification);if(r.classification!=='UNCHANGED_SELECTED_OBSERVATIONS')process.exitCode=2}
 else if(mode==='verify'){verifyQualification(d,cap,read(output));console.log('MATCHES local qualification recomputation')}
 else {assert(mode==='report'||mode==='csv','Unknown mode');const r=report(d,cap);writeFileSync(output,mode==='csv'?reportCSV(r):JSON.stringify(r,null,2)+'\n',{flag:'wx'});console.log(r.classification);if(r.classification!=='BOUNDED_OBSERVATIONS_MATCHED')process.exitCode=2}
}catch(e){console.error(String(e).slice(0,200));process.exitCode=2}
