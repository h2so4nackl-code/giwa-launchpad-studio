import {readFileSync,writeFileSync} from 'node:fs';
import {inspectLifecycle} from '../src/lifecycle.js';
try{
 const input=process.argv[2],output=process.argv[3];
 if(!input||!output||process.argv.length!==4)throw Error('Usage: npm run lifecycle:replay -- CAPTURE.json NEW_REPORT.json');
 const bytes=readFileSync(input);if(bytes.byteLength>2_200_000)throw Error('Capture too large');
 const r=inspectLifecycle(JSON.parse(bytes.toString('utf8')));
 writeFileSync(output,JSON.stringify(r,null,2)+'\n',{flag:'wx'});
 console.log(r.classification,r.coverage);
 if(r.classification!=='MATCHED_CAPTURE')process.exitCode=2;
}catch(e){console.error(String(e).slice(0,300));process.exitCode=2}
