const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('dist/GIWA-Launchpad-Studio.html','utf8');
test('offline distribution has restrictive CSP and no external script',()=>{
 assert.match(html,/connect-src 'none'/);assert.doesNotMatch(html,/<script[^>]+src=/);assert.doesNotMatch(html,/<form[^>]+action=/);
});
test('built bundle drives UI and roundtrips review in a simulated DOM (not browser)',async()=>{
 const nodes=new Map();
 class Elem{
  constructor(){this.value='';this.textContent='';this.options=[];this.handlers={};this.files=[];this.disabled=false}
  append(x){this.options.push(x)}
  replaceChildren(){this.options=[]}
  addEventListener(name,fn){this.handlers[name]=fn}
  click(){if(this.download)this.downloaded=true;else this.handlers.click?.({preventDefault(){}})}
  fire(name){return this.handlers[name]?.({preventDefault(){}})}
 }
 for(const m of html.matchAll(/\bid="([^"]+)"/g))nodes.set(m[1],new Elem());
 let saved,network=0;
 const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 class MockURL extends URL{static createObjectURL(blob){saved=blob;return 'blob:test'}static revokeObjectURL(){}}
 const env={document:{getElementById:id=>nodes.get(id),createElement:()=>new Elem()},TextEncoder,TextDecoder,URL:MockURL,Uint8Array,ArrayBuffer,DataView,Blob,setTimeout:()=>0,clearTimeout,console,structuredClone,fetch(){network++;throw Error('network denied')},crypto:globalThis.crypto};
 vm.runInNewContext(script,env,{timeout:10000});
 assert.equal(nodes.get('id').options.length,16);
 await nodes.get('form').fire('submit');
 assert.match(nodes.get('status').textContent,/MATCH · NO EXECUTION/);
 assert.match(nodes.get('economics').textContent,/Total supply/);
 nodes.get('download').fire('click');
 assert.ok(saved);const data=await saved.text();
 nodes.get('reviewFile').files=[{size:data.length,text:async()=>data}];await nodes.get('reviewFile').fire('change');
 assert.match(nodes.get('verifyResult').textContent,/MATCHES local recomputation/);
 const tampered=JSON.parse(data);tampered.execution='EXECUTED';nodes.get('reviewFile').files=[{size:data.length,text:async()=>JSON.stringify(tampered)}];await nodes.get('reviewFile').fire('change');
 assert.match(nodes.get('verifyResult').textContent,/REFUSED/);
 nodes.get('saleRaw').value='0';nodes.get('saleRaw').fire('input');assert.equal(nodes.get('download').disabled,true);await nodes.get('form').fire('submit');assert.equal(nodes.get('status').textContent,'INPUT REFUSED');
 nodes.get('useBundledLive').fire('click');
 assert.match(nodes.get('liveResult').textContent,/Config 12: UNCHANGED/);
 await nodes.get('form').fire('submit');
 assert.match(nodes.get('digest').textContent,/Review digest/);
 nodes.get('reviewFile').files=[{size:data.length,text:async()=>data}];await nodes.get('reviewFile').fire('change');
 assert.match(nodes.get('verifyResult').textContent,/REFUSED/);
 nodes.get('usePilot').fire('click');
 assert.match(nodes.get('liveResult').textContent,/Config 12: UNCHANGED/);
 assert.match(nodes.get('liveResult').textContent,/Config 1: NOT_RECHECKED/);
 assert.equal(nodes.get('id').options.length,4);
 nodes.get('useHistorical').fire('click');
 nodes.get('reviewFile').files=[{size:data.length,text:async()=>data}];await nodes.get('reviewFile').fire('change');
 assert.match(nodes.get('verifyResult').textContent,/MATCHES/);
 assert.match(nodes.get('lifecycleSummary').textContent,/MATCHED_CAPTURE · 14\/14/);
 assert.match(nodes.get('lifecycleDetails').textContent,/READY ONLY/);
 nodes.get('downloadLifecycle').fire('click');
 const lifeReport=await saved.text();
 nodes.get('lifecycleReportFile').files=[{size:lifeReport.length,text:async()=>lifeReport}];await nodes.get('lifecycleReportFile').fire('change');
 assert.match(nodes.get('lifecycleVerify').textContent,/MATCHES local recomputation/);
 nodes.get('lifecycleFile').files=[{size:2,text:async()=>'{}'}];await nodes.get('lifecycleFile').fire('change');
 assert.match(nodes.get('lifecycleSummary').textContent,/REFUSED/);assert.equal(nodes.get('downloadLifecycle').disabled,true);
 nodes.get('useLifecycle').fire('click');assert.match(nodes.get('lifecycleSummary').textContent,/MATCHED_CAPTURE/);
 assert.match(nodes.get('compoundingResult').textContent,/MATCHED_CAPTURE/);
 assert.match(nodes.get('screenResult').textContent,/ALL_RECEIPTS_MATCHED/);
 assert.match(nodes.get('lpResult').textContent,/MATCHED_CAPTURE/);
 assert.match(nodes.get('ledgerResult').textContent,/OBSERVED_SAMPLE_MATCHED/);
 assert.match(nodes.get('caseResult').textContent,/OBSERVED_SCOPE_MATCHED/);
 nodes.get('caseSave').fire('click');const caseFile=await saved.text();
 nodes.get('caseReportSave').fire('click');const caseReport=await saved.text();
 nodes.get('caseReportInput').files=[{size:caseReport.length,text:async()=>caseReport}];await nodes.get('caseReportInput').fire('change');assert.match(nodes.get('caseVerify').textContent,/MATCHES local case/);
 nodes.get('caseClear').fire('click');assert.equal(nodes.get('caseSave').disabled,true);
 nodes.get('caseReportInput').files=[{size:caseReport.length,text:async()=>caseReport}];await nodes.get('caseReportInput').fire('change');assert.match(nodes.get('caseVerify').textContent,/REFUSED/);
 nodes.get('caseInput').files=[{size:caseFile.length,text:async()=>caseFile}];await nodes.get('caseInput').fire('change');assert.match(nodes.get('caseResult').textContent,/OBSERVED_SCOPE_MATCHED/);
 nodes.get('caseCompare').fire('click');assert.match(nodes.get('caseVerify').textContent,/UNCHANGED_CAPTURE/);
 assert.match(nodes.get('dossierResult').textContent,/OBSERVED_SAMPLE_MATCHED · 13 unique receipts/);
 nodes.get('dossierFilter').value='missing-event-xyz';nodes.get('dossierFilter').fire('input');assert.match(nodes.get('dossierEvents').textContent,/^0 matching logs/);
 nodes.get('dossierSave').fire('click');const dossierFile=await saved.text();
 nodes.get('dossierReport').fire('click');const dossierReport=await saved.text();
 nodes.get('dossierVerifyFile').files=[{size:dossierReport.length,text:async()=>dossierReport}];await nodes.get('dossierVerifyFile').fire('change');assert.match(nodes.get('dossierVerify').textContent,/MATCHES/);
 nodes.get('dossierClear').fire('click');assert.equal(nodes.get('dossierSave').disabled,true);
 nodes.get('dossierInput').files=[{size:dossierFile.length,text:async()=>dossierFile}];await nodes.get('dossierInput').fire('change');assert.match(nodes.get('dossierResult').textContent,/OBSERVED_SAMPLE_MATCHED/);
 nodes.get('dossierVerifyFile').files=[{size:dossierReport.length,text:async()=>JSON.stringify({...JSON.parse(dossierReport),classification:'MAINNET_READY'})}];await nodes.get('dossierVerifyFile').fire('change');assert.match(nodes.get('dossierVerify').textContent,/REFUSED/);
 nodes.get('caseInput').files=[{size:2,text:async()=>'{}'}];await nodes.get('caseInput').fire('change');assert.match(nodes.get('caseResult').textContent,/REFUSED/);assert.equal(nodes.get('caseSave').disabled,true);
 nodes.get('caseBundled').fire('click');assert.match(nodes.get('caseResult').textContent,/OBSERVED_SCOPE_MATCHED/);
 nodes.get('screenHashes').value='not-a-hash';nodes.get('screenCommand').fire('click');assert.match(nodes.get('screenCommandResult').textContent,/REFUSED/);
 assert.match(nodes.get('qualificationResult').textContent,/BOUNDED_OBSERVATIONS_MATCHED · 16\/16/);
 nodes.get('qualificationSave').fire('click');const qual=await saved.text();
 nodes.get('qualificationVerifyFile').files=[{size:qual.length,text:async()=>qual}];await nodes.get('qualificationVerifyFile').fire('change');assert.match(nodes.get('qualificationVerify').textContent,/MATCHES/);
 nodes.get('qualificationCSV').fire('click');assert.equal((await saved.text()).trim().split('\n').length,14);
 nodes.get('qualificationInput').files=[{size:2,text:async()=>'{}'}];await nodes.get('qualificationInput').fire('change');assert.match(nodes.get('qualificationResult').textContent,/REFUSED/);assert.equal(nodes.get('qualificationSave').disabled,true);
 nodes.get('qualificationBundled').fire('click');assert.match(nodes.get('qualificationResult').textContent,/BOUNDED_OBSERVATIONS_MATCHED/);
 assert.equal(network,0);
});
