/* Preview-only device migration. Never copies a registered account's data or imports a secure balance. */
(function(root){
'use strict';
const PROJECT='https://cpzwyqcuaqtfonlhubrx.supabase.co';
const AUTH='sb-cpzwyqcuaqtfonlhubrx-auth-token';
const MARK='griddi-preview-save-migration-v1';
const VERIFIED='griddi-preview-last-verified-v1';
const SEEN='griddi-beta-registered-before:'+PROJECT;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KEYS=new Set(['gridclub-levels-progress-v1','gridclub-levels-progress-v1-safety-copy','gridclub-stats-v1','gridclub-progress-v04a','gridclub-dottrails-size','gridclub-dottrails-show-numbers','gridclub-dottrails-prompt-seen-v1','gridclub-pipeshift-progress-v1','gridclub-pipeshift-progress-v1-v08-backup','gridclub-word-rescue-alpha-v1','gridclub-word-rescue-records-v1','gridclub-word-rescue-rules-v1','gridclub-word-rescue-scores-v1','gridclub-word-rescue-ranking-status-v1','gridclub-word-rescue-campaign-v1','gridclub-word-rescue-daily-v1','gridclub-word-rescue-win-messages-v1','gridclub-word-rescue-loss-messages-v1','gridclub-gridzero-v1','gridclub-zero-down-intro-v1','gridclub-zero-daily-v1','gridclub-zero-campaign-v1','griddi-blocks-out-prototype-v8','griddi-blocks-out-prototype-v7','gridclub-performance-v1','griddi-prototype-arcade-entry']);
const allowed=k=>KEYS.has(k)||/^gridclub-ranked-events-v1:[A-Za-z0-9:_-]+$/.test(k)||/^gridclub-dottrails-daily-v04a-\d{4}-\d{2}-\d{2}-11$/.test(k)||/^griddi-starting-grid-best-[A-Za-z0-9:_.-]+$/.test(k);
function parse(v){try{return JSON.parse(v||'null');}catch(_){return null;}}
function sessionUser(storage){const s=parse(storage.getItem(AUTH));return s?.user&&UUID.test(s.user.id)?s.user:null;}
function assertActive(storage,id){if(sessionUser(storage)?.id!==id)throw Error('Player changed during save migration. Please reload.');}
function remember(storage,who){
 assertActive(storage,who.playerId);
 storage.setItem(VERIFIED,JSON.stringify({playerId:who.playerId,kind:who.kind}));
 if(who.kind==='account')storage.setItem(SEEN,'1');
}
function offlineIdentity(storage){
 const user=sessionUser(storage),last=parse(storage.getItem(VERIFIED)),mark=parse(storage.getItem(MARK));
 if(user&&last?.playerId===user.id&&last.kind===(user.is_anonymous===false?'account':'guest')&&(!mark||mark.done))
   return {...last,offline:true};
 if(!last&&!mark&&!storage.getItem(SEEN)&&(!user||user.is_anonymous===true))
   return {kind:'guest',playerId:null,legacy:true,offline:true};
 return null;
}
function legacyStorage(storage){const key=k=>{if(!allowed(k)&&k!=='gridclub-level-mirror-v1')throw Error('Unknown legacy game key');return k;};return Object.freeze({databaseName:key,getItem:k=>storage.getItem(key(k)),setItem:(k,v)=>storage.setItem(key(k),v),removeItem:k=>storage.removeItem(key(k)),hasSavedData:()=>true});}
function validLevel(x){return x?.version===1&&x.completed&&typeof x.completed==='object'&&!Array.isArray(x.completed)&&Array.isArray(x.ledger);}
async function oldMirror(idb){
 if(!idb)return null;
 return new Promise((resolve,reject)=>{
   let req,done=false;const stop=(err,value)=>{if(done)return;done=true;clearTimeout(timer);err?reject(err):resolve(value);};
   const timer=setTimeout(()=>stop(Error('Save backup is busy. Close other Griddi tabs and retry.')),4000);
   try{
     req=idb.open('gridclub-level-mirror-v1',1);
     req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('backups'))req.result.createObjectStore('backups');};
     req.onblocked=()=>stop(Error('Save backup is busy. Close other Griddi tabs and retry.'));
     req.onerror=()=>stop(Error('Could not read old save backup. Retry to preserve your progress.'));
     req.onsuccess=()=>{
       const db=req.result;
       if(done||!db.objectStoreNames.contains('backups')){db.close();stop(null,null);return;}
       const read=db.transaction('backups','readonly').objectStore('backups').get('levels');
       read.onsuccess=()=>{db.close();stop(null,read.result);};
       read.onerror=()=>{db.close();stop(Error('Could not read old save backup.'));};
     };
   }catch(e){stop(e);}
 });
}
async function migrate({storage,who,scope,readMirror=()=>oldMirror(root.indexedDB),locks=root.navigator?.locks}){
 async function work(){
   assertActive(storage,who.playerId);
   let marker=parse(storage.getItem(MARK));
   if(marker?.done)return {migrated:false,owner:marker.playerId};
   if(marker&&marker.playerId!==who.playerId)throw Error('A different player owns the pending legacy save migration. No data moved.');
   if(who.kind!=='guest'||(!marker&&storage.getItem(SEEN))){
     if(!marker)storage.setItem(MARK,JSON.stringify({done:true,playerId:null,skipped:true}));
     return {migrated:false};
   }
   if(!marker){
     marker={playerId:who.playerId,done:false};
     storage.setItem(MARK,JSON.stringify(marker));
   }
   const verify=()=>{
     assertActive(storage,who.playerId);
     if(parse(storage.getItem(MARK))?.playerId!==who.playerId)throw Error('Save migration owner changed. Reload Griddi.');
   };
   const keys=[];
   for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k&&allowed(k))keys.push(k);}
   for(const k of keys){verify();const v=storage.getItem(k);if(v!==null&&scope.getItem(k)===null)scope.setItem(k,v);}
   if(!validLevel(parse(scope.getItem('gridclub-levels-progress-v1')))&&!validLevel(parse(scope.getItem('gridclub-levels-progress-v1-safety-copy')))){
     const backup=await readMirror();verify();
     if(validLevel(backup)){const v=JSON.stringify(backup);scope.setItem('gridclub-levels-progress-v1',v);scope.setItem('gridclub-levels-progress-v1-safety-copy',v);}
   }
   verify();storage.setItem(MARK,JSON.stringify({playerId:who.playerId,done:true}));
   return {migrated:true,owner:who.playerId};
 }
 return locks?.request?locks.request('griddi-preview-migration',work):work();
}
root.GridPreviewMigration=Object.freeze({AUTH,MARK,VERIFIED,allowed,remember,offlineIdentity,legacyStorage,migrate});
if(typeof module==='object'&&module.exports)module.exports=root.GridPreviewMigration;
})(globalThis);
