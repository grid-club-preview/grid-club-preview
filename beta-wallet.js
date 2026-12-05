/* Account-linked beta ledger sync. NEVER authorizes paid or Friends Challenge spending.
 * The trusted wallet is separate; local receipts are not proof of legitimate awards. */
(function(root){
'use strict';
const KEY='gridclub-levels-progress-v1',BACKUP=KEY+'-safety-copy';
const empty=()=>({version:1,ledger:[],completed:{},best:{},spend:{},firstAttemptFailed:{}});
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
function parse(raw){try{const r=JSON.parse(raw||'null');return r?.version===1&&Array.isArray(r.ledger)&&obj(r.completed)?r:null;}catch(_){return null;}}
function stable(x){if(Array.isArray(x))return '['+x.map(stable).join(',')+']';if(obj(x))return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}';return JSON.stringify(x);}
function snapshot(r){return {version:1,ledger:r.ledger,completed:r.completed||{},best:r.best||{},spend:r.spend||{},firstAttemptFailed:r.firstAttemptFailed||{}};}
function merge(remote,local){
 const p=remote.progress||{},old=local||empty();
 const merged={...old,version:1,ledger:remote.ledger,credits:remote.balance,completed:{...p.completed,...old.completed},best:{...p.best,...old.best},firstAttemptFailed:{...p.firstAttemptFailed,...old.firstAttemptFailed},spend:{...p.spend,...old.spend}};
 for(const [k,v] of Object.entries(p.best||{})){const cur=old.best?.[k];if(!cur||Number(v.elapsedMs)<Number(cur.elapsedMs))merged.best[k]=v;}
 for(const [k,v] of Object.entries(p.spend||{})){const cur=old.spend?.[k]||{};merged.spend[k]={...v,...cur};for(const [kind,count] of Object.entries(v))merged.spend[k][kind]=Math.max(Number(count)||0,Number(cur[kind])||0);}
 // Arcade time belongs to the device where credits were converted. Never restore it remotely.
 if(!local)delete merged.arcadeTime;
 return merged;
}
function attach(who,client,store){
 if(who.kind!=='account'||!client||!store||!who.playerId)return null;
 let stopped=false,conflict=false,ready=false,timer=null,running=null,dirty=false,profileReady=false,lastSent=null;
 const current=()=>!stopped&&!root.GridAccountBetaLocked&&root.GridAccountPinnedPlayer===who.playerId;
 const show=(s)=>{if(!current())return;const n=root.document?.getElementById('gcWalletSyncStatus');if(n){n.textContent=s;n.hidden=false;}};
 const read=()=>parse(store.getItem(KEY))||parse(store.getItem(BACKUP));
 async function sessionCheck(){if(!current())throw Error('Account changed');const {data,error}=await client.auth.getSession();if(error||data.session?.user?.id!==who.playerId||data.session.user.is_anonymous!==false)throw Error('Account changed');}
 async function rpc(record){
  await sessionCheck();
  if(!profileReady){const p=await client.rpc('gc_public_profile',{p_expected_player:who.playerId});if(p.error)throw p.error;profileReady=true;}
  await sessionCheck();
  const response=await client.rpc('gc_beta_wallet',{p_player:who.playerId,p_action:record?'sync':'get',...(record?{p_record:snapshot(record)}:{})});
  if(response.error)throw response.error;if(!current())throw Error('Account changed');return response.data;
 }
 function restore(remote,before){
  const latest=read();if(stable(latest)!==stable(before))return false;
  if(!Array.isArray(remote.ledger)||!Number.isSafeInteger(remote.balance)||remote.balance<0||remote.ledger.reduce((n,e)=>n+Number(e.amount),0)!==remote.balance)return false;
  const next=JSON.stringify(merge(remote,before));
  store.setItem(KEY,next);if(store.getItem(KEY)!==next)throw Error('Could not restore beta wallet');
  try{store.setItem(BACKUP,next);}catch(_){}
  return true;
 }
 function report(remote){if(remote.status==='not_imported')show('Beta credits are saved on this device.');else show('Beta cloud wallet synced · ◉ '+remote.balance);}
 async function initialize(){
  const before=read();
  let timeout,expired=false;
  try{
   const result=await Promise.race([rpc(before),new Promise((_,reject)=>{timeout=root.setTimeout(()=>{expired=true;reject(Error('Wallet sync timed out'));},2500);})]);
   if(expired||!current())return;
   if(result.status==='conflict'){conflict=true;show('Credit histories differ. Both copies are preserved; cloud sync paused.');return;}
   if(result.status==='remote_ahead'||(!before&&result.status==='current')){
    if(!restore(result,before)){show('Cloud wallet available. Reload to reconcile safely.');return;}
   }
   lastSent=stable(snapshot(read()||empty()));report(result);
  }catch(_){show('Beta credits saved locally · cloud sync unavailable.');}
  finally{root.clearTimeout(timeout);ready=true;}
 }
 async function flush(){
  if(!ready||!current()||conflict||root.navigator?.onLine===false)return;
  if(running){dirty=true;return running;}
  const before=read();if(!before)return;
  const key=stable(snapshot(before));if(key===lastSent)return;
  dirty=false;
  running=(async()=>{
   try{const result=await rpc(before);if(!current())return;
    if(result.status==='conflict'){conflict=true;show('Credit histories differ. Both copies are preserved; cloud sync paused.');}
    else if(result.status==='remote_ahead'){conflict=true;show('Cloud wallet is newer. Reload to reconcile safely.');}
    else{lastSent=key;report(result);}
   }catch(_){show('Beta credits saved locally · cloud sync pending.');}
  })();
  try{await running;}finally{running=null;if(dirty&&!conflict)schedule();}
 }
 function schedule(){if(!current()||conflict)return;root.clearTimeout(timer);timer=root.setTimeout(()=>void flush(),500);}
 const wrapped=Object.freeze({...store,setItem(k,v){store.setItem(k,v);if(k===KEY||k===BACKUP)schedule();}});
 root.addEventListener('online',()=>void flush());
 root.addEventListener('pagehide',()=>{if(!current())return;root.clearTimeout(timer);void flush();});
 root.document?.addEventListener('visibilitychange',()=>{if(!root.document.hidden)void flush();});
 return Object.freeze({store:wrapped,initialize,flush,stop(){stopped=true;root.clearTimeout(timer);}});
}
root.GridBetaWallet=Object.freeze({attach,parse,stable,snapshot,merge});
if(typeof module==='object'&&module.exports)module.exports=root.GridBetaWallet;
})(globalThis);
