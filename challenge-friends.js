/* Friends Challenge setup prototype: no challenge RPC, no wallet debit, no invitation send. */
(function(root){
'use strict';
const doc=root.document,$=id=>doc.getElementById(id);
const games=[
 {id:'dot',name:'Dot Trails',icon:'●',choices:['Easy','Medium','Hard','Expert']},
 {id:'pipe',name:'Pipe Shift',icon:'┐',choices:['Beginner','Advanced','Expert']},
 {id:'zero',name:'Zero Down',icon:'0',choices:['Beginner','Apprentice','Medium','Hard','Expert','Fiendish']},
 {id:'blocks',name:'Blocks Out',icon:'▦',choices:['Beginner','Easy','Medium','Hard','Expert','Fiendish']},
 {id:'word',name:'Word Rescue',icon:'W',choices:['Standard']},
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
function pricing(participants,free){let freeSeats=free?4:0,host=0,others=0;for(const p of [{sponsor:true},...participants]){if(freeSeats>0){freeSeats--;continue;}if(p.sponsor)host+=20;else others+=20;}return {host,others};}
function mount(who,client){
 if(!$('cfForm'))return;
 $('cfForm').hidden=false;
 const registered=who.kind==='account'&&!!client;
 $('cfGuest').hidden=registered;
 const selected=new Map(),participants=[],available=[];
 const status=$('cfStatus'),name=$('cfName'),duration=$('cfDuration'),free=$('cfFree'),review=$('cfReview');
 const say=t=>{status.textContent=t;status.hidden=!t;};
 function update(){
  const {host,others}=pricing(participants,free.checked);$('cfHostCost').textContent='◉ '+host;$('cfOtherCost').textContent='◉ '+others;
  $('cfGameCount').textContent=selected.size+' of 4';$('cfParticipantCount').textContent=(participants.length+1)+' of 8';
  review.disabled=!selected.size||!participants.length||!name.value.trim();
  $('cfReviewPanel').hidden=true;
 }
 function renderGames(){
  const list=$('cfSelectedGames'),picker=$('cfGamePicker');list.replaceChildren();picker.replaceChildren();
  for(const g of games){const add=button(g.icon+'  '+g.name,()=>{if(selected.size>=4||selected.has(g.id))return;selected.set(g.id,{game:g.id,difficulty:g.choices[0],circuit:'beginner',car:'club',laps:2,corners:10,feature:'none',profile:'balanced',gearCount:2});renderGames();update();},'cfGamePick');add.disabled=selected.has(g.id)||selected.size>=4;picker.append(add);}
  if(!selected.size)list.append(node('p','Select up to four different games from Puzzle Deck or Arcade.','abHint'));
  for(const [id,config] of selected){const g=games.find(x=>x.id===id),card=node('div',undefined,'cfSelected'),head=node('div',undefined,'cfGameHead');head.append(node('strong',g.icon+'  '+g.name),button('Remove',()=>{selected.delete(id);renderGames();update();},'cfSmall'));card.append(head);
   if(g.choices.length>1)card.append(choice(id==='starting_grid'?'Circuit type':'Difficulty',g.choices,config.difficulty,v=>{config.difficulty=v;renderGames();update();}));
   if(id==='starting_grid'){
    if(config.difficulty==='Existing circuit'){card.append(choice('Circuit',circuits,config.circuit,v=>{config.circuit=v;update();}),choice('Car',cars,config.car,v=>{config.car=v;update();}));card.append(node('small','Circuit and car access will be checked when challenges launch.','abHint'));}
    else{card.append(choice('Laps',[1,2,3].map(String),config.laps,v=>{config.laps=Number(v);update();}),choice('Corners',[6,8,10,12,14,16].map(String),config.corners,v=>{config.corners=Number(v);update();}),choice('Special feature',[['none','None'],['chicane','Chicane'],['bridge','Bridge']],config.feature,v=>{config.feature=v;update();}),choice('Vehicle handling',['forgiving','balanced','sport'],config.profile,v=>{config.profile=v;update();}),choice('Gears',['1','2','3'],config.gearCount,v=>{config.gearCount=Number(v);update();}));}
   }
   list.append(card);
  }
 }
 function addParticipant(p){
  if(participants.length>=7){say('A challenge can contain up to eight participants.');return;}
  if(p.username&&participants.some(q=>q.username?.toLowerCase()===p.username.toLowerCase())){say('This player is already selected.');return;}
  participants.push({...p,sponsor:true});say('');renderParticipants();update();
 }
 function renderParticipants(){
  const list=$('cfParticipants'),friends=$('cfFriendSelect');list.replaceChildren();friends.replaceChildren();
  const host=node('div',undefined,'cfParticipant');host.append(node('strong','You (Host)'),node('small','Host entry','abHint'));list.append(host);
  for(const p of participants){const r=node('div',undefined,'cfParticipant'),h=node('div',undefined,'cfGameHead');h.append(node('strong',p.username||'Invitation link seat'),button('Remove',()=>{participants.splice(participants.indexOf(p),1);renderParticipants();update();},'cfSmall'));r.append(h,choice('Entry payment',[['host','I’ll cover their entry'],['self','They cover their own entry']],p.sponsor?'host':'self',v=>{p.sponsor=v==='host';update();}));list.append(r);}
  if(available.length){for(const p of available){const b=button(p.username+' +',()=>addParticipant({username:p.username,player_id:p.player_id}),'cfFriendPick');b.disabled=participants.length>=7||participants.some(q=>q.player_id===p.player_id||q.username?.toLowerCase()===p.username.toLowerCase());friends.append(b);}}else friends.append(node('small',registered?'No accepted friends loaded. You can enter a username.':'Sign in to load your Griddi Friends.','abHint'));
 }
 $('cfAddUsername').onclick=()=>{const field=$('cfUsername'),username=field.value.trim();if(!/^[A-Za-z][A-Za-z0-9]{2,23}$/.test(username)){say('Enter a valid Griddi username.');return;}addParticipant({username});field.value='';};
 $('cfAddLink').onclick=()=>addParticipant({link:true});
 name.addEventListener('input',update);duration.addEventListener('change',update);free.addEventListener('change',update);
 review.onclick=()=>{
  if(review.disabled)return;
  const p=$('cfReviewPanel'),list=$('cfReviewDetails');list.replaceChildren();
  list.append(node('strong',name.value.trim()),node('p',selected.size+' games · '+(participants.length+1)+' players · '+duration.options[duration.selectedIndex].textContent));
  for(const c of selected.values()){const g=games.find(x=>x.id===c.game);const text=c.game==='starting_grid'?(c.difficulty==='Custom circuit'?c.corners+' corners · '+c.laps+' laps · '+c.feature:c.circuit+' · '+c.car):c.difficulty;list.append(node('p',g.name+' · '+text));}
  const cost=pricing(participants,free.checked);list.append(node('p','Estimated entry: you ◉ '+cost.host+' · other players ◉ '+cost.others));p.hidden=false;p.scrollIntoView({block:'nearest',behavior:'smooth'});
 };
 renderGames();renderParticipants();update();
 if(registered){void (async()=>{try{const {data,error}=await client.rpc('gc_social',{p_action:'list',p_args:{}});if(error||root.GridAccountBetaLocked||root.GridAccountPinnedPlayer!==who.playerId)return;available.push(...data.filter(p=>p.status==='accepted'));renderParticipants();}catch(_){say('Friends list unavailable; you can enter usernames manually.');}})();}
}
root.GridChallengeDraft=Object.freeze({mount,pricing});
if(typeof module==='object'&&module.exports)module.exports={pricing};
})(globalThis);
