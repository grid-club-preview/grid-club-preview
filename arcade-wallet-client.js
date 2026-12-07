/* Server-owned Arcade wallet adapter. Only selected for explicitly activated accounts. */
(function(root){
'use strict';
const tiers=Object.freeze({5:20,15:50,30:90});
function create(who,client,wallet,opts={}){
 if(!wallet?.enabled())return null;
 const now=opts.now||(()=>Date.now()), interval=opts.interval||root.setInterval.bind(root), clear=opts.clear||root.clearInterval.bind(root);
 let data=wallet.state(),sample=now(),active=null,deadline=0,epoch=0,timer=null,closed=false,queue=Promise.resolve(),capacity=Math.max(300000,data.arcade_ms||0);
 const current=()=>!closed&&!root.GridAccountBetaLocked&&root.GridAccountPinnedPlayer===who.playerId;
 function accept(d,started=now()){
  if(!d||!Number.isFinite(Number(d.arcade_ms)))throw Error('Invalid Arcade entitlement');
  data=d;sample=started;
  if(active&&d.arcade_lease_owner===active){const left=Date.parse(d.arcade_lease_until)-Date.parse(d.server_now);deadline=sample+Math.max(0,Math.min(15000,Number.isFinite(left)?left:0));}
  else deadline=0;
  capacity=Math.max(capacity,Number(d.arcade_ms)||0);return d;
 }
 function serial(fn){const task=queue.then(()=>{if(!current())throw Error('Account changed');return fn();});queue=task.catch(()=>{});return task;}
 async function rpc(action,args={}){
  const started=now();const {data:s,error:e}=await client.auth.getSession();if(e||!current()||s.session?.user?.id!==who.playerId||(s.session.user.is_anonymous===true)!==(who.kind==='guest'))throw Error('Account changed');
  const {data:d,error}=await client.rpc('gc_arcade_wallet',{p_player:who.playerId,p_action:action,p_args:args});
  if(!current())throw Error('Account changed');if(error)throw Error(error.message||'Arcade unavailable');return accept(d,started);
 }
 function read(){const ms=Number(data?.arcade_ms)||0;return Math.max(0,ms-(active&&data.arcade_lease_owner===active?Math.max(0,Math.min(now(),deadline)-sample):0));}
 function canPlay(owner){return current()&&active===owner&&data.arcade_lease_owner===owner&&now()<deadline&&data.arcade_game_owner===owner;}
 function cancelTimer(){if(timer!==null){clear(timer);timer=null;}}
 function heartbeat(owner,k){return serial(async()=>{if(k!==epoch||active!==owner)return false;try{const d=await rpc('game_heartbeat',{owner});if(k!==epoch||!d.ok){if(k===epoch){active=null;cancelTimer();}return false;}return true;}catch(_){return false;}});}
 async function begin(owner,resuming=false){
  if(!current())return false;
  const k=++epoch;cancelTimer();active=owner;deadline=0;
  try{return await serial(async()=>{if(k!==epoch)return false;const d=await rpc(resuming?'game_resume':'game_begin',{owner});if(k!==epoch){await rpc('game_stop',{owner});return false;}if(!d.ok){active=null;return false;}timer=interval(()=>{void heartbeat(owner,k).catch(()=>{});},5000);return canPlay(owner);});}catch(_){if(k===epoch){active=null;cancelTimer();}return false;}
 }
 async function endLease(owner,pause=false){
  if(!owner)return true;
  if(active===owner){const ms=read();++epoch;cancelTimer();active=null;deadline=0;data={...data,arcade_ms:ms};sample=now();}
  try{const d=await serial(()=>rpc(pause?'game_pause':'game_stop',{owner}));return d.ok===true;}catch(_){return false;}
 }
 const stop=owner=>endLease(owner);
 const pause=owner=>endLease(owner,true);
 const resume=owner=>begin(owner,true);
 const welcomeAvailable=()=>current()&&data?.arcade_welcome_available===true;
 const claimWelcome=()=>serial(async()=>{const result=await rpc('welcome_claim');if(result.ok&&!result.already)capacity=Math.max(60000,Number(result.arcade_ms)||0);return result;});
 async function profile(){return serial(()=>rpc('profile'));}
 async function convert(minutes,id){
  if(!Object.hasOwn(tiers,minutes))return {ok:false,reason:'invalid'};
  try{const result=await serial(async()=>accept(await wallet.spend('arcade:'+minutes,id)));capacity=Math.max(300000,Number(result.arcade_ms)||0);return result;}
  catch(e){return {ok:false,reason:/Insufficient/.test(e.message)?'insufficient':'server'};}
 }
 async function unlockCar(car,id){
  if(!['sport','gt','formula'].includes(car))return {ok:false,reason:'invalid'};
  try{return await serial(async()=>accept(await wallet.spend('car:'+car,id)));}catch(e){return {ok:false,reason:/Insufficient/.test(e.message)?'insufficient':'server'};}
 }
 const adStart=id=>serial(()=>rpc('ad_start',{id}));
 const adFinish=id=>serial(()=>rpc('ad_finish',{id}));
 const adCancel=id=>serial(()=>rpc('ad_cancel',{id}));
 function indicator(ms=read()){return {fraction:Math.max(0,Math.min(1,ms/Math.max(capacity,ms,1))),tone:ms<=15000?'red':ms<60000?'amber':'green'};}
 function format(ms=read()){const n=ms<60000?Math.min(59,Math.ceil(Math.max(0,ms)/1000)):Math.ceil(ms/1000);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}
 const balance=()=>Math.max(0,Number(data?.available)||0);
 const ownsCar=car=>car==='club'||!!data?.cars?.includes('car:'+car);
 return Object.freeze({server:true,tiers,read,indicator,format,begin,stop,pause,resume,canPlay,profile,welcomeAvailable,claimWelcome,convert,unlockCar,ownsCar,balance,quote:()=>({balance:balance()}),adStart,adFinish,adCancel,adsEnabled:()=>data.beta_ads_enabled===true,dispose(){closed=true;++epoch;cancelTimer();active=null;deadline=0;}});
}
root.GridArcadeWallet=Object.freeze({create});
if(typeof module==='object'&&module.exports)module.exports=root.GridArcadeWallet;
})(globalThis);
