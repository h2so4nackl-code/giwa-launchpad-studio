const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),chromiumSandbox:true,headless:true,args:['--disable-dev-shm-usage']});
 let passed=0;
 try{
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  const ctx=await browser.newContext({viewport,acceptDownloads:true,offline:true});
  const page=await ctx.newPage();const errors=[];const network=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
  await page.addInitScript(()=>{globalThis.__studioWalletRequests=0;globalThis.ethereum={request:()=>{globalThis.__studioWalletRequests++;throw Error('Wallet requests forbidden')}}});
  await page.goto(pathToFileURL(path.resolve('dist/GIWA-Launchpad-Studio.html')).href);
  await page.getByText('Run differential preflight').click();
  assert.match(await page.locator('#status').innerText(),/MATCH · NO EXECUTION/);passed++;
  assert.match(await page.locator('#economics').innerText(),/Total supply:/);passed++;
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);passed++;
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);const file=await download.path();assert.ok(file);
  await page.locator('#reviewFile').setInputFiles(file);await page.waitForFunction(()=>document.querySelector('#verifyResult').textContent.startsWith('MATCHES'));passed++;
  const r=JSON.parse(await fs.readFile(file,'utf8'));r.execution='EXECUTED';
  await page.locator('#reviewFile').setInputFiles({name:'tampered.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(r))});
  await page.waitForFunction(()=>document.querySelector('#verifyResult').textContent.startsWith('REFUSED'));passed++;
  await page.locator('#saleRaw').fill('0');assert.equal(await page.locator('#download').isDisabled(),true);
  await page.getByText('Run differential preflight').click();assert.equal(await page.locator('#status').innerText(),'INPUT REFUSED');passed++;
  await page.locator('#id').selectOption('12'); // same value may not trigger a reset; pick different then back
  await page.locator('#id').selectOption('1');await page.locator('#id').selectOption('12');
  await page.getByText('Run differential preflight').click();assert.match(await page.locator('#status').innerText(),/MATCH/);passed++;
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);passed++;
  assert.match(await page.locator('#dossierResult').innerText(),/OBSERVED_SAMPLE_MATCHED · 13 unique receipts/);passed++;
  await page.locator('#dossierFilter').fill('this-event-does-not-exist');assert.match(await page.locator('#dossierEvents').textContent(),/^0 matching logs/);passed++;
  await page.locator('#dossierFilter').fill('');assert.match(await page.locator('#dossierEvents').textContent(),/^172 matching logs/);passed++;
  const [df]=await Promise.all([page.waitForEvent('download'),page.locator('#dossierSave').click()]);const dossierPath=await df.path();
  const [rf]=await Promise.all([page.waitForEvent('download'),page.locator('#dossierReport').click()]);const reportPath=await rf.path();
  await page.locator('#dossierVerifyFile').setInputFiles(reportPath);await page.waitForFunction(()=>document.querySelector('#dossierVerify').textContent.startsWith('MATCHES'));passed++;
  await page.locator('#dossierClear').click();assert.equal(await page.locator('#dossierSave').isDisabled(),true);passed++;
  await page.locator('#dossierInput').setInputFiles(dossierPath);await page.waitForFunction(()=>document.querySelector('#dossierResult').textContent.startsWith('OBSERVED_SAMPLE_MATCHED'));passed++;
  const bad=JSON.parse(await fs.readFile(reportPath,'utf8'));bad.classification='MAINNET_READY';await page.locator('#dossierVerifyFile').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bad))});await page.waitForFunction(()=>document.querySelector('#dossierVerify').textContent.startsWith('REFUSED'));passed++;
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(network,[]);assert.deepEqual(errors,[]);passed++;
  assert.match(await page.locator('#qualificationResult').innerText(),/BOUNDED_OBSERVATIONS_MATCHED · 16\/16 reads matched/);passed++;
  const [qf]=await Promise.all([page.waitForEvent('download'),page.locator('#qualificationSave').click()]);const qualificationPath=await qf.path();
  await page.locator('#qualificationVerifyFile').setInputFiles(qualificationPath);await page.waitForFunction(()=>document.querySelector('#qualificationVerify').textContent.startsWith('MATCHES'));passed++;
  const badQ=JSON.parse(await fs.readFile(qualificationPath,'utf8'));badQ.classification='MAINNET_READY';await page.locator('#qualificationVerifyFile').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(badQ))});await page.waitForFunction(()=>document.querySelector('#qualificationVerify').textContent.startsWith('REFUSED'));passed++;
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>globalThis.__studioWalletRequests),0);passed++;
  await page.locator('#dossierResult').scrollIntoViewIfNeeded();
  await page.screenshot({path:'evidence/browser-v20-'+viewport.width+'.png'});
  await ctx.close();
 }
 console.log('Browser assertions passed: '+passed+' (desktop and mobile, offline; zero HTTP requests and page errors)');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
