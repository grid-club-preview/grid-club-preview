/* Registered-player puzzle wallet: stable spend IDs and durable verified proof queue.
 * Guest/local beta mode remains unchanged until cutover. */
(function(root){'use strict';
const KEY='griddi-campaign-proof-queue-v1',VERSION='campaign-proof-v1';
function create(who,client,wallet,store){
 if(!['guest','account'].includes(who?.kind)||!who.playerId||!client||!wallet||!store)return null;
 const current=()=>!root.GridAccountBetaLocked&&root.GridAccountPinnedPlayer===who.playerId;
 const enabled=()=>current()&&wallet.enabled();
 const balance=()=>current()?Number(wallet.state()?.available)||0:0;
 let chain=Promise.resolve(),closed=false;
 function serial(fn){const task=chain.then(()=>{if(closed||!current())throw Error('Account changed');return fn();});chain=task.catch(()=>{});return task;}
 function read(){try{const a=JSON.parse(store.getItem(KEY)||'[]');return Array.isArray(a)?a:[];}catch(_){return [];}}
 function write(a){const s=JSON.stringify(a);store.setItem(KEY,s);if(store.getItem(KEY)!==s)throw Error('Unable to save proof');}
 function queueProof(game,id,proof){
  if(!proof||!current())throw Error('Proof unavailable');
  const a=read(),k=game+':'+id;
  const row={key:k,game,stageId:String(id),proof,version:VERSION};
  const i=a.findIndex(x=>x.key===k);if(i<0)a.push(row);else a[i]=row;
  write(a);return row;
 }
 async function post(row){
  const {data:s,error:e}=await client.auth.getSession();if(e||!current()||s.session?.user?.id!==who.playerId||(s.session.user.is_anonymous===true)!==(who.kind==='guest'))throw Error('Account changed');
  const {data,error}=await client.functions.invoke(row.game==='wordsdown'?'words-down-api':row.game==='word'?'word-campaign-proof':'campaign-proof',{body:{version:VERSION,game:row.game,stageId:row.stageId,proof:row.proof,expectedPlayer:who.playerId},headers:{Authorization:'Bearer '+s.session.access_token}});
  if(!current())throw Error('Account changed');if(error||!data?.ok||!data.verified)throw Error(error?.message||data?.error||'Proof verification pending');
  if(data.enabled&&data.activated)wallet.adopt(data);
  const a=read();write(a.filter(x=>x.key!==row.key||JSON.stringify(x.proof)!==JSON.stringify(row.proof)));
  return data;
 }
 async function stage(game,id,proof){
  if(!enabled())return {reward:0,local:true};
  let row;try{row=queueProof(game,id,proof);}catch(_){return {reward:0,pending:true};}
  try{return await serial(()=>post(row));}catch(_){return {reward:0,pending:true};}
 }
 async function flush(){
  if(!enabled()||root.navigator?.onLine===false)return;
  return serial(async()=>{for(const row of read()){try{await post(row);}catch(_){/* preserve unresolved proofs for retry */}}});
 }
 async function daily(game,day){
  if(!enabled())return {reward:0,local:true};
  try{return await serial(()=>wallet.claimDaily(game,day));}catch(_){return {reward:0,pending:true};}
 }
 async function operationId(product,attempt,ordinal){
  const input=JSON.stringify([who.playerId,product,attempt,ordinal]);
  const hash=new Uint8Array(await root.crypto.subtle.digest('SHA-256',new TextEncoder().encode(input)));
  hash[6]=(hash[6]&15)|64;hash[8]=(hash[8]&63)|128;
  const hex=Array.from(hash.slice(0,16),n=>n.toString(16).padStart(2,'0')).join('');
  return hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20);
 }
 async function spend(amount,product,attempt,ordinal){
  if(!enabled()||!attempt||!Number.isInteger(ordinal)||ordinal<0)return false;
  try{return await serial(async()=>{const id=await operationId(product,attempt,ordinal);const r=await wallet.spend(product,id,attempt,amount);return r.ok===true&&(r.cost===amount||product==='zero-stage-retry'&&r.cost===0);});}catch(_){return false;}
 }
 root.addEventListener?.('online',()=>void flush().catch(()=>{}));
 root.document?.addEventListener('visibilitychange',()=>{if(!root.document.hidden)void flush().catch(()=>{});});
 return Object.freeze({enabled,balance,stage,daily,spend,flush,operationId,pending:()=>read().length,stop(){closed=true;}});
}
root.GridPuzzleWallet=Object.freeze({create});
if(typeof module==='object'&&module.exports)module.exports=root.GridPuzzleWallet;
})(globalThis);
