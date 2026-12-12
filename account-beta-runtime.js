/* Shared preview and isolated staging account bootstrap. */
(function(root){
'use strict';
const config=root.GRIDDI_ACCOUNT_BETA_CONFIG;
const $=id=>document.getElementById(id);
const local=root.localStorage,session=root.sessionStorage;
const core=root.GridAccountBetaCore;
const preview=config?.mode==='preview';
const migration=root.GridPreviewMigration;
let offline=false;
function homeMessage(hour=new Date().getHours(),random=Math.random){
 const anytime=['Welcome back.','A little time for your brain.','Ready for a new challenge?','One more puzzle?','Those brain cells need working.'];
 const timed=hour<5?['A late-night brain stretch.']:hour<12?['Morning brain stretch, nice one.','Good morning, puzzle time.']:hour<18?['Good afternoon to you.','A little afternoon brain break.']:['Evening brain engagement. Nice!','Nice calming puzzle before bed.'];
 const options=anytime.concat(timed,timed);
 return options[Math.min(options.length-1,Math.max(0,Math.floor(random()*options.length)))];
}
function greeting(who){return who.firstName?'Hey, '+who.firstName+'!':'My Griddi account';}
const SEEN='griddi-beta-registered-before:'+config?.supabaseUrl;
function message(text){const p=$('accountBetaStatus');if(p){p.textContent=text;p.hidden=!text;}const gate=$('accountBetaGateStatus');if(gate)gate.textContent=text;}
function show(id,on){const p=$(id);if(p)p.hidden=!on;}
function fail(e){if(root.GridLaunchSplash){root.GridLaunchSplash.fail();console.warn('Griddi launch failed',e?.name||'Error');}else{message(e?.message||'Account unavailable');show('accountBetaRetry',true);}}
function client(){
 core.validate(config,location.origin,location.pathname);
 if(!root.supabase?.createClient)throw Error('Authentication library unavailable');
 return root.supabase.createClient(config.supabaseUrl,config.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,flowType:'pkce',storageKey:preview?migration.AUTH:'griddi-beta-auth:'+config.supabaseUrl}});
}
function loadScript(src){return new Promise((ok,bad)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>bad(Error('Unable to load '+src));document.body.append(s);});}
// Keep account/game contents private during suspension, without hiding the recovery UI.
let resumeCover=null;
function cover(message,retry=null,reload=false){
 if(!resumeCover){
   const n=document.createElement('div');n.id='griddiResumeCover';n.hidden=true;
   n.setAttribute('role','region');n.setAttribute('aria-label','Griddi session check');
   const logo=document.createElement('img');logo.src='icons/griddi-concept2-mint.svg';logo.alt='Griddi';
   const status=document.createElement('p');status.id='griddiResumeStatus';status.setAttribute('role','status');
   const again=document.createElement('button');again.id='griddiResumeRetry';again.type='button';again.textContent='Retry';
   const restart=document.createElement('button');restart.id='griddiResumeReload';restart.type='button';restart.textContent='Reload Griddi';restart.onclick=()=>location.reload();
   n.append(logo,status,again,restart);document.body.append(n);resumeCover=n;
 }
 document.documentElement.classList.add('griddi-resume-shield');
 document.body.inert=!retry&&!reload;
 resumeCover.hidden=false;
 $('griddiResumeStatus').textContent=message;
 $('griddiResumeRetry').hidden=!retry;$('griddiResumeRetry').onclick=retry;
 $('griddiResumeReload').hidden=!reload;
}
function uncover(){
 if(root.GridAccountBetaLocked)return;
 if(resumeCover)resumeCover.hidden=true;
 document.documentElement.classList.remove('griddi-resume-shield');
 document.body.inert=false;
}
function lock(){
 if(root.GridAccountBetaLocked)return;
 root.GridAccountBetaLocked=true;
 root.GridBetaWalletSession?.stop();root.GridArcadeWalletSession?.dispose();root.GridPuzzleWalletSession?.stop();root.GridAuthoritativeWalletSession?.stop();
 cover('Your account has changed. Reopening Griddi…',null,true);
 location.replace(new URL('my-griddi.html',location.href).href);
}
function installResumeShield(who){
 let epoch=0,ready=false,shielded=false,checking=false;
 const hide=()=>{epoch++;checking=false;shielded=true;cover('');};
 const current=token=>token===epoch&&!document.hidden&&!root.GridAccountBetaLocked;
 const restore=()=>{shielded=false;uncover();};
 async function check(){
   if(!ready||document.hidden||root.GridAccountBetaLocked||!shielded||checking)return;
   checking=true;const token=++epoch;let timeout;
   cover('Reconnecting to Griddi…');
   try{
     if(preview&&navigator.onLine===false){
       const cached=migration.offlineIdentity(local);
       if(!current(token))return;
       if(cached?.playerId===who.playerId&&cached.kind===who.kind){restore();return;}
       lock();return;
     }
     const {data,error}=await Promise.race([
       root.GridAccountBetaClient.auth.getSession(),
       new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Session check timed out')),8000);})
     ]);
     if(!current(token))return;
     if(error)throw error;
     if(data.session?.user?.id!==who.playerId||(data.session.user.is_anonymous===false?'account':'guest')!==who.kind){lock();return;}
     restore();
   }catch(_){
     if(current(token))cover('Unable to reconnect. Your game is protected.',()=>void check(),true);
   }finally{clearTimeout(timeout);if(token===epoch)checking=false;}
 }
 addEventListener('pagehide',hide);
 addEventListener('pageshow',()=>{if(ready)void check();});
 addEventListener('focus',()=>{if(ready)void check();});
 addEventListener('online',()=>{if(ready)void check();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)hide();else if(ready)void check();});
 return ()=>{ready=true;hide();if(!document.hidden)void check();};
}
function setIdentity(who){
 root.GridAccountBetaActive=true;root.GridAccountPinnedPlayer=who.playerId;root.GridAccountBetaKind=who.kind;
 root.GridPlayerStorage=who.legacy?migration.legacyStorage(local):root.GridPlayerStorageFactory.create(local,config.supabaseUrl,who.playerId);
 if(who.kind==='account')try{local.setItem(SEEN,'1');}catch(_){}
}
async function initWallet(who){
 const marker='griddi-server-wallet-cutover-v1',legacyMarker='griddi-wallet-legacy-guest-v1',store=root.GridPlayerStorage;
 const known=store.getItem(marker)==='1';
 if(offline){if(known||!who.playerId||who.kind!=='guest'||store.getItem(legacyMarker)!=='1')throw Error('Reconnect to confirm your wallet');return;}
 let profile=null,server=null,timeout;
 try{server=root.GridAuthoritativeWallet?.create(who,root.GridAccountBetaClient);if(!server)throw Error('Wallet client unavailable');root.GridAuthoritativeWalletSession=server;profile=await Promise.race([server.profile(),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Wallet check timed out')),10000);})]);}finally{clearTimeout(timeout);}
 if(!profile||typeof profile.activated!=='boolean')throw Error('Reconnect to confirm your wallet');
 if(profile.fresh_required&&!profile.activated)throw Error('Server wallet unavailable; reconnect later.');
 if(who.kind==='account'&&profile.enabled&&profile.cutover_enabled&&!profile.activated){
   if(!root.GridBetaCutover)throw Error('Beta migration client unavailable');
   profile=await root.GridBetaCutover.migrate(who,root.GridAccountBetaClient,store,server);
 }
 if(profile?.activated){
   store.setItem(marker,'1');
   if(!profile.enabled||!root.GridArcadeWallet)throw Error('Server wallet unavailable; reconnect later.');
   root.GridArcadeWalletSession=root.GridArcadeWallet.create(who,root.GridAccountBetaClient,server);
   root.GridPuzzleWalletSession=root.GridPuzzleWallet?.create(who,root.GridAccountBetaClient,server,store);
   if(!root.GridPuzzleWalletSession)throw Error('Puzzle wallet unavailable');
   void root.GridPuzzleWalletSession.flush().catch(()=>{});
   return;
 }
 if(known)throw Error('Reconnect to confirm your server wallet');
 if(who.kind==='guest'){store.setItem(legacyMarker,'1');return;}
 try{const wallet=root.GridBetaWallet?.attach(who,root.GridAccountBetaClient,root.GridPlayerStorage);if(wallet){root.GridPlayerStorage=wallet.store;root.GridBetaWalletSession=wallet;await wallet.initialize();}}catch(_){console.warn('Beta cloud wallet unavailable; device save preserved');}
}
let beta;
async function resolveIdentity(){
 if(preview&&navigator.onLine===false){const cached=migration.offlineIdentity(local);if(!cached)throw Error('Reconnect to confirm your player identity.');offline=true;return cached;}
 try{
  if(!beta)throw Error('Authentication library unavailable');
  const who=await beta.ensureGuest();
  if(preview){await migration.migrate({storage:local,who,scope:beta.scope(who.playerId)});migration.remember(local,who);}
  return who;
 }catch(e){
  if(preview&&(navigator.onLine===false||e?.name==='AuthRetryableFetchError'||e?.status===0||!root.supabase?.createClient)){
   const cached=migration.offlineIdentity(local);if(cached){offline=true;return cached;}
  }
  throw e;
 }
}
function offlineShield(who){
 const check=()=>{if(document.hidden)return;const current=migration.offlineIdentity(local);if(!current||current.playerId!==who.playerId||current.kind!==who.kind)lock();};
 addEventListener('storage',e=>{if(e.key===migration.AUTH||e.key===migration.VERIFIED||e.key===migration.MARK)check();});
 addEventListener('pageshow',check);document.addEventListener('visibilitychange',check);
 return ()=>{};
}
async function game(){
 const who=await resolveIdentity();
 setIdentity(who);
 if(!offline)beta.watch(who.playerId,lock);else root.GridAccountBetaClient=null;
 // Check identity again on foreground to catch changes in suspended mobile tabs.
 const ready=offline?offlineShield(who):installResumeShield(who);
 await initWallet(who);if(root.GridAccountBetaLocked)return;
 for(const src of root.GRIDDI_BETA_GAME_SCRIPTS){if(root.GridAccountBetaLocked||root.GridLaunchSplash.failed())return;await loadScript(src);}
 if(root.GridAccountBetaLocked)return;
 if(!offline){try{const check=await beta.who();if(check.playerId!==who.playerId){lock();return;}}catch(e){if(!(preview&&navigator.onLine===false&&migration.offlineIdentity(local)?.playerId===who.playerId))throw e;}}
 if($('accountBetaHome')&&who.kind==='account'){$('accountBetaWelcome').textContent=greeting(who);$('accountBetaHomeMessage').textContent=offline?'Playing offline.':homeMessage();$('accountBetaProfile').textContent='My Griddi';show('accountBetaHome',true);}
 if($('accountBetaHome')&&who.kind==='guest'){
   let seen=false;try{seen=local.getItem(SEEN)==='1';}catch(_){}
   $('accountBetaWelcome').textContent=offline?'Playing offline':seen?'Welcome back · Playing as guest':'Playing as guest';
   show('accountBetaHome',true);
 }
 if(!(await root.GridLaunchSplash.complete())||root.GridAccountBetaLocked)return;document.body.classList.remove('beta-gated');ready();
 try{root.GridSocial?.mount(who,offline?null:root.GridAccountBetaClient);}catch(e){console.warn('Friends unavailable');}
 try{root.GridChallengeDraft?.mount(who,offline?null:root.GridAccountBetaClient);}catch(e){console.warn('Challenge setup unavailable');}
}
async function account(){
 const callback=new URL(location.href);
 let callbackError=null;
 const returning=callback.searchParams.has('code')||callback.searchParams.has('error')||callback.searchParams.has('error_code')||!!callback.hash;
 if(returning){
   if(!beta||navigator.onLine===false)throw Error('Reconnect to finish sign-in.');
   history.replaceState(null,'',callback.pathname);
   try{await beta.finish(callback.href);}catch(e){beta.cancel();callbackError=e;}
 }
 const who=await resolveIdentity();
 setIdentity(who);
 if(!offline)beta.watch(who.playerId,()=>{if(!busy)lock();});else root.GridAccountBetaClient=null;
 const ready=offline?offlineShield(who):installResumeShield(who);
 await initWallet(who);if(root.GridAccountBetaLocked)return;
 $('accountBetaIdentity').textContent=who.kind==='guest'?'Playing as guest':greeting(who);
 $('accountBetaPlayer').textContent=who.playerId||'Unavailable (offline guest)';
 $('accountBetaBuild').textContent='You are using Griddi.-00 build: v'+config.version+' ('+(config.mode==='staging'?'WebStaging':'WebPreview')+')';

 show('accountBetaGuest',who.kind==='guest');show('accountBetaRegister',who.kind==='guest');show('accountBetaRegistered',who.kind==='account');
 if(who.kind==='account'){
  const provider=who.provider==='google'?'Google':who.provider==='apple'?'Apple':null;
  $('accountBetaProvider').textContent=provider?'Signed in with '+provider:'Signed in';
  $('accountBetaProviderAccount').textContent=who.accountEmail?'Account: '+who.accountEmail:'';
  show('accountBetaProviderAccount',!!who.accountEmail);
 }
 try{await loadScript('levels.js?v='+config.version);await loadScript('club-credits.js?v='+config.version);$('accountBetaCredits').textContent='◉ '+root.GridClubCredits.balance();}catch(_){$('accountBetaCredits').textContent='◉ —';}
 show('accountBetaPanel',true);if(!(await root.GridLaunchSplash.complete())||root.GridAccountBetaLocked)return;document.body.classList.remove('beta-gated');ready();
 if(offline){try{root.GridSocial?.mount(who,null);}catch(_){}$('accountBetaAlias').textContent='Username unavailable offline.';message('Playing offline. Reconnect and reload to manage your account.');for(const b of document.querySelectorAll('#accountBetaPanel button'))b.disabled=true;return;}
 const trustedGuest=!!root.GridPuzzleWalletSession?.enabled();if(who.kind==='guest'&&$('accountBetaRegisterNote'))$('accountBetaRegisterNote').textContent=trustedGuest?'Keep your existing server wallet and progress by securing this guest account. No credit transfer is necessary.':'Your local beta progress stays on this device. Local Club Credits, cars and Arcade Time will not transfer into a new server wallet.';
 $('accountBetaConvert').onclick=run(async()=>{if(!trustedGuest&&!confirm('Create a new server wallet? Local beta credits, cars and Arcade Time will not transfer.'))return;await oauthReady();beta.cancel();location.assign(await beta.startGoogle('convert'));});
 $('accountBetaExisting').onclick=run(async()=>{
   if(root.GridPlayerStorage.hasSavedData?.()&&!(await confirmExisting()))return;
   await oauthReady();beta.cancel();location.assign(await beta.startGoogle('existing'));
 });
 $('accountBetaSignOut').onclick=run(async()=>{await beta.signOutToGuest();location.replace('my-griddi.html');});
 $('accountBetaDelete').onclick=()=>{if(!busy&&!root.GridAccountBetaLocked&&who.kind==='account')$('accountBetaDeleteDialog').showModal();};
 $('accountBetaDeleteBack').onclick=()=>$('accountBetaDeleteDialog').close();
 if(callbackError?.code==='existing_account'&&who.kind==='guest'){
  const d=$('accountBetaDuplicate');
  if(d?.showModal){$('accountBetaDuplicateSignIn').onclick=()=>{d.close();$('accountBetaExisting').click();};$('accountBetaDuplicateCancel').onclick=()=>d.close();d.showModal();}
  else message(callbackError.message);
 }else if(callbackError)message(callbackError.message||'Google sign-in could not be completed.');
 void loadUsername(who).then(()=>{try{root.GridSocial?.mount(who,root.GridAccountBetaClient);}catch(e){console.warn('Friends unavailable');}});
}
async function loadUsername(who){
 const alias=$('accountBetaAlias'),status=$('accountBetaNameStatus'),retry=$('accountBetaNameRetry');
 const note=text=>{status.textContent=text;status.hidden=!text;};
 if(offline||!who.playerId||!root.GridAccountBetaClient){alias.textContent='Username unavailable offline.';return;}
 const rpc=async(name,args={})=>{
  const before=await beta.who();if(before.playerId!==who.playerId||root.GridAccountBetaLocked)throw Error('Account changed');
  const {data,error}=await root.GridAccountBetaClient.rpc(name,{p_expected_player:who.playerId,...args});
  if(error)throw error;
  const after=await beta.who();if(after.playerId!==who.playerId||root.GridAccountBetaLocked)throw Error('Account changed');
  return data;
 };
 const render=data=>{if(typeof data?.username!=='string'||!data.username)throw Error('Username unavailable');alias.textContent=data.username;$('accountBetaName').value=data.username;show('accountBetaNameControls',who.kind==='account');};
 retry.onclick=run(async()=>{await loadUsername(who);});
 alias.textContent='Loading username…';show('accountBetaNameControls',false);show('accountBetaNameRetry',false);note('');
 try{render(await rpc('gc_public_profile'));}
 catch(e){alias.textContent='Username unavailable.';show('accountBetaNameRetry',true);return;}
 const change=async name=>{note('');try{render(await rpc('gc_public_set_username',{p_name:name}));note('Username updated.');}catch(e){note(e?.message||'Could not update username. Try again.');}};
 $('accountBetaSaveName').onclick=run(async()=>{
  const input=$('accountBetaName'),name=input.value.trim();note('');
  if(name===alias.textContent){note('Username unchanged.');return;}
  if(!/^[A-Za-z][A-Za-z0-9]{2,23}$/.test(name)){note('Please choose another username (3–24 letters or numbers, starting with a letter)');input.focus();return;}
  if(!(await confirmUsername())){input.focus();return;}
  if(root.GridAccountBetaLocked)return;
  await change(name);
 });
 $('accountBetaRandomName').onclick=run(async()=>change(null));
}
function confirmUsername(){
 const d=$('accountBetaUsernameConfirm'),back=$('accountBetaUsernameBack'),save=$('accountBetaUsernameSave');
 if(!d||!d.showModal)return Promise.resolve(confirm("Your Griddi username will be visible to other players in leaderboards, multiplayer games and challenges. Choose a username that does not reveal personal information. Save new username?"));
 return new Promise(resolve=>{
  let settled=false;
  const finish=choice=>{if(settled)return;settled=true;d.removeEventListener('cancel',cancel);d.removeEventListener('close',closed);back.onclick=null;save.onclick=null;if(d.open)d.close();resolve(choice);};
  const cancel=e=>{e.preventDefault();finish(false);};
  const closed=()=>finish(false);
  d.addEventListener('cancel',cancel);d.addEventListener('close',closed);
  back.disabled=false;save.disabled=false;back.onclick=()=>finish(false);save.onclick=()=>finish(true);
  d.showModal();back.focus();
 });
}
async function oauthReady(){
 if(!preview||!navigator.serviceWorker)return;
 const worker=navigator.serviceWorker.controller;
 if(!worker)throw Error('Griddi is finishing its update. Reload the page before signing in.');
 const version=await new Promise(resolve=>{const ch=new MessageChannel(),timer=setTimeout(()=>resolve(null),1200);ch.port1.onmessage=e=>{clearTimeout(timer);resolve(e.data?.version);};try{worker.postMessage({action:'griddi-version'},[ch.port2]);}catch(_){clearTimeout(timer);resolve(null);}});
 if(version!==config.version)throw Error('Griddi is updating. Refresh the page before signing in.');
}
function confirmExisting(){
 const d=$('accountBetaConfirm');
 if(!d||!d.showModal)return Promise.resolve(confirm('Signing in to an existing account will not transfer this guest\'s credits or progress. The guest session may not be recoverable during beta. Continue?'));
 const balance=root.GridClubCredits?.balance()||0;
 $('accountBetaConfirmText').textContent=balance>0?'This guest has '+balance+' Club Credits and saved data.':'You are currently playing as a guest.';
 return new Promise(resolve=>{
  const close=choice=>{d.removeEventListener('cancel',cancel);d.close();resolve(choice);};
  const cancel=e=>{e.preventDefault();close(false);};
  d.addEventListener('cancel',cancel);
  $('accountBetaContinue').disabled=false;$('accountBetaCancel').disabled=false;
  $('accountBetaContinue').onclick=()=>close(true);
  $('accountBetaCancel').onclick=()=>close(false);
  d.showModal();
 });
}
let busy=false;
function run(fn){return async()=>{if(busy)return;busy=true;document.querySelectorAll('button').forEach(x=>x.disabled=true);try{await fn();}catch(e){message(e?.message||'Account request failed');show('accountBetaRetry',true);}finally{busy=false;document.querySelectorAll('button').forEach(x=>{if(x.id!=='accountBetaDeleteConfirm')x.disabled=false;});}};}
(async()=>{
 try{
   if(!config)throw Error('Account beta configuration missing');
   // A dedicated test origin is mandatory; this build intentionally has no service worker.
   if(!preview&&navigator.serviceWorker?.controller)throw Error('A service worker controls this page. Use a clean dedicated staging origin.');
   core.validate(config,location.origin,location.pathname);
   if(preview&&navigator.serviceWorker&&location.protocol==='https:')void navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(()=>{});
   if(root.supabase?.createClient&&navigator.onLine!==false)root.GridAccountBetaClient=client();
   root.GRIDCLUB_BACKEND={supabaseUrl:config.supabaseUrl,publishableKey:config.publishableKey};
   if(root.GridAccountBetaClient)beta=core.create({client:root.GridAccountBetaClient,config,localStorage:local,sessionStorage:session,location,servicesFactory:root.GridAccountServices,storageFactory:root.GridPlayerStorageFactory});
   if($('accountBetaPanel'))await account();else await game();
 }catch(e){fail(e);}
})();
})(globalThis);
