import * as sdk from "@stellar/stellar-sdk";
const { rpc, Contract, xdr } = sdk;
const server = new rpc.Server("https://mainnet.sorobanrpc.com");
const ids = Object.fromEntries(process.argv.slice(2).map(a=>a.split('=')));
function leb(b,o){let r=0,s=0,x;do{x=b[o++];r|=(x&0x7f)<<s;s+=7}while(x&0x80);return[r>>>0,o]}
function sections(w){const out={imports:[],custom:{}};let o=8;while(o<w.length){const id=w[o++];let size;[size,o]=leb(w,o);const end=o+size;
 if(id===0){let nl;[nl,o]=leb(w,o);const name=w.slice(o,o+nl).toString();(out.custom[name]??=[]).push(w.slice(o+nl,end));}
 if(id===2){let n;[n,o]=leb(w,o);for(let i=0;i<n;i++){let l;[l,o]=leb(w,o);const m=w.slice(o,o+l).toString();o+=l;[l,o]=leb(w,o);const f=w.slice(o,o+l).toString();o+=l;const k=w[o++];let t;[t,o]=leb(w,o);out.imports.push(m+'.'+f);}}
 o=end;}return out}
function stream(bufs,type){const res=[];for(const b of bufs){let rest=Buffer.from(b);while(rest.length){const v=type.fromXDR(rest,'raw',{allowTrailing:true});const n=v.toXDR().length;res.push(v.toJSON());rest=rest.subarray(n);}}return res}
for(const [name,id] of Object.entries(ids)){
 const r=await server.getLedgerEntries(new Contract(id).getFootprint()); const e=r.entries[0]; const inst=e.val.toJSON().contract_data.val.contract_instance;
 let line=`\n== ${name} ${id}\n executable=${JSON.stringify(inst.executable)} lastModifiedLedger=${e.lastModifiedLedgerSeq}`;
 line+=`\n instanceStorage=${JSON.stringify(inst.storage||[]).slice(0,400)}`;
 if(inst.executable.wasm){ const w=Buffer.from(await server.getContractWasmByContractId(id)); const s=sections(w);
  let meta=[],env=[],fns=[]; try{meta=stream(s.custom.contractmetav0||[],xdr.ScMetaEntry)}catch(err){meta=['ERR '+err.message]}
  try{env=stream(s.custom.contractenvmetav0||[],xdr.ScEnvMetaEntry)}catch(err){env=['ERR '+err.message]}
  try{fns=stream(s.custom.contractspecv0||[],xdr.ScSpecEntry).filter(x=>x.function_v0).map(x=>x.function_v0.name+'('+x.function_v0.inputs.map(i=>i.name+':'+JSON.stringify(i.type_)).join(',')+')')}catch(err){fns=['ERR '+err.message]}
  line+=`\n wasmBytes=${w.length} imports=${s.imports.length} upgradeImports=${s.imports.filter(i=>['l.6','l.j','l.h'].includes(i)).join(',')||'none'}\n meta=${JSON.stringify(meta)}\n env=${JSON.stringify(env)}\n fns(${fns.length})=${fns.map(f=>f.slice(0,70)).join(' | ').slice(0,900)}`;}
 console.log(line);
}
