/* Friends challenge hub and server transport. Gameplay is a separate release gate. */
(function(root){
'use strict';
const doc=root.document,$=id=>doc.getElementById(id);
const names={dot:'Dot Trails',pipe:'Pipe Shift',zero:'Zero Down',blocks:'Blocks Out',word:'Word Rescue',wordsdown:'Words Down',starting_grid:'Starting Grid',towers:'Towers',power_towers:'Power Towers'};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const inviteKey='griddi-challenge-invite-v1';
const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const btn=(text,click,cls='abSecondary')=>{const b=el('button',text,cls);b.type='button';b.onclick=click;return b;};
const stamp=()=>root.crypto.randomUUID();
function remaining(deadline,now=Date.now()){
 const ms=Date.parse(deadline)-now;if(!Number.isFinite(ms))return 'Deadline unavailable';
 if(ms<=0)return 'Time expired';
 const minutes=Math.ceil(ms/60000),days=Math.floor(minutes/1440),hours=Math.floor(minutes%1440/60),mins=minutes%60;
 return (days?days+'d '+hours+'h':hours?hours+'h '+mins+'m':mins+'m')+' left';
}
function gameResult(game,result){
 if(!result||result.primary_score==null)return '';
 const seconds=v=>(Number(v)/1000).toFixed(1)+'s';
 const primary=Number(result.primary_score);
 if(game==='word')return (primary<1000000?'Rescued':'Not rescued')+' · '+(100000-primary%1000000)+' points';
 if(game==='wordsdown')return Math.floor(primary/100000)+' letters · '+(10000-primary%100000)+' points · '+seconds(result.secondary_score);
 return ['dot','zero'].includes(game)?seconds(primary):['blocks','pipe'].includes(game)?primary+' moves · '+seconds(result.secondary_score):String(primary);
}
function gameStanding(player,position){return player?.games?.find(g=>Number(g.game)===Number(position));}
function gameProgress(standings,position){return (standings||[]).filter(p=>gameStanding(p,position)?.rank!=null).length;}
function placeText(r,finished){return r?.rank==null?'':r.rank+'/'+finished+' · '+r.points+' pts';}
const date=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?'Deadline unavailable':d.toLocaleString([], {dateStyle:'medium',timeStyle:'short'});};
function remember(){
 try{const u=new URL(root.location.href),t=u.searchParams.get('invite');if(t&&uuid.test(t)){root.sessionStorage.setItem(inviteKey,t);u.searchParams.delete('invite');root.history.replaceState(null,'',u.pathname+u.search+u.hash);}}catch(_){}
}
remember();
function portal(who,client){
 const current=()=>!root.GridAccountBetaLocked&&root.GridAccountPinnedPlayer===who.playerId;
 return async(action,args={})=>{
  if(who.kind!=='account'||!client||!current())throw Error('Sign in to your Griddi account.');
  const {data:s,error:e}=await client.auth.getSession();if(e||s.session?.user?.id!==who.playerId||s.session.user.is_anonymous!==false)throw Error('Account changed.');
  const {data,error}=await client.rpc('gc_challenge_portal',{p_player:who.playerId,p_action:action,p_args:args});
  if(!current())throw Error('Account changed.');
  if(error){const err=Error(error.message||'Challenge request failed.');err.code=error.code;throw err;}
  return data;
 };
}
function mount(who,client,composer){
 const hub=$('cfHub'),form=$('cfForm'),pane=$('cfHubList'),heading=$('cfHubListTitle'),body=$('cfHubListBody'),status=$('cfHubStatus'),back=$('cfHubBack'),create=$('cfCreate');
 if(!hub||!form||!pane||!heading||!body||!status||!back||!create)return null;
 const rpc=portal(who,client),registered=who.kind==='account'&&!!client;
 let settings=null,mode='hub',pending=false,request=null,viewEpoch=0,trialGame=null,trialReturn=null,countdown=null;
 function disposeTrial(){trialGame?.dispose();trialGame=null;trialReturn=null;if(countdown!==null){root.clearInterval(countdown);countdown=null;}}
 const pendingKey='griddi-challenge-create-v1:'+who.playerId;
 const say=t=>{status.textContent=t;status.hidden=!t;};
 const safe=()=>!root.GridAccountBetaLocked&&root.GridAccountPinnedPlayer===who.playerId;
 const ready=()=>registered&&settings?.enabled===true;
 const gameReady=g=>g.game==='starting_grid'?null:settings?.catalog?.find(x=>x.game===g.game&&String(x.difficulty).toLowerCase()===String(g.difficulty).toLowerCase());
 const getPending=()=>{try{return JSON.parse(root.sessionStorage.getItem(pendingKey)||'null');}catch(_){return null;}};
 function setPending(x){if(x)root.sessionStorage.setItem(pendingKey,JSON.stringify(x));else root.sessionStorage.removeItem(pendingKey);}
 function home(){disposeTrial();viewEpoch++;mode='hub';hub.hidden=false;pane.hidden=true;form.hidden=true;back.setAttribute('aria-label','Back to Puzzle Deck');say(registered?'':'Sign in to view your challenges. You can still explore setup.');}
 function showForm(rematch=null){disposeTrial();if(getPending()){say('Resolve the unconfirmed creation request before starting another challenge.');return;}viewEpoch++;mode='form';hub.hidden=true;pane.hidden=true;form.hidden=false;back.setAttribute('aria-label','Back to Challenge Friends');composer(rematch,settings);say('');}
 function showPane(title){disposeTrial();viewEpoch++;mode='pane';hub.hidden=true;form.hidden=true;pane.hidden=false;back.setAttribute('aria-label','Back to Challenge Friends');heading.textContent=title;body.replaceChildren();return viewEpoch;}
 async function refreshSettings(){
  if(!registered)return;
  try{settings=await rpc('status');if(!safe())return;}catch(_){if(safe())say('Challenge service unavailable. Reconnect to try again.');}
 }
 async function run(fn){if(pending||!safe())return;pending=true;say('');try{await fn();}catch(e){say(e.message||'Request failed.');}finally{pending=false;}}
 function share(token){
  const u=new URL('challenge-friends.html',root.location.href);u.searchParams.set('invite',token);
  return async()=>{try{if(root.navigator.share)await root.navigator.share({title:'Join my Griddi challenge',url:u.href});else if(root.navigator.clipboard)await root.navigator.clipboard.writeText(u.href);else throw Error('Clipboard unavailable');say('Invitation link ready.');}catch(_){const field=el('input');field.value=u.href;field.readOnly=true;body.append(field);field.select();say('Copy this invitation link.');}};
 }
 function entryText(x){return Number(x.cost)===0?'Free entry':x.payer==='host'?'Host covers your entry':x.payer==='free'?'Free entry':'Your entry: ◉ '+x.cost;}
 async function details(id){
  const k=showPane('Challenge details');body.append(el('p','Loading challenge…','abHint'));
  const x=await rpc('get',{challenge_id:id});if(!safe()||viewEpoch!==k)return;
  heading.textContent=x.title;body.replaceChildren();
  const meta=el('div',undefined,'cfDetailMeta');
  const clock=el('strong',x.status==='complete'?'Completed':x.status==='ended'?'Time expired':remaining(x.deadline),'cfCountdown');
  if(x.status==='active'){clock.title=date(x.deadline);countdown=root.setInterval(()=>{if(viewEpoch===k)clock.textContent=remaining(x.deadline);},1000);}
  meta.append(clock);if(x.membership==='invited')meta.append(el('small',entryText(x),'abHint'));body.append(meta);
  const standings=x.standings||[],mine=standings.find(p=>p.player_id===who.playerId);
  const expected=(x.members||[]).filter(m=>m.status==='accepted'||m.status==='invited').length;
  for(const g of x.games||[]){
   const row=el('div',undefined,'cfParticipant cfGameResult'),verified=g.attempt?.state==='verified';
   const mark=el('span',verified?'✓':'','cfCompletionMark'+(verified?' isComplete':''));mark.setAttribute('aria-label',verified?'Completed':'Not completed');
   const copy=el('div',undefined,'cfGameCopy');copy.append(el('strong',names[g.game]||g.game));
   const finished=gameProgress(standings,g.position),rank=gameStanding(mine,g.position);
   const result=verified?gameResult(g.game,g.attempt):x.status==='complete'||x.status==='ended'?'Not completed':'Still to complete';
   copy.append(el('small',result,'abHint'));
   if(x.membership==='accepted'){
    const left=Math.max(0,expected-finished);
    const progress=el('small',expected>0&&left===0?'All players finished':x.status==='active'?left+' of '+expected+' players left to play':finished+' of '+expected+' players finished','cfGameProgress');
    copy.append(progress);
   }
   row.append(mark,copy);
   if(verified&&rank?.rank!=null)row.append(el('strong',placeText(rank,finished),'cfGameRank'));
   if(verified)row.setAttribute('aria-label',(names[g.game]||g.game)+' Completed');
   else if(!verified&&ready()&&settings.trial&&x.membership==='accepted'&&x.status==='active'&&((['dot','blocks'].includes(g.game)&&root.GridChallengeTrial)||(g.engine_version==='griddi-challenge-v2'&&root.GridChallengeExpanded))){
    row.append(btn(g.attempt?.state==='started'?'Continue ›':'Play ›',()=>void run(async()=>{
     const k0=viewEpoch;const a=await rpc('start_attempt',{challenge_id:x.id,game_id:g.id});
     if(!safe()||k0!==viewEpoch)return;
     const k=showPane(names[g.game]||g.game);mode='game';trialReturn=x.id;
     back.setAttribute('aria-label','Back to challenge');
     const adapter=a.engine_version==='griddi-challenge-v2'?root.GridChallengeExpanded:root.GridChallengeTrial;
     trialGame=adapter.mount({container:body,attempt:a,who,client,active:()=>safe()&&viewEpoch===k,onComplete:async()=>{if(safe()&&viewEpoch===k)await details(x.id);}});
    }),'cfPrimary'));
   }
   body.append(row);
  }
  if(x.membership==='invited'&&x.status==='active'){
   const accept=btn(x.payer==='self'&&Number(x.cost)>0?'Accept · ◉ '+x.cost:'Accept invitation',()=>void run(async()=>{await rpc('accept',{challenge_id:x.id,member_id:x.member_id});await details(x.id);}), 'cfPrimary');
   const decline=btn('Decline invitation',()=>void run(async()=>{await rpc('decline',{challenge_id:x.id,member_id:x.member_id});await list('invites');}));accept.disabled=decline.disabled=!ready();body.append(accept,decline);return;
  }
  if(x.membership!=='accepted')return;
  body.append(el('h3',x.status==='complete'?'Final standings':'Standings'));
  if(x.status==='complete'&&standings.length&&Number(standings[0].total)>0){
   const winners=standings.filter(p=>Number(p.total)===Number(standings[0].total));
   const celebration=el('div',undefined,'cfWinnerBanner');
   const trophy=el('span','🏆','cfWinnerTrophy');trophy.setAttribute('aria-hidden','true');
   const copy=el('div',undefined,'cfWinnerCopy');
   const mine=winners.some(p=>p.player_id===who.playerId);
   copy.append(el('small',winners.length>1?'Joint winners':mine?'You won!':'Challenge winner','cfWinnerLabel'),el('strong',winners.map(p=>p.username).join(' & ')),el('small',winners[0].total+' pts','cfWinnerScore'));
   celebration.append(trophy,copy);body.append(celebration);
  }
  if(!standings.length)body.append(el('p','No verified results yet.','abHint'));
  else {
   const table=el('div',undefined,'cfStandings');
   for(const [i,p] of standings.entries()){
    const r=el('details',undefined,'cfStanding'),summary=el('summary');
    const rank=1+standings.filter(q=>Number(q.total)>Number(p.total)).length;
    const awarded=x.status==='complete'&&Number(p.total)>0&&rank<=3;
    const winner=awarded&&rank===1,shared=winner&&standings.filter(q=>Number(q.total)===Number(p.total)).length>1;
    const place=el('span',String(rank),'cfStandingPlace');
    if(awarded){
     r.classList.add('cfPodium','cfPodium'+rank);
     const trophy=el('span','🏆','cfPodiumTrophy');trophy.setAttribute('aria-hidden','true');
     place.append(trophy);
    }
    const name=el('span',undefined,'cfStandingName');name.append(el('strong',p.username));
    if(winner)name.append(el('small',shared?'Joint winner':'Winner','cfWinnerLabel'));
    summary.append(place,name,el('strong',p.total+' pts','cfStandingPoints'));
    r.append(summary);
    for(const g of x.games||[]){const result=gameStanding(p,g.position),finished=gameProgress(standings,g.position),line=el('div',undefined,'cfStandingGame');line.append(el('span',names[g.game]||g.game));const score=gameResult(g.game,result);line.append(el('small',result?.rank!=null?[score,placeText(result,finished)].filter(Boolean).join(' · '):'Not completed','abHint'));r.append(line);}
    table.append(r);
   }
   body.append(table,el('small',x.status==='complete'?'Tap a player to see individual game results.':'Running standings · tap a player for game results','abHint'));
  }
  body.append(el('h3','Participants'));
  for(const m of x.members||[]){const r=el('div',undefined,'cfParticipant');r.append(el('strong',m.username||'Invitation link seat'),el('p',m.status+' · '+(Number(m.cost)===0?'Free':m.payer==='host'?'Host sponsored':m.payer==='free'?'Free':'Self funded'),'abHint'));if(m.token)r.append(btn('Share invitation link',share(m.token)));if(x.host_id===who.playerId&&m.status==='invited'&&x.status==='active'){const b=btn('Cancel invitation',()=>void run(async()=>{await rpc('cancel_invite',{challenge_id:x.id,member_id:m.id});await details(x.id);}));b.disabled=!ready();r.append(b);}body.append(r);}
  if(x.status==='ended'){const b=btn('Finalise challenge',()=>void run(async()=>{await rpc('finalise',{challenge_id:x.id});await details(x.id);}));b.disabled=!ready();body.append(b);}
  if(x.status==='complete'){const b=btn(settings?.trial?'Rematch ›':'Rematch · ◉ '+(settings?.rematch_price??10)+' per paid player',()=>showForm(x));b.disabled=!ready();body.append(b);}
  if(x.status==='active'&&!settings?.trial)body.append(el('p','Challenge game entry opens once the individual games are integrated.','abHint'));
 }
 async function list(kind){
  const titles={active:'My Active Challenges',invites:'Invitations',history:'Previous Challenges'};
  const k=showPane(titles[kind]);body.append(el('p','Loading…','abHint'));
  if(!registered){body.replaceChildren(el('p','Sign in to access your challenges.','abHint'));return;}
  const rows=await rpc('list');if(!safe()||viewEpoch!==k)return;
  const filtered=rows.filter(x=>kind==='active'?x.membership==='accepted'&&x.status==='active':kind==='invites'?x.membership==='invited'&&x.status==='active':x.membership==='accepted'&&x.status!=='active');
  body.replaceChildren();if(!filtered.length)body.append(el('p',kind==='active'?'No active challenges yet.':kind==='invites'?'No outstanding invitations.':'No completed challenges yet.','abHint'));
  for(const x of filtered){const r=el('div',undefined,'cfParticipant');r.append(el('strong',x.title),el('p','Host: '+x.host_username+' · '+(x.status==='complete'?'Completed':x.status==='ended'?'Time expired':remaining(x.deadline)),'abHint'));if(kind==='invites')r.append(el('p',entryText(x),'abHint'));r.append(btn('View challenge ›',()=>void run(()=>details(x.id))));body.append(r);}
 }
 async function submit(payload){
  if(!ready())throw Error('Challenge entry is not yet enabled.');
  await run(async()=>{
   const prev=getPending();const p=prev||{...payload,id:stamp(),participants:payload.participants.map(x=>({...x,id:stamp()}))};
   setPending(p);
   try{const r=await rpc('create_bundle',p);setPending(null);await details(r.id);}
   catch(e){if(typeof e.code==='string'&&/^(22|23|42|P0001)/.test(e.code))setPending(null);throw e;}
  });
 }
 function review(data){
  const match=data.parent?[]:data.games.map(gameReady);
  const valid=ready()&&(data.parent||match.every(Boolean))&&data.participants.length>0;
  create.disabled=!valid;create.textContent=valid?'Create Challenge ›':'Create Challenge · Coming soon';
  create.onclick=valid?()=>void submit({title:data.title,hours:data.hours,free:data.free,...(data.parent?{parent:data.parent}:{games:match.map(x=>x.id)}),participants:data.participants.map(p=>({sponsor:p.sponsor,...(p.username?{username:p.username}:{})}))}):null;
 }
 async function incoming(){
  let t;try{t=root.sessionStorage.getItem(inviteKey);}catch(_){}
  if(!t||!uuid.test(t)||!registered)return;
  const k=showPane('Challenge invitation');body.append(el('p','Checking invitation…','abHint'));
  const x=await rpc('link_preview',{token:t});if(!safe()||viewEpoch!==k)return;
  if(x.status==='accepted'){root.sessionStorage.removeItem(inviteKey);await details(x.challenge_id);return;}
  body.replaceChildren(el('strong',x.title),el('p','Host: '+x.host_username),el('p','Deadline: '+date(x.deadline),'abHint'),el('p',entryText(x)));
  const b=btn(x.payer==='self'&&Number(x.cost)>0?'Accept · ◉ '+x.cost:'Accept invitation',()=>void run(async()=>{const r=await rpc('accept_link',{token:t});root.sessionStorage.removeItem(inviteKey);await details(r.challenge_id);}),'cfPrimary');b.disabled=!ready();
  body.append(b,btn('Dismiss',()=>{root.sessionStorage.removeItem(inviteKey);home();}));
 }
 back.onclick=ev=>{if(pending||mode!=='hub'){ev.preventDefault();if(!pending){if(mode==='game'&&trialReturn){const id=trialReturn;void run(()=>details(id));}else home();}}};
 $('cfHubCreate').onclick=()=>void run(async()=>{await refreshSettings();if(safe())showForm();});
 $('cfHubActive').onclick=()=>void run(()=>list('active'));
 $('cfHubInvitations').onclick=()=>void run(()=>list('invites'));
 $('cfHubHistory').onclick=()=>void run(()=>list('history'));
 home();
 void (async()=>{await refreshSettings();if(!safe())return;const prior=getPending();if(prior&&ready()){const k=showPane('Unconfirmed challenge');body.append(el('p','The previous creation request has not been confirmed. Retry the same request to avoid duplicate payments.','abHint'),btn('Retry creation',()=>void submit(prior)));return;}try{const u=new URL(root.location.href),id=u.searchParams.get('challenge_id');if(id&&uuid.test(id)&&registered){await run(()=>details(id));return;}}catch(_){}await run(incoming);})();
 return Object.freeze({review,settings:()=>settings,ready});
}
root.GridChallengeHub=Object.freeze({mount,portal,remember});
if(typeof module==='object'&&module.exports)module.exports={portal,remaining,gameResult,gameStanding,gameProgress,placeText};
})(globalThis);
