import test from 'node:test';
import assert from 'node:assert/strict';
import {snapshot,evidence,defaults,check,verifyReview,loadCapture,recordedCounts,formatRaw,sdkGate,hash} from '../src/core.js';
import capture from '../evidence/capture.json';
import replay from '../evidence/replay.json';
test('exact historical capture and scope',()=>{assert.equal(snapshot.records.length,16);assert.equal(evidence.block,'44825043');assert.equal(evidence.chainId,91342);assert.equal(sdkGate.decision,'BLOCK_UPGRADE');assert.equal(sdkGate.diagnostics.length,8)});
test('tampered capture fails',()=>assert.throws(()=>loadCapture({...capture,payload:capture.payload+' '}),/integrity/));
test('all 43 captured rows reproduce original/candidate classifications',()=>{
 for(const r of replay.rows){
  if(!('saleRaw' in r)||!r.saleRaw||!r.quoteThresholdRaw){
    const row=snapshot.records.find(x=>String(x.id)===r.id)!;
    assert.equal(!row.snapshot.enabled?'DISABLED':row.snapshot.config.migrationMode!==0?'UNSUPPORTED_MODE':'UNEXPECTED',r.classification,r.id);
    continue;
  }
  const review=check({...defaults(r.id),saleRaw:r.saleRaw,thresholdRaw:r.quoteThresholdRaw});
  assert.equal(review.comparison,r.classification==='UNCHANGED_PASS'?'MATCH':r.classification,r.id+' '+r.sample);
  if(r.candidate?.status==='pass'){assert.equal(review.candidate.status,'pass');if(review.candidate.status==='pass')assert.equal(review.candidate.review.reviewHash,r.candidate.reviewHash)}
 }
 assert.equal(Object.values(recordedCounts).reduce((a,b)=>a+b,0),43);
});
test('default exact review reconciles supply',()=>{
 const r=check(defaults('12'));assert.equal(r.comparison,'MATCH');
 assert.equal(r.execution,'NOT_AUTHORIZED_OR_TESTED');
 if(r.candidate.status!=='pass')throw Error('candidate refused');
 const e=r.candidate.review.economics;
 assert.equal(BigInt(e.saleAllocationRaw)+BigInt(e.grossMigrationBaseRaw)+BigInt(e.lockedBaseRaw),BigInt(e.totalSupplyRaw));
 assert.equal(Object.hasOwn(r.candidate.review,'transaction'),false);
});
test('disabled template is refused',()=>{const id=snapshot.records.find(r=>!r.snapshot.enabled)!.id.toString(); assert.equal(check(defaults(id)).comparison,'BOTH_REJECT')});
test('unsupported migration mode is refused',()=>{const id=snapshot.records.find(r=>r.snapshot.enabled&&r.snapshot.config.migrationMode!==0)!.id.toString(); assert.equal(check(defaults(id)).comparison,'BOTH_REJECT')});
for(const n of ['0','-1','1e6','1.2','1'.repeat(79),'0x42','01'])test('reject invalid raw '+n.slice(0,12),()=>assert.throws(()=>check({...defaults('12'),saleRaw:n}),/raw integer/));
test('zero fee recipient rejected',()=>assert.throws(()=>check({...defaults('12'),partnerRecipient:'0x'+'0'.repeat(40)}),/nonzero/));
test('unknown config rejected',()=>assert.throws(()=>check({...defaults('12'),id:'999999'}),/Unknown/));
test('report roundtrip exact',()=>{const r=check(defaults('12'));assert.deepEqual(verifyReview(JSON.stringify(r)),r)});
test('even a rehashed edited report fails recomputation',()=>{const r=check(defaults('12'));const {reviewDigest,...b}=r;b.execution='EXECUTED';assert.throws(()=>verifyReview(JSON.stringify({...b,reviewDigest:hash(b)})),/recomputation/)});
test('changed role requires different review digest',()=>{const a=check(defaults('12'));const b=check({...defaults('12'),partnerRecipient:'0x'+'7'.repeat(40)});assert.notEqual(a.reviewDigest,b.reviewDigest);assert.equal(b.comparison,'MATCH')});
test('review does not reinterpret raw units',()=>assert.equal(formatRaw('1000000000',9),'1'));
test('oversized and invalid reviews rejected',()=>{assert.throws(()=>verifyReview('x'.repeat(1_000_001)),/large/);assert.throws(()=>verifyReview('{}'),/Invalid/)});
