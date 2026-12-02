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
 function balance(){try{return load().credits;}catch(_){return 0;}}
 function award(id,amount,type){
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
   const ids={pipe:'club:pipe:v8:stage:'+n,word:'club:word-campaign-v1:'+n+':complete',zero:'club:zero-campaign-v1:'+n,blocks:'club:blocks-out:level:'+n};
   if(!amount||!Object.prototype.hasOwnProperty.call(ids,game))return {awarded:0,saveFailed:true,balance:balance()};
   return award(ids[game],amount,game+'-level-up');
 }
 function spend(amount,kind,attemptId){
   const record=load();
   if(!levels.spend(record,amount,kind,attemptId))return false;
   return save(record);
 }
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
 // Temporary tester remediation only; never import into the server wallet.
 // Caller must have checked the active identity and server-returned unique alias.
 function restorePreviewAdjustment(who,profile){
   if(root.GRIDDI_ACCOUNT_BETA_CONFIG?.mode!=='preview'||who?.kind!=='account'||typeof who.playerId!=='string'||!/^336d73ac-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(who.playerId)||root.GridAccountPinnedPlayer!==who.playerId||root.GridAccountBetaLocked||!root.GridPlayerStorage||profile?.username!=='TealMushroom')return {applied:false,balance:balance()};
   const id='club:beta-adjustment:2026-12-02:01';
   const record=load();
   if(record.ledger.some(e=>e.id===id))return {applied:false,balance:record.credits};
   record.ledger.push({id,amount:70,type:'beta-adjustment',at:new Date().toISOString()});
   record.credits+=70;
   if(!save(record))return {applied:false,saveFailed:true,balance:balance()};
   return {applied:true,balance:balance()};
 }
 root.GridClubCredits=Object.freeze({balance,award,awardLevel,spend,prototypeArcade,restorePreviewAdjustment});
})(globalThis);
