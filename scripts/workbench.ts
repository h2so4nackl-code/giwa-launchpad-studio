import {readFileSync,writeFileSync} from 'node:fs';
import {assert,type Envelope} from '../src/receipt-core.js';
import {bundleSlots,createCase,inspectCase,compareCases,verifyCaseReport,kinds,type Slots,type Kind} from '../src/workbench.js';
const read=(path:string)=>{const b=readFileSync(path);assert(b.byteLength<=2_500_000,'File too large');return b.toString('utf8')};
const capture=(path:string)=>JSON.parse(read(path)) as Envelope;
try{
 const [mode,...args]=process.argv.slice(2);let dest:string,result:unknown;
 if(mode==='bundle'){assert(args.length===1,'bundle NEW_CASE.json');dest=args[0];result=createCase(bundleSlots)}
 else if(mode==='create'){
  assert(args.length>=2&&args.length<=5,'create NEW_CASE.json KIND=CAPTURE.json [...]');dest=args[0];const slots:Slots={};
  for(const entry of args.slice(1)){const i=entry.indexOf('=');assert(i>0,'Expected KIND=FILE');const k=entry.slice(0,i) as Kind;assert(kinds.includes(k)&&!slots[k],'Unknown or duplicate case kind');slots[k]=capture(entry.slice(i+1))}
  result=createCase(slots)
 }else if(mode==='report'){assert(args.length===2,'report CASE.json NEW_REPORT.json');dest=args[1];const r=inspectCase(capture(args[0]));result=r;if(r.classification!=='OBSERVED_SCOPE_MATCHED')process.exitCode=2}
 else if(mode==='compare'){assert(args.length===3,'compare BASE.json CANDIDATE.json NEW_DIFF.json');dest=args[2];result=compareCases(capture(args[0]),capture(args[1]))}
 else if(mode==='verify'){assert(args.length===2,'verify CASE.json REPORT.json');verifyCaseReport(capture(args[0]),read(args[1]));console.log('MATCHES local recomputation');process.exit(0)}
 else throw Error('Usage: npm run workbench -- bundle|create|report|compare|verify ...');
 writeFileSync(dest,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log('WROTE',dest)
}catch(e){console.error(String(e).slice(0,300));process.exitCode=2}
