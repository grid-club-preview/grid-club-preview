/* Fixed per-page player namespace. Never silently fall back to another player's data. */
(function(root){
'use strict';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function create(storage,project,player){
  if(!storage||typeof project!=='string'||!project||!UUID.test(player))throw Error('Player storage configuration invalid');
  const prefix='griddi:player:v1:'+encodeURIComponent(project)+':'+player.toLowerCase()+':';
  const key=k=>{if(typeof k!=='string'||!(/^(gridclub-|griddi-)/.test(k)))throw Error('Unexpected game storage key');return prefix+k;};
  return Object.freeze({
    databaseName:k=>key(k),hasSavedData(){for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k?.startsWith(prefix)&&storage.getItem(k))return true;}return false;},getItem:k=>storage.getItem(key(k)),setItem:(k,v)=>storage.setItem(key(k),v),removeItem:k=>storage.removeItem(key(k)),
    clearPlayer(){for(let i=storage.length-1;i>=0;i--){const k=storage.key(i);if(k?.startsWith(prefix))storage.removeItem(k);}}
  });
}
root.GridPlayerStorageFactory=Object.freeze({create});
if(typeof module==='object'&&module.exports)module.exports=root.GridPlayerStorageFactory;
})(globalThis);
