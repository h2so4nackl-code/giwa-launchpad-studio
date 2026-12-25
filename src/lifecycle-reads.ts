import {encodeFunctionData,erc20Abi, type Address,type Hex} from 'viem';
import {ammoraLaunchPoolV4Abi,ammoraGraduationAdapterV4Abi,feeVaultAbi,giwaSepoliaAutoRouteDeployment} from '@ammora-protocol/sdk';
import reference from '../evidence/lifecycle-reference.json';
export const launch=giwaSepoliaAutoRouteDeployment.contracts.launch;
export const ref=reference;
export const addr=(v:string)=>v as Address;
export const blockHex=(n:string|bigint)=>('0x'+BigInt(n).toString(16)) as Hex;
const row=(id:string)=>ref.rows.find(r=>r.id===id)!;
export type Query={id:string;method:'eth_chainId'|'eth_getBlockByNumber'|'eth_getTransactionReceipt'|'eth_call';params:unknown[]};
const call=(id:string,to:Address,data:Hex,block:string|bigint):Query=>({id,method:'eth_call',params:[{to,data},blockHex(block)]});
const header=(id:string,n:string|bigint):Query=>({id,method:'eth_getBlockByNumber',params:[blockHex(n),false]});
export const lifecycleQueries:Query[]=[
 {id:'chain',method:'eth_chainId',params:[]},
 {id:'finalized',method:'eth_getBlockByNumber',params:['finalized',false]},
 ...ref.rows.flatMap(r=>[{id:r.id+'.receipt',method:'eth_getTransactionReceipt',params:[r.hash]} as Query,header(r.id+'.header',r.blockNumber)]),
 ...['terminal','migrate'].flatMap(id=>[
 call(id+'.status',addr(ref.contracts.curve),encodeFunctionData({abi:ammoraLaunchPoolV4Abi,functionName:'status'}),row(id).blockNumber),
 call(id+'.pool',addr(ref.contracts.curve),encodeFunctionData({abi:ammoraLaunchPoolV4Abi,functionName:'canonicalPool'}),row(id).blockNumber),
 ]),
 call('migrate.registered',launch.graduationAdapter,encodeFunctionData({abi:ammoraGraduationAdapterV4Abi,functionName:'isGraduatedPool',args:[addr(ref.contracts.pool)]}),row('migrate').blockNumber),
 call('migrate.binding',launch.graduationAdapter,encodeFunctionData({abi:ammoraGraduationAdapterV4Abi,functionName:'graduatedPool',args:[addr(ref.contracts.curve)]}),row('migrate').blockNumber),
 ...['quoteClaim','baseClaim'].flatMap((id,i)=>{
 const c=ref.claims[i],block=BigInt(row(id).blockNumber);
 const claimable=encodeFunctionData({abi:feeVaultAbi,functionName:'claimable',args:[addr(c.token),addr(c.beneficiary)]});
 const balance=encodeFunctionData({abi:erc20Abi,functionName:'balanceOf',args:[addr(c.payout)]});
 return [header(id+'.beforeHeader',block-1n),call(id+'.entitlementBefore',launch.feeVault,claimable,block-1n),call(id+'.entitlementAfter',launch.feeVault,claimable,block),call(id+'.balanceBefore',addr(c.token),balance,block-1n),call(id+'.balanceAfter',addr(c.token),balance,block)];
 }),
 header('highest.recheck',row('baseClaim').blockNumber)
];
export const lifecycleMethods=new Set(['eth_chainId','eth_getBlockByNumber','eth_getTransactionReceipt','eth_call']);
