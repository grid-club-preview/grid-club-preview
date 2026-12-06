/* One-time beta device handover. Uses the server's reconciled snapshot; no merging divergent histories. */
(function(root){'use strict';
const KEY='gridclub-levels-progress-v1',BACKUP=KEY+'-safety-copy',BLOCKS=[3,3,3,3,4,5,5,6,5,6,2,3];
function read(store,key){try{return JSON.parse(store.getItem(key)||'null');}catch(_){return null;}}
function collect(store,now=Date.now()){
 const p=[read(store,KEY),read(store,BACKUP)].find(x=>x?.version===1&&Array.isArray(x.ledger)&&x.completed&&typeof x.completed==='object')||{version:1,ledger:[],completed:{}};
 const record={version:1,ledger:p.ledger,completed:p.completed||{},best:p.best||{},spend:p.spend||{},firstAttemptFailed:p.firstAttemptFailed||{}};
 const stages=new Map();
 function add(game,id){stages.set(game+':'+id,{game,id:String(id)});}
 for(const [id,done] of Object.entries(record.completed))if(done===true&&/^(?:[1-9]|[1-6][0-9]|7[0-5])$/.test(id))add('dot',id);
 for(const [id,done] of Object.entries(read(store,'gridclub-pipeshift-progress-v1')?.completed||{}))if(done&&/^(?:[1-9]|[1-3][0-9]|4[0-2])$/.test(id))add('pipe',id);
 for(const [id,done] of Object.entries(read(store,'gridclub-zero-campaign-v1')?.done||{}))if(done&&/^\d{1,2}:\d$/.test(id))add('zero',id);
 for(const [id,done] of Object.entries(read(store,'gridclub-word-rescue-campaign-v1')||{}))if(done&&/^(?:[1-9]|1[0-5]):[1-3]$/.test(id))add('word',id);
 const b=read(store,'griddi-blocks-levels-v1')?.records||{};
 for(const [id,v] of Object.entries(b)){const n=Number(id),max=BLOCKS[n-1];if(!max||!v)continue;const current=Math.max(0,Math.min(max-1,Number(v.stage)||0));const won=Array.isArray(v.state)&&v.state.every(x=>!x||!x.target&&!x.special);const passed=v.complete?max:current+(won?1:0);for(let i=1;i<=Math.min(passed,max);i++)add('blocks',n+':'+i);}
 const time=p.arcadeTime,hasArcadeReceipt=p.ledger.some(e=>e.type==='arcade-time'||e.type==='arcade-test-ad');
 // A cloud-only restore cannot safely infer the other device's remaining time.
 if(hasArcadeReceipt&&!time)throw Error('Open Griddi on the device that last held Arcade Time before migrating.');
 const ms=Number.isSafeInteger(time?.ms)&&time.ms>=0?Math.max(0,time.ms-(Number.isSafeInteger(time.started)&&time.started>0?Math.max(0,now-time.started):0)):0;
 return {record,arcadeMs:ms,stages:[...stages.values()]};
}
async function migrate(who,client,store,wallet){
 const run=async()=>{
  const {data:s,error:e}=await client.auth.getSession();
  if(e||s.session?.user?.id!==who.playerId||s.session.user.is_anonymous!==false||root.GridAccountBetaLocked||root.GridAccountPinnedPlayer!==who.playerId)throw Error('Account changed');
  const p=collect(store),op=root.crypto.randomUUID();
  const {data,error}=await client.rpc('gc_wallet_cutover',{p_player:who.playerId,p_record:p.record,p_arcade_ms:p.arcadeMs,p_stages:p.stages,p_operation:op});
  if(root.GridAccountBetaLocked||root.GridAccountPinnedPlayer!==who.playerId)throw Error('Account changed');
  if(error||!data?.activated||!data.enabled)throw Error(error?.message||'Wallet migration unavailable');
  wallet.adopt(data);store.setItem('griddi-server-wallet-cutover-v1','1');return data;
 };
 return root.navigator?.locks?root.navigator.locks.request('griddi-wallet-cutover:'+who.playerId,run):run();
}
root.GridBetaCutover=Object.freeze({collect,migrate});if(typeof module==='object'&&module.exports)module.exports=root.GridBetaCutover;
})(globalThis);
