/* Arcade gateway, using the shared player-local beta ledger. */
(function(root,doc){
'use strict';
const $=id=>doc.getElementById(id),credits=root.GridClubCredits,server=root.GridArcadeWalletSession,time=server||credits.arcadeTime,dialog=$('arcadeTimeDialog'),playDialog=$('arcadePlayDialog');
let busy=false,pendingGame=null,playGame=null,request=0,ad=null,welcomeAnimation=null;
const MIN_TIME=60000;
const incoming=new URLSearchParams(root.location.search);
const replayRoute=(()=>{const track=incoming.get('track'),car=incoming.get('car');if(root.location.hash!=='#time'||incoming.get('replay')!=='1'||!track||!car||!/^[-a-z0-9]{1,40}$/.test(track)||!/^[-a-z0-9]{1,40}$/.test(car))return null;return './starting-grid.html?'+new URLSearchParams({replay:'1',track,car}).toString();})();
let replayPending=false,playReplay=null;
const adDialog=$('arcadeAdDialog'),AD_MS=30000;
const options=Array.from(dialog.querySelectorAll('[data-minutes]'));
const games=Array.from(doc.querySelectorAll('a[data-arcade-game]'));
const id=()=>root.crypto.randomUUID?root.crypto.randomUUID():Array.from(root.crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
function refresh(){
 const locked=!!root.GridAccountBetaLocked;
 const balance=server?server.balance():credits.balance(),remaining=time.read();
 $('arcadeWallet').textContent='◉ '+balance;const shown=welcomeAnimation===null?remaining:welcomeAnimation;$('arcadeTime').textContent=time.format(shown);
 $('arcadeWelcome').hidden=!server?.welcomeAvailable();$('arcadeWelcome').disabled=locked||busy;
 $('arcadeMinimumNotice').hidden=!pendingGame||remaining>=MIN_TIME;
 const dial=time.indicator(shown);$('arcadeTimeDial').style.background='conic-gradient(from 0deg, var(--arcade-empty) '+((1-dial.fraction)*360)+'deg, var(--arcade-'+ dial.tone+') 0deg)';
 $('arcadeDialogBalance').textContent=time.format(remaining)+' remaining';
 $('arcadeAvailableCredits').textContent='Available: ◉ '+balance;
 $('arcadePlayBalance').textContent=time.format(remaining);
 $('arcadePlayNow').disabled=locked||!playGame||remaining<MIN_TIME;
 options.forEach(b=>b.disabled=locked||busy||balance<time.tiers[b.dataset.minutes]);$('arcadeAd').disabled=locked||busy||(server&&!server.adsEnabled());
}
function open(game=null,replay=false){if(root.GridAccountBetaLocked||doc.body.classList.contains('beta-gated'))return;request++;pendingGame=game;replayPending=!!replay;refresh();$('arcadeTimeStatus').textContent='';if(!dialog.open){dialog.showModal();$('arcadeTimeClose').focus({preventScroll:true});dialog.scrollTop=0;root.requestAnimationFrame(()=>{if(dialog.open)dialog.scrollTop=0;});}}
function dismiss(){cancelAd();request++;pendingGame=null;replayPending=false;if(dialog.open)dialog.close();}
function dismissPlay(){playGame=null;playReplay=null;if(playDialog.open)playDialog.close();}
async function transact(fn){
 if(busy||root.GridAccountBetaLocked)return;
 const token=request;busy=true;refresh();
 try{
  const run=()=>root.GridAccountBetaLocked||token!==request?{message:'Account unavailable.'}:fn();
  const result=navigator.locks?await navigator.locks.request('griddi-prototype-arcade-entry',run):await run();
  if(token!==request||!dialog.open||root.GridAccountBetaLocked)return;
  $('arcadeTimeStatus').textContent=result.message;
  if(result.converted&&pendingGame&&time.read()>=MIN_TIME){
   playGame=pendingGame;playReplay=replayPending?replayRoute:null;dismiss();$('arcadePlayGame').textContent=playReplay?'Starting Grid · Same race':playGame.dataset.arcadeGame;$('arcadePlayNow').textContent=playReplay?'Play same race again ›':'Play now ›';refresh();playDialog.showModal();$('arcadePlayClose').focus({preventScroll:true});playDialog.scrollTop=0;
  }
 }catch(_){if(token===request&&dialog.open)$('arcadeTimeStatus').textContent='Could not save. Please check your balance.';}
 finally{busy=false;refresh();}
}
options.forEach(b=>b.addEventListener('click',()=>transact(async()=>{const minutes=Number(b.dataset.minutes),r=await time.convert(minutes,id());return {converted:r.ok,message:r.ok?minutes+' minutes added.':r.reason==='insufficient'?'Not enough Club Credits.':'Could not save Arcade time.'};})));
function cancelAd(message,finished=false){
 if(!ad)return;
 const old=ad;clearInterval(ad.timer);ad=null;if(server&&!finished)void server.adCancel(old.id).catch(()=>{});if(adDialog.open)adDialog.close();
 if(message&&dialog.open)$('arcadeTimeStatus').textContent=message;
}
function adTick(){
 if(!ad)return;
 if(doc.hidden||root.GridAccountBetaLocked||!dialog.open||ad.token!==request){cancelAd('Advert interrupted. No Arcade Time added.');return;}
 const left=Math.max(0,AD_MS-(performance.now()-ad.started));
 $('arcadeAdCountdown').textContent=Math.ceil(left/1000)+'s';$('arcadeAdProgress').value=AD_MS-left;
 if(left>0)return;
 const receipt=ad.id;cancelAd(undefined,true);
 transact(async()=>{const r=server?await server.adFinish(receipt):time.grantTestAd(receipt);return {converted:r.ok,message:r.ok?'5 minutes of Arcade Time added.':'Could not save Arcade Time.'};});
}
$('arcadeAd').addEventListener('click',async()=>{
 if(ad||busy||doc.hidden||root.GridAccountBetaLocked||!dialog.open)return;
 const receipt=id(),token=request;
 if(server){busy=true;refresh();try{await server.adStart(receipt);if(token!==request||doc.hidden||root.GridAccountBetaLocked||!dialog.open){void server.adCancel(receipt).catch(()=>{});return;}}catch(_){if(dialog.open)$('arcadeTimeStatus').textContent='Advert unavailable. Please try again.';return;}finally{busy=false;refresh();}}
 ad={id:receipt,token,started:performance.now(),timer:0};
 $('arcadeAdCountdown').textContent='30s';$('arcadeAdProgress').value=0;
 adDialog.showModal();ad.timer=setInterval(adTick,100);
});
$('arcadeAdCancel').addEventListener('click',()=>cancelAd('Advert closed. No Arcade Time added.'));
adDialog.addEventListener('cancel',ev=>{ev.preventDefault();cancelAd('Advert closed. No Arcade Time added.');});
root.addEventListener('pagehide',()=>cancelAd('Advert interrupted. No Arcade Time added.'));
$('getArcadeTime').addEventListener('click',()=>open());
$('arcadeWelcome').addEventListener('click',async()=>{
 if(!server?.welcomeAvailable()||busy||root.GridAccountBetaLocked)return;
 const before=time.read();busy=true;refresh();const status=$('arcadeWelcomeStatus');status.hidden=true;
 try{
  const d=await server.claimWelcome();if(!d.ok)throw Error('Welcome unavailable');
  if(root.GridAccountBetaLocked)return;
  const after=time.read();status.hidden=false;
  if(d.already){status.textContent='Your free minute has already been claimed.';return;}
  status.replaceChildren();const gain=doc.createElement('span');gain.className='arcadeWelcomeGain';gain.textContent='+1:00 · Arcade Time added';status.append(gain);
  if(!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches&&!doc.hidden){
   welcomeAnimation=before;const start=performance.now();await new Promise(resolve=>{
    const frame=now=>{const f=Math.min(1,(now-start)/650);welcomeAnimation=Math.round(before+(after-before)*f);refresh();if(f<1&&!doc.hidden&&!root.GridAccountBetaLocked)root.requestAnimationFrame(frame);else resolve();};
    root.requestAnimationFrame(frame);
   });
  }
 }catch(_){if(!root.GridAccountBetaLocked){status.hidden=false;status.textContent='Could not claim your free minute. Please try again.';try{await server.profile();}catch(_){}}}
 finally{welcomeAnimation=null;busy=false;refresh();}
});
$('arcadeTimeClose').addEventListener('click',dismiss);
dialog.addEventListener('cancel',ev=>{ev.preventDefault();dismiss();});
$('arcadePlayClose').addEventListener('click',dismissPlay);
playDialog.addEventListener('cancel',ev=>{ev.preventDefault();dismissPlay();});
$('arcadePlayNow').addEventListener('click',()=>{if(!playGame||root.GridAccountBetaLocked||time.read()<MIN_TIME)return;const url=playReplay||playGame.href;dismissPlay();root.location.assign(url);});
games.forEach(game=>game.addEventListener('click',ev=>{if(root.GridAccountBetaLocked)ev.preventDefault();}));
root.GridArcadeHomeBack=()=>{if(!dialog.open&&!playDialog.open&&!root.GridAccountBetaLocked)root.location.replace('./');};
doc.querySelector('.arcadeDeck').addEventListener('click',ev=>{if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;ev.preventDefault();root.GridArcadeHomeBack();});
refresh();root.addEventListener('storage',refresh);root.addEventListener('pageshow',refresh);doc.addEventListener('visibilitychange',()=>{if(doc.hidden)cancelAd('Advert interrupted. No Arcade Time added.');else refresh();});
setInterval(refresh,1000);
if(server){const sync=()=>{if(!doc.hidden&&!root.GridAccountBetaLocked&&!busy&&!ad)void server.profile().then(refresh).catch(()=>{});};setInterval(sync,15000);root.addEventListener('pageshow',sync);doc.addEventListener('visibilitychange',sync);}
if(['#time','#time-towers'].includes(root.location.hash)){const ready=setInterval(()=>{if(root.GridAccountBetaLocked){clearInterval(ready);return;}if(!doc.body.classList.contains('beta-gated')){clearInterval(ready);const game=games.find(g=>g.dataset.arcadeGame===(root.location.hash==='#time-towers'?'Towers':'Starting Grid'))||null;open(game,!!replayRoute);root.history.replaceState(null,'',root.location.pathname);}},100);}
})(globalThis,document);
