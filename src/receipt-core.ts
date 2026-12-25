import {formatTransactionReceipt,sha256,toHex,type Hex,type TransactionReceipt,type RpcTransactionReceipt} from 'viem';
export const ENDPOINT='https://sepolia-rpc.giwa.io';
export const CHAIN=91342;
export const readonlyMethods=new Set(['eth_chainId','eth_getBlockByNumber','eth_getTransactionReceipt','eth_call']);
export const isHex=(v:unknown):v is Hex=>typeof v==='string'&&/^0x[0-9a-f]*$/i.test(v)&&v.length%2===0;
export const isHash=(v:unknown):v is Hex=>isHex(v)&&v.length===66;
export const isAddress=(v:unknown):v is Hex=>isHex(v)&&v.length===42;
export const same=(a:unknown,b:unknown)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();
export function assert(v:unknown,msg:string):asserts v{if(!v)throw Error(msg)}
export const quantity=(v:unknown)=>{assert(typeof v==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(v)&&v.length<=66,'Invalid RPC quantity');return BigInt(v)};
export const blockHex=(n:bigint)=>('0x'+n.toString(16)) as Hex;
export type Envelope={schemaVersion:number;sha256:string;payload:string};
export function seal(body:unknown):Envelope{const payload=JSON.stringify(body);return {schemaVersion:1,sha256:sha256(toHex(payload)).slice(2),payload}}
export function open(env:Envelope):unknown{
 assert(env&&Object.keys(env).sort().join(',')==='payload,schemaVersion,sha256'&&env.schemaVersion===1&&typeof env.payload==='string'&&env.payload.length<=2_000_000&&env.sha256===sha256(toHex(env.payload)).slice(2),'Capture integrity mismatch');
 return JSON.parse(env.payload,(k,v)=>{assert(!['__proto__','constructor','prototype'].includes(k),'Unsafe key');return v});
}
export type Header={number:Hex;hash:Hex;parentHash:Hex;transactions:Hex[]};
export function checkedHeader(h:unknown):Header{
 const v=h as Header;assert(v&&isHash(v.hash)&&isHash(v.parentHash)&&Array.isArray(v.transactions)&&v.transactions.length<=10000&&v.transactions.every(isHash),'Invalid block header');
 quantity(v.number);assert(new Set(v.transactions.map(x=>x.toLowerCase())).size===v.transactions.length,'Duplicate transaction in header');
 return v
}
export function observeReceipt(hash:Hex,raw:unknown,header:unknown,finalized:unknown,expected?:{number:bigint;hash:Hex}):TransactionReceipt{
 assert(isHash(hash),'Invalid requested hash');const r=raw as RpcTransactionReceipt;const h=checkedHeader(header);const f=checkedHeader(finalized);
 assert(r&&same(r.transactionHash,hash)&&same(r.blockHash,h.hash)&&quantity(r.blockNumber)===quantity(h.number),'Receipt/header identity mismatch');
 if(expected)assert(quantity(h.number)===expected.number&&same(h.hash,expected.hash),'Documented block identity mismatch');
 assert(quantity(f.number)>=quantity(r.blockNumber),'Receipt not below reported finalized head');
 if(quantity(f.number)===quantity(h.number))assert(same(f.hash,h.hash),'Finalized header conflict');
 const index=quantity(r.transactionIndex);assert(index<BigInt(h.transactions.length)&&same(h.transactions[Number(index)],hash),'Receipt not at header transaction index');
 assert(r.status==='0x1'||r.status==='0x0','Missing or unknown receipt status');
 assert(isAddress(r.from)&&(r.to===null||isAddress(r.to)),'Invalid receipt addresses');
 assert(Array.isArray(r.logs)&&r.logs.length<=500,'Receipt log bound exceeded');const seen=new Set<string>();
 for(const l of r.logs){assert(same(l.transactionHash,hash)&&same(l.blockHash,h.hash)&&quantity(l.blockNumber)===quantity(h.number)&&quantity(l.transactionIndex)===index,'Foreign log coordinate');const i=String(quantity(l.logIndex));assert(l.removed!==true&&!seen.has(i)&&isAddress(l.address)&&isHex(l.data)&&Array.isArray(l.topics)&&l.topics.length<=4&&l.topics.every(isHash),'Removed, duplicate or invalid log');seen.add(i)}
 assert(r.status!=='0x0'||r.logs.length===0,'Reverted transaction cannot retain logs');
 return formatTransactionReceipt(r);
}
export function verifyRecheck(header:unknown,recheck:unknown){
 const a=checkedHeader(header),b=checkedHeader(recheck);
 assert(same(a.hash,b.hash)&&quantity(a.number)===quantity(b.number)&&same(a.parentHash,b.parentHash)&&JSON.stringify(a.transactions.map(x=>x.toLowerCase()))===JSON.stringify(b.transactions.map(x=>x.toLowerCase())),'Block recheck mismatch');
}
export type Query={id:string;method:string;params:unknown[]};
export type RecordRow=Query&{result:unknown};
export type FixedBody={schemaVersion:1;kind:string;endpoint:string;observedAt:string;records:RecordRow[]};
export function openFixed(env:Envelope,kind:string,queries:Query[]):FixedBody{
 const b=open(env) as FixedBody;assert(b&&b.schemaVersion===1&&b.kind===kind&&b.endpoint===ENDPOINT&&Number.isFinite(Date.parse(b.observedAt))&&Array.isArray(b.records)&&b.records.length<=queries.length,'Invalid fixed capture');
 b.records.forEach((r,i)=>{const q=queries[i];assert(r&&r.id===q.id&&r.method===q.method&&JSON.stringify(r.params)===JSON.stringify(q.params)&&Object.hasOwn(r,'result'),'Fixed query mismatch')});
 return b;
}
export class Missing extends Error{constructor(id:string){super('Missing read '+id)}}
export function reads(body:FixedBody){const m=new Map(body.records.map(r=>[r.id,r.result]));return (id:string)=>{const v=m.get(id);if(v==null)throw new Missing(id);return v}}
export type Stage={id:string;status:'MATCHED'|'UNOBSERVED'|'REFUSED';details:Record<string,string>;reason?:string};
export function evaluator(stages:Stage[]){return (id:string,fn:()=>Record<string,string>)=>{try{stages.push({id,status:'MATCHED',details:fn()})}catch(e){stages.push({id,status:e instanceof Missing?'UNOBSERVED':'REFUSED',details:{},reason:String(e).slice(0,240)})}}}
export const capturedScope='Single official GIWA operator RPC observations; receipt coordinates and reported finality only, not a receipt-trie, consensus or archive state proof. No wallet or new transactions.';
export const coords=(r:TransactionReceipt)=>({transaction:r.transactionHash,block:String(r.blockNumber),blockHash:r.blockHash});
