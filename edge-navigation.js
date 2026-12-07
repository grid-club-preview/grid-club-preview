/* Grid Club v0.9.41 · one left-edge Back gesture for every game. */
(function(root,doc){
'use strict';
const $=id=>doc.getElementById(id);
const visible=id=>{const el=$(id);return !!el&&!el.hidden&&!el.closest('[hidden]');};
const gameBack=(id,fn)=>()=>{if(!root.GridClubDailyJourney?.backToHub?.(id))fn?.();};
const current=()=>{
 if(doc.querySelector?.('dialog[open]'))return null;
 if(doc.body?.classList.contains('arcadeHome'))return doc.body.classList.contains('beta-gated')?null:['arcade-home',root.GridArcadeHomeBack];
 // Gameplay is deliberately excluded: the explicit Back button remains available.
 const playing=[['wordsDownScreen','wdPlay'],['blocksOutScreen','boPlay'],['gridZeroScreen','gzPlay'],['gridZeroScreen','gzCampaign','gzcPlay'],['gridZeroScreen','gzDaily','gzdPlay'],['wordRescueScreen','wrPlay'],['pipeShiftScreen','pipe-game'],['gameScreen']];
 if(playing.some(ids=>ids.every(visible)))return null;
 if(visible('home'))return null;
 if(visible('gcDailyHub'))return ['daily-hub',root.GridClubDailyJourney?.closeHub];
 if(visible('wordsDownScreen'))return [visible('wdResult')?'words-down-result':'words-down-menu',gameBack('wordsDown',root.WordsDownApp?.back)];
 if(visible('blocksOutScreen'))return [visible('boPicker')?'blocks-out-select':visible('boDaily')?'blocks-out-daily':visible('boLevels')?'blocks-out-levels':visible('boStats')?'blocks-out-stats':'blocks-out-menu',gameBack('blocksOut',root.BlocksOutApp?.back)];
 if(visible('gridZeroScreen'))return [visible('gzDifficultyPicker')?'grid-zero-select':visible('gzDaily')?'grid-zero-daily':visible('gzCampaign')?'grid-zero-campaign':visible('gzLeaderboard')?'grid-zero-board':visible('gzStatsPanel')?'grid-zero-stats':'grid-zero-menu',gameBack('zeroDown',root.GridZeroApp?.back)];
 if(visible('wordRescueScreen')){
   if(visible('wrRules'))return null;
   return visible('wrFreePicker')?['word-select',gameBack('wordRescue',root.WordRescueApp?.back)]:visible('wrPlay')?['word-play',gameBack('wordRescue',root.WordRescueApp?.back)]:visible('wrLeaderboard')?['word-leaderboard',gameBack('wordRescue',root.WordRescueApp?.back)]:visible('wrStats')?['word-stats',gameBack('wordRescue',root.WordRescueApp?.back)]:visible('wrCampaign')?['word-campaign',gameBack('wordRescue',root.WordRescueApp?.back)]:visible('wrDaily')?['word-daily',gameBack('wordRescue',root.WordRescueApp?.back)]:visible('wrMenu')?['word-menu',gameBack('wordRescue',root.WordRescueApp?.back)]:null;
 }
 if(visible('pipeShiftScreen')){
   for(const id of ['pipe-game','pipe-menu','pipe-random','pipe-stages','pipe-levels','pipe-stats','pipe-daily'])
     if(visible(id))return [id,gameBack('pipeShift',root.PipeShiftApp?.back)];
   return null;
 }
 if(visible('pauseLayer')||visible('timeUpLayer'))return null;
 for(const id of ['dotDailyCompleteLayer','gameScreen','statsScreen','dotDailyScreen','randomScreen','levelsScreen','difficultyScreen'])
   if(visible(id))return [id,gameBack('dotTrails',root.GridDotTrailsApp?.back)];
 return null;
};
let touch=null,pointer=null;
// Native iOS Back can bypass DOM edge gestures. Arm a same-document
// entry when opening a puzzle so Back does not revisit the Arcade.
const deck=$('home'),history=root.history,guardKey='griddiPuzzleBack';
 root.GridClubDailyJourney?.mountHub?.();
let customBack=null;
const roots={freeStart:['difficultyScreen','randomScreen','gameScreen','dotDailyScreen','levelsScreen','statsScreen'],pipeShiftEntry:['pipeShiftScreen'],wrEntry:['wordRescueScreen'],gzEntry:['gridZeroScreen'],boEntry:['blocksOutScreen'],wdEntry:['wordsDownScreen']};
const allRoots=Object.values(roots).flat();
if(deck)for(const [id,owned] of Object.entries(roots)){const tile=$(id),open=tile?.onclick;if(typeof open!=='function')continue;tile.onclick=function(ev){root.GridClubDailyJourney?.clearHubOrigin?.();customBack=null;touch=pointer=null;const apps=[['difficultyScreen',root.GridDotTrailsApp],['pipeShiftScreen',root.PipeShiftApp],['wordRescueScreen',root.WordRescueApp],['gridZeroScreen',root.GridZeroApp],['blocksOutScreen',root.BlocksOutApp],['wordsDownScreen',root.WordsDownApp]];for(const [screen,app] of apps){const group=screen==='difficultyScreen'?roots.freeStart:[screen];if(!owned.includes(screen)&&group.some(visible))app?.home?.();}for(const screen of allRoots)if(!owned.includes(screen)&&$(screen))$(screen).hidden=true;open.call(this,ev);root.scrollTo?.(0,0);};}
function gameOpen(){return !!deck&&deck.hidden;}
function arm(){
 if(!history?.pushState||!gameOpen()||history.state?.[guardKey])return;
 try{history.pushState({...history.state,[guardKey]:true},'');}catch(_){}
}
if(deck&&history?.pushState&&root.addEventListener){
 doc.addEventListener('click',arm);
 if(root.MutationObserver)new root.MutationObserver(arm).observe(deck,{attributes:true,attributeFilter:['hidden']});
 root.addEventListener('popstate',()=>{
   touch=pointer=null;
   if(!gameOpen())return;
   const route=current();
   const duplicate=customBack&&Date.now()-customBack.at<500&&customBack.after===route?.[0];customBack=null;
   if(!duplicate){
     const modal=doc.querySelector?.('dialog[open]');
     if(modal){const cancel=new Event('cancel',{cancelable:true});if(modal.dispatchEvent(cancel)&&modal.open)modal.close();}
     else if(route&&typeof route[1]==='function')route[1]();
   }
   arm();
 });
 arm();
}
function start(target,x,y,id){
 const route=current();
 if(!route||typeof route[1]!=='function'||x>20||x<0)return null;
 if(target?.closest?.('input,select,textarea,.controls,.pipeControls,#pipeExtraTime,#wrDock,#wrResult,#wrRules,#gzBoard,#gzTray,#boBoard,.boBoardWrap'))return null;
 if(target?.closest?.('#board,.boardWrap,#pipeBoard,.pipeBoardHolder,button,[role=button],a,dialog'))return null;
 return {id,x,y,route:route[0]};
}
function move(g,x,y,ev){
 if(!g)return null;
 const dx=x-g.x,dy=y-g.y;
 if((Math.abs(dy)>30&&Math.abs(dy)>Math.abs(dx)*.45)||dx< -30)return null;
 if(dx>22&&dx>Math.abs(dy)*1.5&&ev.cancelable)ev.preventDefault();
 return g;
}
function finish(g,x,y,ev){
 if(!g)return;
 const dx=x-g.x,dy=y-g.y,route=current();
 if(!route||route[0]!==g.route||dx<95||Math.abs(dy)>=40||dx<=Math.abs(dy)*2.2)return;
 // A single physical swipe may produce both Touch and Pointer events.
 // Clear both recognisers before navigation, so we never go back twice.
 touch=pointer=null;
 if(ev.cancelable)ev.preventDefault();
 route[1]();
 customBack={at:Date.now(),after:current()?.[0]};
}
doc.addEventListener('touchstart',ev=>{
 if(ev.touches.length!==1){touch=pointer=null;return;}
 const t=ev.touches[0];touch=start(ev.target,t.clientX,t.clientY,t.identifier);
},{capture:true,passive:true});
doc.addEventListener('touchmove',ev=>{
 if(ev.touches.length!==1){touch=pointer=null;return;}
 if(!touch)return;
 const t=ev.touches[0];if(t.identifier!==touch.id){touch=pointer=null;return;}
 touch=move(touch,t.clientX,t.clientY,ev);if(!touch)pointer=null;
},{capture:true,passive:false});
doc.addEventListener('touchend',ev=>{
 const g=touch;touch=null;if(!g)return;
 const t=Array.from(ev.changedTouches||[]).find(t=>t.identifier===g.id);
 if(t)finish(g,t.clientX,t.clientY,ev);
},{capture:true,passive:false});
doc.addEventListener('touchcancel',()=>{touch=pointer=null;},{capture:true,passive:true});
doc.addEventListener('pointerdown',ev=>{
 if(ev.pointerType!=='touch')return;
 if(ev.isPrimary===false){touch=pointer=null;return;}
 pointer=start(ev.target,ev.clientX,ev.clientY,ev.pointerId);
},{capture:true,passive:true});
doc.addEventListener('pointermove',ev=>{
 if(pointer?.id===ev.pointerId)pointer=move(pointer,ev.clientX,ev.clientY,ev);
},{capture:true,passive:false});
doc.addEventListener('pointerup',ev=>{
 const g=pointer;if(!g||g.id!==ev.pointerId)return;pointer=null;
 finish(g,ev.clientX,ev.clientY,ev);
},{capture:true,passive:false});
doc.addEventListener('pointercancel',()=>{pointer=null;},{capture:true,passive:true});
})(globalThis,document);
