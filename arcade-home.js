/* Arcade gateway, using the shared player-local beta ledger. */
(function(root,doc){
'use strict';
const $=id=>doc.getElementById(id),credits=root.GridClubCredits,time=credits.arcadeTime,dialog=$('arcadeTimeDialog'),playDialog=$('arcadePlayDialog');
let busy=false,pendingGame=null,playGame=null,request=0;
const options=Array.from(dialog.querySelectorAll('[data-minutes]'));
const games=Array.from(doc.querySelectorAll('a[data-arcade-game]'));
const id=()=>root.crypto.randomUUID?root.crypto.randomUUID():Array.from(root.crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
function refresh(){
 const locked=!!root.GridAccountBetaLocked;
 const balance=credits.balance(),remaining=time.read();
 $('arcadeWallet').textContent='◉ '+balance;$('arcadeTime').textContent=time.format(remaining);
 $('arcadeDialogBalance').textContent='◉ '+balance+' Club Credits · '+time.format(remaining)+' remaining';
 $('arcadePlayBalance').textContent=time.format(remaining);
 $('arcadePlayNow').disabled=locked||!playGame||remaining<=0;
 options.forEach(b=>b.disabled=locked||busy||balance<time.tiers[b.dataset.minutes]);$('arcadeAd').disabled=locked||busy;
}
function open(game=null){if(root.GridAccountBetaLocked||doc.body.classList.contains('beta-gated'))return;request++;pendingGame=game;refresh();$('arcadeTimeStatus').textContent='';if(!dialog.open)dialog.showModal();}
function dismiss(){request++;pendingGame=null;if(dialog.open)dialog.close();}
function dismissPlay(){playGame=null;if(playDialog.open)playDialog.close();}
async function transact(fn){
 if(busy||root.GridAccountBetaLocked)return;
 const token=request;busy=true;refresh();
 try{
  const run=()=>root.GridAccountBetaLocked||token!==request?{message:'Account unavailable.'}:fn();
  const result=navigator.locks?await navigator.locks.request('griddi-prototype-arcade-entry',run):run();
  if(token!==request||!dialog.open||root.GridAccountBetaLocked)return;
  $('arcadeTimeStatus').textContent=result.message;
  if(result.converted&&pendingGame&&time.read()>0){
   playGame=pendingGame;dismiss();$('arcadePlayGame').textContent=playGame.dataset.arcadeGame;refresh();playDialog.showModal();
  }
 }catch(_){if(token===request&&dialog.open)$('arcadeTimeStatus').textContent='Could not save. Please check your balance.';}
 finally{busy=false;refresh();}
}
options.forEach(b=>b.addEventListener('click',()=>transact(()=>{const minutes=Number(b.dataset.minutes),r=time.convert(minutes,id());return {converted:r.ok,message:r.ok?minutes+' minutes added.':r.reason==='insufficient'?'Not enough Club Credits.':'Could not save Arcade time.'};})));
$('arcadeAd').addEventListener('click',()=>transact(()=>{const r=credits.award('club:prototype-ad:'+id(),20,'prototype-ad-test');return {message:r.awarded===20?'20 test Credits added.':'Credits could not be saved.'};}));
$('getArcadeTime').addEventListener('click',()=>open());
$('arcadeTimeClose').addEventListener('click',dismiss);
dialog.addEventListener('cancel',ev=>{ev.preventDefault();dismiss();});
$('arcadePlayClose').addEventListener('click',dismissPlay);
playDialog.addEventListener('cancel',ev=>{ev.preventDefault();dismissPlay();});
$('arcadePlayNow').addEventListener('click',()=>{if(!playGame||root.GridAccountBetaLocked||time.read()<=0)return;const url=playGame.href;dismissPlay();root.location.assign(url);});
games.forEach(game=>game.addEventListener('click',ev=>{if(root.GridAccountBetaLocked||time.read()<=0){ev.preventDefault();open(game);}}));
root.GridArcadeHomeBack=()=>{if(!dialog.open&&!playDialog.open&&!root.GridAccountBetaLocked)root.location.replace('./');};
doc.querySelector('.arcadeDeck').addEventListener('click',ev=>{if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;ev.preventDefault();root.GridArcadeHomeBack();});
refresh();root.addEventListener('storage',refresh);root.addEventListener('pageshow',refresh);doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)refresh();});
setInterval(refresh,1000);
if(root.location.hash==='#time'){const ready=setInterval(()=>{if(root.GridAccountBetaLocked){clearInterval(ready);return;}if(!doc.body.classList.contains('beta-gated')){clearInterval(ready);open(games[0]||null);}},100);}
})(globalThis,document);
