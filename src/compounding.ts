import {encodeFunctionData,decodeFunctionResult,zeroAddress,type Hex} from 'viem';
import {ammoraLaunchPoolV4Abi,ammoraGraduationAdapterV4Abi,ammCompoundingPoolV3Abi,parseAmmoraV4MigratedReceipt} from '@ammora-protocol/sdk';
import {CHAIN,assert,same,quantity,blockHex,observeReceipt,verifyRecheck,openFixed,reads,evaluator,capturedScope,coords,checkedHeader,isHex,type Query,type Stage,type Envelope} from './receipt-core.js';
export const compounding={hash:'0xa7f4b82a46295808dfe8b00a9c394bafb8cd546ce8083bea89962ef13a5639ff',block:36778823n,blockHash:'0x3dab8e5ea1c5ccdaac58e415cf3a4ec9d71db9581103ff8fd25f2f761dfabc69',curve:'0x1FD82a1BeAff168BdeFC790EB0f1A50f7C53b978',pool:'0x1EF92A6a9BB4bBed2b385Dd5E688F88e7965BCf8',adapter:'0x6818A34e8590024129eA5cCc91a9bf65849E59af',source:'https://docs.ammora.org/guides/validation'} as const;
const c=compounding;
const header=(id:string,n:bigint):Query=>({id,method:'eth_getBlockByNumber',params:[blockHex(n),false]});
const call=(id:string,to:Hex,data:Hex,n:bigint=c.block):Query=>({id,method:'eth_call',params:[{to,data},blockHex(n)]});
export const compoundingQueries:Query[]=[
 {id:'chain',method:'eth_chainId',params:[]},{id:'finalized',method:'eth_getBlockByNumber',params:['finalized',false]},
 {id:'receipt',method:'eth_getTransactionReceipt',params:[c.hash]},header('header',c.block),header('beforeHeader',c.block-1n),
 ...(['before','after'] as const).flatMap(phase=>[
 call(phase+'.status',c.curve,encodeFunctionData({abi:ammoraLaunchPoolV4Abi,functionName:'status'}),phase==='before'?c.block-1n:c.block),
 call(phase+'.pool',c.curve,encodeFunctionData({abi:ammoraLaunchPoolV4Abi,functionName:'canonicalPool'}),phase==='before'?c.block-1n:c.block)]),
 call('context',c.curve,encodeFunctionData({abi:ammoraLaunchPoolV4Abi,functionName:'launchContext'})),
 call('registered',c.adapter,encodeFunctionData({abi:ammoraGraduationAdapterV4Abi,functionName:'isGraduatedPool',args:[c.pool]})),
 call('binding',c.adapter,encodeFunctionData({abi:ammoraGraduationAdapterV4Abi,functionName:'graduatedPool',args:[c.curve]})),
 ...(['baseToken','quoteToken'] as const).flatMap(n=>[call('curve.'+n,c.curve,encodeFunctionData({abi:ammoraLaunchPoolV4Abi,functionName:n})),call('pool.'+n,c.pool,encodeFunctionData({abi:ammCompoundingPoolV3Abi,functionName:n}))]),
 header('recheck',c.block)
];
export function inspectCompounding(env:Envelope){
 const b=openFixed(env,'compounding',compoundingQueries),get=reads(b),stages:Stage[]=[],stage=evaluator(stages);
 const data=(id:string)=>{const v=get(id);assert(isHex(v),'Invalid eth_call response');return v};
 const receipt=()=>{assert(quantity(get('chain'))===BigInt(CHAIN),'Wrong chain');const r=observeReceipt(c.hash,get('receipt'),get('header'),get('finalized'),{number:c.block,hash:c.blockHash});assert(r.status==='success','Receipt reverted');return r};
 const status=(id:string)=>decodeFunctionResult({abi:ammoraLaunchPoolV4Abi,functionName:'status',data:data(id+'.status')});
 const pool=(id:string)=>decodeFunctionResult({abi:ammoraLaunchPoolV4Abi,functionName:'canonicalPool',data:data(id+'.pool')});
 stage('migrationReceipt',()=>{const r=receipt(),m=parseAmmoraV4MigratedReceipt(r,c.curve);assert(same(m.canonicalPool,c.pool)&&m.configId===1n&&m.baseAmount>0n&&m.quoteAmount>0n&&m.liquidity>0n,'Migration identity or amounts mismatch');return {...coords(r),canonicalPool:m.canonicalPool,baseRaw:String(m.baseAmount),quoteRaw:String(m.quoteAmount),liquidityRaw:String(m.liquidity),configId:String(m.configId)}});
 stage('readyBefore',()=>{receipt();const h=checkedHeader(get('header')),p=checkedHeader(get('beforeHeader'));assert(quantity(p.number)===c.block-1n&&same(h.parentHash,p.hash),'Prior block mismatch');assert(status('before')===2&&same(pool('before'),zeroAddress),'Prior state not ReadyToMigrate and zero pool');return {status:'2 / ReadyToMigrate',block:String(c.block-1n),pool:zeroAddress,conclusion:'Readiness alone is not migration'}});
 stage('registeredAfter',()=>{receipt();assert(stages[0]?.status==='MATCHED','Migration receipt not matched');assert(status('after')===3&&same(pool('after'),c.pool),'Migrated state mismatch');const context=decodeFunctionResult({abi:ammoraLaunchPoolV4Abi,functionName:'launchContext',data:data('context')});assert(same(context[2],c.adapter),'Curve uses different adapter');assert(decodeFunctionResult({abi:ammoraGraduationAdapterV4Abi,functionName:'isGraduatedPool',data:data('registered')})===true&&same(decodeFunctionResult({abi:ammoraGraduationAdapterV4Abi,functionName:'graduatedPool',data:data('binding')}),c.pool),'Adapter pool binding mismatch');return {status:'3 / Migrated',pool:c.pool,adapter:c.adapter,block:String(c.block)}});
 stage('assetPair',()=>{receipt();const result:Record<string,string>={};for(const n of ['baseToken','quoteToken'] as const){const a=decodeFunctionResult({abi:ammoraLaunchPoolV4Abi,functionName:n,data:data('curve.'+n)}),p=decodeFunctionResult({abi:ammCompoundingPoolV3Abi,functionName:n,data:data('pool.'+n)});assert(same(a,p)&&!same(a,zeroAddress),'Curve/pool asset mismatch');result[n]=a}assert(!same(result.baseToken,result.quoteToken),'Identical assets');return result});
 stage('recheck',()=>{receipt();verifyRecheck(get('header'),get('recheck'));return {block:String(c.block),hash:c.blockHash}});
 const matched=stages.filter(s=>s.status==='MATCHED').length;return {schemaVersion:1,kind:'compounding',captureSHA256:env.sha256,observedAt:b.observedAt,sourceReference:c.source,classification:matched===stages.length?'MATCHED_CAPTURE':'INCOMPLETE_OR_REFUSED',coverage:{requests:b.records.length,expected:compoundingQueries.length,matchedStages:matched,expectedStages:stages.length},scope:'Documented compounding migration fixture only. Distinct curve/adapter from KGPT auto-route. '+capturedScope,stages};
}
