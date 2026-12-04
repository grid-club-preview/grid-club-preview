/* Arcade gateway, using the shared player-local beta ledger. */
(function(root,doc){
'use strict';
const $=id=>doc.getElementById(id),credits=root.GridClubCredits,time=credits.arcadeTime,dialog=$('arcadeTimeDialog');
let busy=false;
const options=Array.from(dialog.querySelectorAll('[data-minutes]'));
const id=()=>root.crypto.randomUUID?root.crypto.randomUUID():Array.from(root.crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
function refresh(){
 if(root.GridAccountBetaLocked)return;
 const balance=credits.balance(),remaining=time.read();
 $('arcadeWallet').textContent='◉ '+balance;$('arcadeTime').textContent=time.format(remaining);
 $('arcadeDialogBalance').textContent='◉ '+balance+' Club Credits · '+time.format(remaining)+' remaining';
 options.forEach(b=>b.disabled=busy||balance<time.tiers[b.dataset.minutes]);$('arcadeAd').disabled=busy;
}
function open(){if(root.GridAccountBetaLocked||doc.body.classList.contains('beta-gated'))return;refresh();$('arcadeTimeStatus').textContent='';if(!dialog.open)dialog.showModal();}
async function transact(fn){
 if(busy||root.GridAccountBetaLocked)return;
 busy=true;refresh();
 try{const run=()=>root.GridAccountBetaLocked?'Account unavailable.':fn();$('arcadeTimeStatus').textContent=navigator.locks?await navigator.locks.request('griddi-prototype-arcade-entry',run):run();}
 catch(_){$('arcadeTimeStatus').textContent='Could not save. Please check your balance.';}
 finally{busy=false;refresh();}
}
options.forEach(b=>b.addEventListener('click',()=>transact(()=>{const minutes=Number(b.dataset.minutes),r=time.convert(minutes,id());return r.ok?minutes+' minutes added.':r.reason==='insufficient'?'Not enough Club Credits.':'Could not save Arcade time.';})));
$('arcadeAd').addEventListener('click',()=>transact(()=>{const r=credits.award('club:prototype-ad:'+id(),20,'prototype-ad-test');return r.awarded===20?'20 test Credits added.':'Credits could not be saved.';}));
$('getArcadeTime').addEventListener('click',open);
$('arcadeTimeClose').addEventListener('click',()=>dialog.close());
$('arcadeStartingGrid').addEventListener('click',ev=>{if(root.GridAccountBetaLocked||time.read()<=0){ev.preventDefault();open();}});
root.GridArcadeHomeBack=()=>{if(!dialog.open&&!root.GridAccountBetaLocked)root.location.replace('./');};
doc.querySelector('.arcadeDeck').addEventListener('click',ev=>{if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;ev.preventDefault();root.GridArcadeHomeBack();});
refresh();root.addEventListener('storage',refresh);root.addEventListener('pageshow',refresh);doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)refresh();});
setInterval(refresh,1000);
if(root.location.hash==='#time'){const ready=setInterval(()=>{if(root.GridAccountBetaLocked){clearInterval(ready);return;}if(!doc.body.classList.contains('beta-gated')){clearInterval(ready);open();}},100);}
})(globalThis,document);
