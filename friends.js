/* Friends and persistent social inbox; never changes the local credit ledger. */
(function(root){
'use strict';
const doc=root.document;
const el=id=>doc.getElementById(id);
const make=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const linkKey='griddi-friend-invite-v1';
const labels={friend_request:'Friend request',friend_accepted:'Friend request accepted',challenge_invite:'Challenge invitation',challenge_accepted:'Challenge accepted',challenge_complete:'Challenge completed',challenge_reminder:'Challenge reminder',duel_invite:'Duel invitation',head2head_beaten:'Went Head2Head and beat your time.'};
function rememberLink(){
 try{const u=new URL(root.location.href),token=u.searchParams.get('friend');if(token&&uuid.test(token)){root.sessionStorage.setItem(linkKey,token);u.searchParams.delete('friend');root.history.replaceState(null,'',u.pathname+u.search+u.hash);}}catch(_){}
}
rememberLink();
function mount(who,client){
 const panel=el('gcFriendsPanel'),inbox=el('gcSocialInbox'),home=el('accountBetaProfile'),arcade=doc.querySelector('.arcadeBrand');
 const status=el('gcFriendsStatus'),inboxStatus=el('gcInboxStatus');
 if(!panel&&!home&&!arcade)return;
 if(panel)panel.hidden=false;
 if(who.kind!=='account'||!client){
  if(panel){el('gcFriendsGuest').hidden=false;el('gcFriendsGuest').textContent=who.kind==='account'?'Friends unavailable offline. Reconnect and reload.':'Sign in or create an account to add friends and receive invitations.';el('gcFriendsBody').hidden=true;}
  return;
 }
 if(panel){el('gcFriendsGuest').hidden=true;el('gcFriendsBody').hidden=false;inbox.hidden=false;}
 let pending=false,refreshing=null,disposed=false,epoch=0;
 const noticeToggle=el('gcHomeNoticeToggle'),preview=el('gcHomeNoticePreview'),previewItems=el('gcHomeNoticeItems');
 function closePreview(focus=false){if(!preview||!noticeToggle)return;preview.hidden=true;if(noticeToggle.textContent==='0')noticeToggle.hidden=true;noticeToggle.setAttribute('aria-expanded','false');if(focus&&!noticeToggle.hidden)noticeToggle.focus();}
 if(noticeToggle&&preview){
  noticeToggle.onclick=()=>{if(!current())return;if(!preview.hidden){closePreview();return;}preview.hidden=false;noticeToggle.setAttribute('aria-expanded','true');void refresh(true);};
  el('gcHomeNoticeClose').onclick=()=>closePreview(true);
  doc.addEventListener('click',e=>{if(!preview.hidden&&!preview.contains(e.target)&&!noticeToggle.contains(e.target))closePreview();});
  doc.addEventListener('keydown',e=>{if(e.key==='Escape'&&!preview.hidden)closePreview(true);});
 }
 if(inbox&&new URL(root.location.href).searchParams.get('inbox')==='1'){inbox.open=true;root.requestAnimationFrame(()=>inbox.scrollIntoView({block:'start'}));}
 const current=()=>!disposed&&!root.GridAccountBetaLocked&&root.GridAccountPinnedPlayer===who.playerId;
 const check=async()=>{if(!current())throw Error('Account changed.');const {data,error}=await client.auth.getSession();if(error||data.session?.user?.id!==who.playerId||data.session.user.is_anonymous!==false)throw Error('Account changed.');};
 async function rpc(action,args={}){
  await check();
  const {data,error}=await client.rpc('gc_social',{p_action:action,p_args:args});
  if(!current())throw Error('Account changed.');
  if(error)throw Error(error.message||'Friends unavailable.');
  return data;
 }
 const message=(s='',notice=false)=>{const target=notice?inboxStatus:status;if(target&&current()){target.textContent=s;target.hidden=!s;}};
 function action(label,fn,notice=false){const b=make('button',label,'abSecondary gcSocialAction');b.type='button';b.addEventListener('click',()=>void run(fn,notice));return b;}
 function row(parent,title,sub,buttons=[],inline=false){
  const r=make('div',undefined,inline?'gcSocialRow gcSocialFriendRow':'gcSocialRow'),copy=make('div',undefined,'gcSocialCopy');copy.append(make('strong',title),make('small',sub));r.append(copy);
  if(buttons.length){const a=make('div',undefined,'gcSocialActions');a.append(...buttons);r.append(a);}
  parent.append(r);
 }
 const args=p=>({player_id:p.player_id});
 function renderFriends(list,blocks){
  const target=el('gcFriendsList'),blocked=el('gcBlockedList');target.replaceChildren();blocked.replaceChildren();
  if(!list.length)target.append(make('p','No friends or requests yet.','abHint'));
  for(const p of list){
   const remove=action(p.status==='accepted'?'Remove':p.outgoing?'Cancel':'Decline',async()=>{if(p.status==='accepted'&&!root.confirm('Remove '+p.username+' from your friends?'))return;await rpc('remove',args(p));});
   const block=action('Block',async()=>{if(root.confirm('Block '+p.username+'?'))await rpc('block',args(p));});
   const buttons=p.status==='pending'&&!p.outgoing?[action('Accept',()=>rpc('accept',args(p))),remove,block]:[remove,block];
   row(target,p.username,p.status==='accepted'?'Friend':p.outgoing?'Request sent':'Incoming request',buttons,p.status==='accepted');
  }
  if(!blocks.length)blocked.append(make('p','No blocked players.','abHint'));
  for(const p of blocks)row(blocked,p.username,'Blocked',[action('Unblock',()=>rpc('unblock',args(p)))]);
  el('gcFriendsCount').textContent=String(list.filter(p=>p.status==='accepted').length);
 }
 function renderNotices(list,friends=[]){
  const unseen=list.filter(n=>!n.read_at),unread=unseen.length;
  if(home){home.textContent='My Griddi';home.setAttribute('aria-label','My Griddi');}
  if(noticeToggle&&previewItems){
   noticeToggle.hidden=unread===0&&preview.hidden;
   noticeToggle.textContent=unread>99?'99+':String(unread);
   noticeToggle.setAttribute('aria-label',unread+' unread notification'+(unread===1?'':'s'));
   previewItems.replaceChildren();
   if(!unread)previewItems.append(make('p','No unread notifications.','gcHomeNoticeEmpty'));
   else for(const n of unseen.slice(0,6)){const item=make('div',undefined,'gcHomeNoticeItem');item.append(make('strong',n.username||'Griddi'),make('small',labels[n.kind]||'Notification'));previewItems.append(item);}
   if(unread>6)previewItems.append(make('small','+'+(unread-6)+' more unread','gcHomeNoticeEmpty'));
  }
  if(arcade){arcade.classList.toggle('gcSocialUnread',unread>0);arcade.setAttribute('aria-label',unread?'My Griddi, '+unread+' unread notifications':'My Griddi');}
  if(!inbox)return;
  el('gcInboxCount').textContent=String(unread);
  const target=el('gcInboxList');target.replaceChildren();
  if(!list.length)target.append(make('p','No notifications yet.','abHint'));
  for(const n of list){
   const incoming=n.kind==='friend_request'&&friends.find(p=>p.player_id===n.actor&&p.status==='pending'&&!p.outgoing);
   let buttons=[];
   if(incoming){
    buttons=[action('Accept',()=>rpc('accept',args(incoming)),true),action('Decline',async()=>{
     const latest=await rpc('list');
     if(!latest.some(p=>p.player_id===incoming.player_id&&p.status==='pending'&&!p.outgoing))return;
     await rpc('remove',args(incoming));
    },true)];
   }else if(n.kind==='head2head_beaten'&&uuid.test(n.object_id||'')){buttons=[action('Race again ›',async()=>{if(!n.read_at)await rpc('mark_read',{id:n.id});root.location.assign('./starting-grid.html?head2head='+encodeURIComponent(n.object_id));},true)];if(!n.read_at)buttons.push(action('Mark read',()=>rpc('mark_read',{id:n.id}),true));}else if(n.kind.startsWith('challenge_')&&n.object_id&&uuid.test(n.object_id)){buttons=[action('View challenge',async()=>{await rpc('mark_read',{id:n.id});root.location.assign('./challenge-friends.html?challenge_id='+encodeURIComponent(n.object_id));},true)];}else if(!n.read_at)buttons=[action('Mark read',()=>rpc('mark_read',{id:n.id}),true)];
   row(target,n.username,labels[n.kind]||'Notification',buttons,true);
  }
 }
 async function refresh(force=false){
  if(!current()||doc.hidden||(!force&&pending))return;
  if(refreshing){if(!force)return;await refreshing;if(!current()||doc.hidden)return;}
  const k=++epoch;
  refreshing=(async()=>{
   try{
    const data=await Promise.all([rpc('notifications'),...(panel?[rpc('list'),rpc('blocked')]:[])]);
    if(!current()||k!==epoch)return;
    renderNotices(data[0],data[1]||[]);if(panel)renderFriends(data[1],data[2]);
   }catch(e){if(panel)message('Friends unavailable. Reconnect and try again.');}
  })();
  try{await refreshing;}finally{refreshing=null;}
 }
 async function run(fn,notice=false){
  if(pending||!current())return;pending=true;message('',notice);
  try{await fn();if(current())await refresh(true);}
  catch(e){message(e.message||'Could not complete request.',notice);}
  finally{pending=false;}
 }
 if(panel){
  el('gcFriendsForm').addEventListener('submit',e=>{e.preventDefault();void run(async()=>{const input=el('gcFriendUsername'),username=input.value.trim();if(!/^[A-Za-z][A-Za-z0-9]{2,23}$/.test(username))throw Error('Enter a valid Griddi username.');await rpc('request',{username});input.value='';message('Friend request sent.');});});
  el('gcFriendsRefresh').onclick=()=>void refresh(true);
  el('gcFriendShare').onclick=()=>void run(async()=>{
   const {token}=await rpc('create_link');const u=new URL('my-griddi.html',root.location.href);u.searchParams.set('friend',token);
   const field=el('gcFriendLink');field.value=u.href;el('gcFriendLinkBox').hidden=false;
   try{if(root.navigator.share){await root.navigator.share({title:'Add me on Griddi',url:u.href});message('Friend link ready.');}else if(root.navigator.clipboard){await root.navigator.clipboard.writeText(u.href);message('Friend link copied.');}}catch(_){message('Copy the link below to share it.');}
  });
  let token;try{token=root.sessionStorage.getItem(linkKey);}catch(_){}
  if(token&&uuid.test(token)){
   panel.open=true;el('gcFriendInviteBox').hidden=false;
   el('gcFriendRedeem').onclick=()=>void run(async()=>{await rpc('redeem_link',{token});root.sessionStorage.removeItem(linkKey);el('gcFriendInviteBox').hidden=true;message('Friend request sent to your inviter.');});
   el('gcFriendDismiss').onclick=()=>{try{root.sessionStorage.removeItem(linkKey);}catch(_){}el('gcFriendInviteBox').hidden=true;};
  }
 }
 const timer=root.setInterval(()=>void refresh(),30000);
 doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)void refresh();});
 root.addEventListener('pagehide',e=>{if(!e.persisted){disposed=true;root.clearInterval(timer);}});
 void refresh();
}
root.GridSocial=Object.freeze({mount,rememberLink});
})(globalThis);
