import {writeFileSync,readFileSync} from 'node:fs';
import {ENDPOINT,seal,CHAIN,assert,quantity,blockHex,checkedHeader} from '../src/receipt-core.js';
import {validatedHashes,inspectScreen,type ScreenRow} from '../src/screen.js';
import {readRPC} from './rpc-read.js';
try{
 const args=process.argv.slice(2);
 if(args[0]==='replay'){
  assert(args.length===3,'Usage: npm run receipt:screen -- replay CAPTURE.json NEW_REPORT.json');
  const bytes=readFileSync(args[1]);assert(bytes.byteLength<=2_200_000,'Capture too large');const r=inspectScreen(JSON.parse(bytes.toString('utf8')));writeFileSync(args[2],JSON.stringify(r,null,2)+'\n',{flag:'wx'});console.log(r.classification,r.coverage);if(r.classification!=='ALL_RECEIPTS_MATCHED')process.exitCode=2;
 }else{
  assert(args[0]==='capture'&&args.length>=3,'Usage: npm run receipt:screen -- capture NEW_CAPTURE.json TX_HASH [TX_HASH ...]');
  const hashes=validatedHashes(args.slice(2)),rows:ScreenRow[]=[];let chainId:unknown,finalized:unknown;
  try{
   chainId=await readRPC({id:'chain',method:'eth_chainId',params:[]});assert(quantity(chainId)===BigInt(CHAIN),'Wrong network');
   finalized=await readRPC({id:'finalized',method:'eth_getBlockByNumber',params:['finalized',false]});checkedHeader(finalized);
   for(const hash of hashes){
    const row:ScreenRow={hash};rows.push(row);
    row.receipt=await readRPC({id:hash+'.receipt',method:'eth_getTransactionReceipt',params:[hash]});
    if(row.receipt===null)continue;const r=row.receipt as {blockNumber:unknown;transactionHash:unknown};
    assert(typeof r.transactionHash==='string'&&r.transactionHash.toLowerCase()===hash,'Foreign receipt');
    const n=quantity(r.blockNumber);row.header=await readRPC({id:hash+'.header',method:'eth_getBlockByNumber',params:[blockHex(n),false]});
    row.recheck=await readRPC({id:hash+'.recheck',method:'eth_getBlockByNumber',params:[blockHex(n),false]});
   }
  }catch(e){console.error('Stopped after first RPC failure or invalid evidence:',String(e).slice(0,220))}
  const env=seal({schemaVersion:1,kind:'receipt-screen',endpoint:ENDPOINT,observedAt:new Date().toISOString(),provenance:'New read-only receipt screening',chainId:chainId??null,finalized:finalized??null,hashes,rows});writeFileSync(args[1],JSON.stringify(env,null,2)+'\n',{flag:'wx'});
  const r=inspectScreen(env);console.log(r.classification,r.coverage);if(r.classification!=='ALL_RECEIPTS_MATCHED')process.exitCode=2;
 }
}catch(e){console.error(String(e).slice(0,300));process.exitCode=2}
