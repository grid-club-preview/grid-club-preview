/* Friends Challenge composer. Submission is gated by the server portal. */
(function(root){
'use strict';
const doc=root.document,$=id=>doc.getElementById(id);
const games=[
 {id:'dot',name:'Dot Trails',icon:'●',choices:['Easy','Medium','Hard','Expert']},
 {id:'pipe',name:'Pipe Shift',icon:'┐',choices:['Beginner','Advanced','Expert']},
 {id:'zero',name:'Zero Down',icon:'0',choices:['Beginner','Apprentice','Medium','Hard','Expert','Fiendish']},
 {id:'blocks',name:'Blocks Out',icon:'▦',choices:['Beginner','Easy','Medium','Hard','Expert','Fiendish']},
 {id:'word',name:'Word Rescue',icon:'W',choices:['Standard']},
 {id:'wordsdown',name:'Words Down',icon:'▤',choices:['Easy','Medium','Hard']},
 {id:'starting_grid',name:'Starting Grid',icon:'🏁',choices:['Existing circuit','Custom circuit']},
 {id:'towers',name:'Towers',icon:'▥',choices:['Standard']},
 {id:'power_towers',name:'Power Towers',icon:'ϟ',choices:['Standard']}
];
const circuits=[['beginner','Beginner Circuit'],['coastal','Coastal Circuit'],['river-run','River Run'],['desert-ride','Dune Buggy'],['alpine','Peak-a-Boo'],['city-streets','Block Party'],['harbour','Dock & Roll'],['loop-under','Double Take'],['volcano','Lava Later'],['grand-prix','Grand Finale']];
const cars=[['club','Go Kart'],['sport','Sport'],['gt','GT'],['formula','Formula']];
const node=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(text,fn,cls='abSecondary')=>{const n=node('button',text,cls);n.type='button';n.addEventListener('click',fn);return n;};
function choice(label,values,selected,onchange){
 const wrap=node('label',label,'cfField'),s=node('select');for(const item of values){const [value,text]=Array.isArray(item)?item:[item,item];const o=node('option',text);o.value=value;s.append(o);}s.value=String(selected);s.addEventListener('change',()=>onchange(s.value));wrap.append(s);return wrap;
}
function pricing(participants,free,price=20,allowance=4){let freeSeats=free?allowance:0,host=0,others=0;for(const p of [{sponsor:true},...participants]){if(freeSeats>0){freeSeats--;continue;}if(p.sponsor)host+=price;else others+=price;}return {host,others};}
function mount(who,client){
 if(!$('cfForm'))return;
 $('cfForm').hidden=true;
 const registered=who.kind==='account'&&!!client;
 $('cfGuest').hidden=registered;
 const selected=new Map(),participants=[],available=[];let rematch=null,hub=null,settings=null;
 const status=$('cfStatus'),name=$('cfName'),duration=$('cfDuration'),free=$('cfFree'),review=$('cfReview');
 const say=t=>{status.textContent=t;status.hidden=!t;};
 const price=()=>rematch?(settings?.rematch_price??10):(settings?.entry_price??20);
 const costs=()=>pricing(participants,free.checked,price(),settings?.free_seats??4);
 const maxGames=()=>settings?.max_games??4,maxParticipants=()=>settings?.max_participants??8;
 const availableGames=()=>settings?.trial?games.map(g=>({...g,choices:(settings.catalog||[]).filter(c=>c.game===g.id).map(c=>c.difficulty)})).filter(g=>g.choices.length):games;
 function update(){
  const {host,others}=costs();$('cfHostCost').textContent='◉ '+host;$('cfOtherCost').textContent='◉ '+others;
  $('cfGameCount').textContent=selected.size+' of '+maxGames();$('cfParticipantCount').textContent=(participants.length+1)+' of '+maxParticipants();
  review.disabled=!selected.size||!participants.length||!name.value.trim();
  $('cfReviewPanel').hidden=true;const create=$('cfCreate');if(create)create.disabled=true;
 }
 function renderGames(){
  const list=$('cfSelectedGames'),picker=$('cfGamePicker');list.replaceChildren();picker.replaceChildren();
  if(rematch){for(const config of selected.values())list.append(node('p',(games.find(g=>g.id===config.game)?.name||config.game)+' · '+config.difficulty));picker.append(node('small','Rematch keeps the game choices and difficulties.','abHint'));return;}
  for(const g of availableGames()){const add=button(g.icon+'  '+g.name,()=>{if(selected.size>=maxGames()||selected.has(g.id))return;selected.set(g.id,{game:g.id,difficulty:g.choices[0],circuit:'beginner',car:'club',laps:2,corners:10,feature:'none',profile:'balanced',gearCount:2});renderGames();update();},'cfGamePick');add.disabled=selected.has(g.id)||selected.size>=maxGames();picker.append(add);}
  if(!selected.size)list.append(node('p','Select up to '+maxGames()+' different games from the available catalogue.','abHint'));
  for(const [id,config] of selected){const g=availableGames().find(x=>x.id===id),card=node('div',undefined,'cfSelected'),head=node('div',undefined,'cfGameHead');head.append(node('strong',g.icon+'  '+g.name),button('Remove',()=>{selected.delete(id);renderGames();update();},'cfSmall'));card.append(head);
   if(g.choices.length===1)card.append(node('p',g.choices[0],'abHint'));else if(g.choices.length>1)card.append(choice(id==='starting_grid'?'Circuit type':'Difficulty',g.choices,config.difficulty,v=>{config.difficulty=v;renderGames();update();}));
   if(id==='starting_grid'){
    if(config.difficulty==='Existing circuit'){card.append(choice('Circuit',circuits,config.circuit,v=>{config.circuit=v;update();}),choice('Car',cars,config.car,v=>{config.car=v;update();}));card.append(node('small','Circuit and car access will be checked when challenges launch.','abHint'));}
    else{card.append(choice('Laps',[1,2,3].map(String),config.laps,v=>{config.laps=Number(v);update();}),choice('Corners',[6,8,10,12,14,16].map(String),config.corners,v=>{config.corners=Number(v);update();}),choice('Special feature',[['none','None'],['chicane','Chicane'],['bridge','Bridge']],config.feature,v=>{config.feature=v;update();}),choice('Vehicle handling',['forgiving','balanced','sport'],config.profile,v=>{config.profile=v;update();}),choice('Gears',['1','2','3'],config.gearCount,v=>{config.gearCount=Number(v);update();}));}
   }
   list.append(card);
  }
 }
 const methods=[['cfMethodFriends','cfAddFriendsPanel'],['cfMethodUsername','cfAddUsernamePanel'],['cfMethodLink','cfAddLinkPanel']];
 function selectMethod(id){
  for(const [buttonId,panelId] of methods){const active=buttonId===id;$(buttonId).setAttribute('aria-pressed',String(active));$(panelId).hidden=!active;}
  say('');
 }
 for(const [id] of methods)$(id).onclick=()=>selectMethod(id);
 function addParticipant(p){
  if(participants.length>=maxParticipants()-1){say('A challenge can contain up to '+maxParticipants()+' participants.');return false;}
  if(p.username&&participants.some(q=>q.username?.toLowerCase()===p.username.toLowerCase())){say('This player is already selected.');return false;}
  participants.push({...p,sponsor:true});say('');renderParticipants();update();return true;
 }
 function renderParticipants(){
  const list=$('cfParticipants'),friends=$('cfFriendSelect');list.replaceChildren();friends.replaceChildren();
  const host=node('div',undefined,'cfParticipant');host.append(node('strong','You (Host)'),node('small','Host entry','abHint'));list.append(host);
  for(const p of participants){const r=node('div',undefined,'cfParticipant'),h=node('div',undefined,'cfGameHead');h.append(node('strong',p.username||'Invitation link seat'),button('Remove',()=>{participants.splice(participants.indexOf(p),1);renderParticipants();update();},'cfSmall'));r.append(h);if(settings?.trial)r.append(node('small','Free trial entry','abHint'));else r.append(choice('Entry payment',[['host','I’ll cover their entry'],['self','They cover their own entry']],p.sponsor?'host':'self',v=>{p.sponsor=v==='host';update();}));list.append(r);}
  if(available.length){for(const p of available){const added=participants.some(q=>q.player_id===p.player_id||q.username?.toLowerCase()===p.username.toLowerCase());const b=button('',()=>addParticipant({username:p.username,player_id:p.player_id}),'cfFriendPick');const mark=node('span',added?'✓':'+','cfFriendMark');mark.setAttribute('aria-hidden','true');b.append(node('span',p.username,'cfFriendName'),mark);b.setAttribute('aria-label',p.username+(added?', already added':', add participant'));b.disabled=participants.length>=maxParticipants()-1||added;friends.append(b);}}else friends.append(node('small',registered?'No accepted friends loaded. Try By usernames or By share link.':'Sign in to load your Griddi Friends.','abHint'));
  $('cfAddUsername').disabled=$('cfAddLink').disabled=participants.length>=maxParticipants()-1;
 }
 $('cfUsernameForm').onsubmit=e=>{e.preventDefault();const field=$('cfUsername'),username=field.value.trim();if(!/^[A-Za-z][A-Za-z0-9]{2,23}$/.test(username)){say('Enter a valid Griddi username.');return;}if(addParticipant({username}))field.value='';};
 $('cfAddLink').onclick=()=>addParticipant({link:true});
 name.addEventListener('input',update);duration.addEventListener('change',update);free.addEventListener('change',update);
 review.onclick=()=>{
  if(review.disabled)return;
  const p=$('cfReviewPanel'),list=$('cfReviewDetails');list.replaceChildren();
  list.append(node('strong',name.value.trim()),node('p',selected.size+' games · '+(participants.length+1)+' players · '+duration.options[duration.selectedIndex].textContent));
  for(const c of selected.values()){const g=games.find(x=>x.id===c.game);const text=c.game==='starting_grid'?(c.difficulty==='Custom circuit'?c.corners+' corners · '+c.laps+' laps · '+c.feature:c.circuit+' · '+c.car):c.difficulty;list.append(node('p',g.name+' · '+text));}
  const cost=costs();list.append(node('p','Estimated entry: you ◉ '+cost.host+' · other players ◉ '+cost.others));p.hidden=false;hub?.review({title:name.value.trim(),hours:Number(duration.value),free:free.checked,parent:rematch?.id,games:[...selected.values()],participants:participants.map(x=>({...x}))});p.scrollIntoView({block:'nearest',behavior:'smooth'});
 };
 function openComposer(previous,serverSettings){
  settings=serverSettings;rematch=previous;selected.clear();participants.splice(0);$('cfUsername').value='';selectMethod('cfMethodFriends');name.value=previous?('Rematch: '+previous.title).slice(0,60):'';duration.value='72';free.checked=false;free.disabled=!!settings&&!settings.free_available;free.closest('label').hidden=!!settings?.trial;
  $('cfEntryPolicy').textContent=settings?.trial?'Free restricted beta trial. No Club Credits or weekly hosting allowance used.':price()+' Club Credits per paid participant. '+(rematch?'Rematch keeps the game choices. ':'Rematches: '+(settings?.rematch_price??10)+' credits per paid participant. ')+'No prizes.';
  if(previous){for(const g of previous.games||[])selected.set(g.game,{game:g.game,difficulty:g.difficulty});for(const m of previous.members||[]){if(m.status==='accepted'&&m.id!==previous.member_id&&m.username&&participants.length<maxParticipants()-1)participants.push({username:m.username,sponsor:true});}}
  renderGames();renderParticipants();update();
 }
 hub=root.GridChallengeHub?.mount(who,client,openComposer)||null;
 if(!hub){$('cfForm').hidden=false;openComposer(null,null);}
 if(registered){void (async()=>{try{const {data,error}=await client.rpc('gc_social',{p_action:'list',p_args:{}});if(error||root.GridAccountBetaLocked||root.GridAccountPinnedPlayer!==who.playerId)return;available.push(...data.filter(p=>p.status==='accepted'));renderParticipants();}catch(_){say('Friends list unavailable; you can enter usernames manually.');}})();}
}
root.GridChallengeDraft=Object.freeze({mount,pricing});
if(typeof module==='object'&&module.exports)module.exports={pricing};
})(globalThis);
