/* Grid Club v0.9.10 · one device-local ledger shared by Dot Trails and Pipe Shift.
 * This is prototype game credit, never a paid or server-trusted currency. */
(function(root){
 'use strict';
 const KEY='gridclub-levels-progress-v1';
 const BACKUP='gridclub-levels-progress-v1-safety-copy';
 const levels=root.GridLevels;
 function valid(value){
   return !!value&&value.version===1&&value.completed&&typeof value.completed==='object'&&Array.isArray(value.ledger);
 }
 function parse(raw){try{const x=JSON.parse(raw||'null');return valid(x)?x:null;}catch(_){return null;}}
 function load(){
   let stored=null;
   try{stored=parse((globalThis.GridPlayerStorage||localStorage).getItem(KEY))||parse((globalThis.GridPlayerStorage||localStorage).getItem(BACKUP));}
   catch(_){/* Private-mode storage can be unavailable: never interrupt a win. */}
   return levels.normalize(stored||levels.initial());
 }
 function save(value){
   const json=JSON.stringify(levels.normalize(value));
   try{
     (globalThis.GridPlayerStorage||localStorage).setItem(KEY,json);
     if((globalThis.GridPlayerStorage||localStorage).getItem(KEY)!==json)return false;
     try{(globalThis.GridPlayerStorage||localStorage).setItem(BACKUP,json);}catch(_){}
     return true;
   }catch(_){return false;}
 }
 const serverMode=()=>!!root.GridPuzzleWalletSession;
 const weeklyMode=(day=new Date().toISOString().slice(0,10))=>day>=(root.GridAuthoritativeWalletSession?.state()?.weekly_reward?.starts_on||'2026-12-09');
 function balance(){if(serverMode())return root.GridPuzzleWalletSession.balance();try{return load().credits;}catch(_){return 0;}}
 function award(id,amount,type){
   if(typeof id==='string'&&/^club:(?:(?:dot|pipe|word):daily:|(?:zero|blocks)-daily-v1:)\d{4}-\d{2}-\d{2}$/.test(id)&&weeklyMode(id.slice(-10)))return {awarded:0,already:true,balance:balance()};
   if(serverMode())return {awarded:0,saveFailed:true,balance:balance()};
   if(typeof id!=='string'||!id.startsWith('club:')||!Number.isInteger(amount)||amount<=0||amount>60)
     return {awarded:0,saveFailed:true,balance:balance()};
   const record=load();
   if(record.ledger.some(x=>x.id===id))return {awarded:0,already:true,balance:record.credits};
   record.ledger.push({id,amount,type:type||'award',at:new Date().toISOString()});
   record.credits+=amount;
   if(!save(record))return {awarded:0,saveFailed:true,balance:balance()};
   return {awarded:amount,balance:record.credits};
 }
 function awardLevel(game,n){
   const amount=levels.levelReward(game,n);
   const ids={pipe:'club:pipe:v8:stage:'+n,word:'club:word-campaign-v1:'+n+':complete',zero:'club:zero-campaign-v1:'+n};
   if(!Number.isInteger(n)||n<1||n> (levels.REWARD_CURVES[game]?.length||0)||!Object.prototype.hasOwnProperty.call(ids,game))return {awarded:0,saveFailed:true,balance:balance()};
   if(amount===0)return {awarded:0,already:true,balance:balance()};
   return award(ids[game],amount,game+'-level-up');
 }
 function spend(amount,kind,attemptId){
   if(serverMode())return false;
   const record=load();
   if(!levels.spend(record,amount,kind,attemptId))return false;
   return save(record);
 }
 function pay(amount,kind,attemptId,ordinal){return serverMode()?root.GridPuzzleWalletSession.spend(amount,kind,attemptId,ordinal):spend(amount,kind,attemptId);}
 function verifyStage(game,id,proof){return serverMode()?root.GridPuzzleWalletSession.stage(game,String(id),proof):{reward:0,local:true};}
 function verifiedDaily(game,day){return serverMode()?root.GridPuzzleWalletSession.daily(game,day):{reward:0,local:true};}
 const prototypeArcade=(function arcadeMethods(load,save){
  'use strict';
  // Explicitly local prototype policy, never an authorisation for paid currency.
  const costs=Object.freeze({'starting-grid':20});
  const supported=game=>Object.prototype.hasOwnProperty.call(costs,game);
  function quote(game){
    if(!supported(game))return null;
    const r=load(),free=!r.ledger.some(e=>e.type==='arcade-entry'&&e.gameId===game);
    return {balance:r.credits,cost:free?0:costs[game],free};
  }
  function enter(game,attemptId){
    if(!supported(game)||typeof attemptId!=='string'||!/^[a-zA-Z0-9-]{8,100}$/.test(attemptId))return {ok:false,reason:'invalid'};
    const r=load(),id='arcade-entry:'+game+':'+attemptId;
    const existing=r.ledger.find(e=>e.id===id);
    if(existing)return {ok:true,already:true,cost:-existing.amount,balance:r.credits};
    const free=!r.ledger.some(e=>e.type==='arcade-entry'&&e.gameId===game);
    const cost=free?0:costs[game];
    if(r.credits<cost)return {ok:false,reason:'insufficient',balance:r.credits,cost};
    r.ledger.push({id,amount:cost===0?0:-cost,type:'arcade-entry',gameId:game,attemptId,at:new Date().toISOString()});
    r.credits-=cost;
    if(!save(r))return {ok:false,reason:'storage',balance:load().credits};
    return {ok:true,cost,balance:r.credits};
  }
  const carPrices=Object.freeze({sport:40,gt:70,formula:100});
  function ownsCar(car){return car==='club'||(Object.prototype.hasOwnProperty.call(carPrices,car)&&load().ledger.some(e=>e.id==='arcade-unlock:starting-grid:'+car));}
  function unlockCar(car){
    if(!Object.prototype.hasOwnProperty.call(carPrices,car))return {ok:false,reason:'invalid'};
    const r=load(),id='arcade-unlock:starting-grid:'+car,cost=carPrices[car];
    if(r.ledger.some(e=>e.id===id))return {ok:true,already:true,balance:r.credits};
    if(r.credits<cost)return {ok:false,reason:'insufficient',balance:r.credits};
    r.ledger.push({id,amount:-cost,type:'arcade-unlock',gameId:'starting-grid',carId:car,at:new Date().toISOString()});
    r.credits-=cost;
    if(!save(r))return {ok:false,reason:'storage',balance:load().credits};
    return {ok:true,balance:r.credits};
  }
  return Object.freeze({quote,enter,ownsCar,unlockCar});
})(load,save);
 // Beta Arcade time is stored in the same player ledger snapshot as its debit.
 // Never use this local adapter for real-money credits or verified ad rewards.
 const arcadeTime=(function(){
  const tiers=Object.freeze({5:20,15:50,30:90});
  const now=()=>Date.now();
  function state(r){const v=r.arcadeTime||{},ms=Number.isSafeInteger(v.ms)&&v.ms>=0?v.ms:0;return {ms,capacity:Number.isSafeInteger(v.capacity)&&v.capacity>=ms&&v.capacity>0?v.capacity:Math.max(300000,Math.ceil(ms/300000)*300000),started:Number.isSafeInteger(v.started)&&v.started>0?v.started:0,owner:typeof v.owner==='string'?v.owner:''};}
  function remaining(v,t=now()){return Math.max(0,v.ms-(v.started?Math.max(0,t-v.started):0));}
  function read(){return remaining(state(load()));}
  function convert(minutes,id){
   const cost=Number.isInteger(minutes)&&Object.prototype.hasOwnProperty.call(tiers,minutes)?tiers[minutes]:0;if(!cost||!/^[-a-zA-Z0-9]{8,100}$/.test(id||''))return {ok:false,reason:'invalid'};
   const r=load(),key='arcade-time:'+id;
   if(r.ledger.some(e=>e.id===key))return {ok:true,already:true};
   if(r.credits<cost)return {ok:false,reason:'insufficient'};
   const v=state(r),t=now(),ms=remaining(v,t)+minutes*60000;
   if(!Number.isSafeInteger(ms))return {ok:false,reason:'invalid'};
   r.arcadeTime={ms,capacity:ms,started:v.started?t:0,owner:v.owner};
   r.ledger.push({id:key,amount:-cost,type:'arcade-time',minutes,at:new Date(t).toISOString()});r.credits-=cost;
   return save(r)?{ok:true}:{ok:false,reason:'storage'};
  }
  // Local beta reward only; never use for production adverts.
  function grantTestAd(id){
   if(!/^[-a-zA-Z0-9]{8,100}$/.test(id||''))return {ok:false,reason:'invalid'};
   const r=load(),key='arcade-ad:'+id;
   if(r.ledger.some(e=>e.id===key))return {ok:true,already:true};
   const v=state(r),t=now(),left=remaining(v,t),ms=left+300000;
   if(!Number.isSafeInteger(ms))return {ok:false,reason:'invalid'};
   r.arcadeTime={ms,capacity:ms,started:v.started?t:0,owner:v.owner};
   r.ledger.push({id:key,amount:0,type:'arcade-test-ad',minutes:5,at:new Date(t).toISOString()});
   return save(r)?{ok:true}:{ok:false,reason:'storage'};
  }
  function indicator(ms=read()){
   return {fraction:Math.max(0,Math.min(1,ms/Math.max(ms,state(load()).capacity,1))),tone:ms<=15000?'red':ms<60000?'amber':'green'};
  }
  function begin(owner){
   if(typeof owner!=='string'||!owner)return false;
   const r=load(),v=state(r),t=now(),ms=remaining(v,t);
   if(v.started&&v.owner===owner)return true;
   if(ms<60000||v.started&&v.owner&&v.owner!==owner&&ms>0)return false;
   r.arcadeTime={ms,capacity:v.capacity,started:t,owner};
   return save(r);
  }
  function canPlay(owner){const v=state(load());return !!owner&&v.owner===owner&&v.started>0;}
  function stop(owner){
   const r=load(),v=state(r);
   if(!owner||v.owner!==owner)return true;
   r.arcadeTime={ms:remaining(v),capacity:v.capacity,started:0,owner:''};return save(r);
  }
  function pause(owner){const r=load(),v=state(r);if(v.owner!==owner)return false;r.arcadeTime={ms:remaining(v),capacity:v.capacity,started:0,owner};return save(r);}
  function resume(owner){const r=load(),v=state(r);if(!owner||v.owner!==owner)return false;if(v.started)return true;r.arcadeTime={ms:v.ms,capacity:v.capacity,started:now(),owner};return save(r);}
  function format(ms=read()){const n=ms<60000?Math.min(59,Math.ceil(Math.max(0,ms)/1000)):Math.ceil(ms/1000);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}
  return Object.freeze({tiers,read,convert,grantTestAd,indicator,begin,canPlay,stop,pause,resume,format});
 })();
 function levelRewardsEarned(game){const prefixes={dot:'stage:',pipe:'club:pipe:v8:stage:',word:'club:word-campaign-v1:',zero:'club:zero-campaign-v1:',blocks:'club:blocks-level-v1:',wordsdown:'club:wordsdown-level-v1:'};const prefix=prefixes[game];if(!prefix)return 0;return load().ledger.filter(e=>e.id?.startsWith(prefix)&&Number(e.amount)>0).reduce((sum,e)=>sum+Number(e.amount),0)+(serverMode()?Number(root.GridAuthoritativeWalletSession?.state()?.campaign_earned?.[game])||0:0);}
 function rewardReceipt(id){return Math.max(0,Number(load().ledger.find(e=>e.id===id)?.amount)||0);}
 root.GridClubCredits=Object.freeze({balance,award,awardLevel,weeklyMode,spend,pay,serverMode,verifyStage,verifiedDaily,prototypeArcade,arcadeTime,levelRewardsEarned,rewardReceipt});
})(globalThis);
