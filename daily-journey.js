/* Grid Club v0.9.5 · shared device-local Daily Challenge journey */
(function(root){
 'use strict';
 const order=['dotTrails','pipeShift','wordRescue','zeroDown'];
 function activeOrder(){return order.concat(root.BlocksOutApp?.dailyReady?['blocksOut']:[],root.WordsDownApp?.dailyReady?['wordsDown']:[]);}
 const names={dotTrails:'Dot Trails',pipeShift:'Pipe Shift',wordRescue:'Word Rescue',zeroDown:'Zero Down',blocksOut:'Blocks Out',wordsDown:'Words Down'};
 const HUB_LABEL='More Daily Challenges ›';
 function label(){return HUB_LABEL;}
 function update(from,complete,nextId,doneId,menuId){
   const next=complete?nextGame(from):null;
   const button=document.getElementById(nextId),finished=document.getElementById(doneId),menu=document.getElementById(menuId);
   if(button){button.hidden=!complete;if(complete)button.textContent=HUB_LABEL;}
   if(finished){finished.hidden=!complete||!!next;finished.textContent='All Daily Challenges complete ✔️';}
   if(menu)menu.hidden=menu.dataset.deckBack==='true'?false:!complete;
   dailyPresentation(from,complete);
   return next;
 }
 function home(from){const apps={dotTrails:root.GridDotTrailsApp,pipeShift:root.PipeShiftApp,wordRescue:root.WordRescueApp,zeroDown:root.GridZeroApp,blocksOut:root.BlocksOutApp,wordsDown:root.WordsDownApp};apps[from]?.home?.();}
 const date=()=>new Date().toISOString().slice(0,10);
 function read(key){try{return JSON.parse((globalThis.GridPlayerStorage||localStorage).getItem(key)||'null')||{};}catch(_){return {};}}
 function status(){
   const day=date(),dot=read('gridclub-stats-v1').games?.dotTrails?.daily?.[day];
   const pipe=read('gridclub-pipeshift-progress-v1').daily?.[day];
   const word=read('gridclub-word-rescue-daily-v1')[day];
   const zero=read('gridclub-zero-daily-v1')[day],blocks=read('griddi-blocks-daily-v1')[day];const completed={wordsDown:!!read('griddi-words-down-daily-v1')[day]?.completed,blocksOut:!!blocks?.completed,dotTrails:!!dot,pipeShift:!!pipe?.completed,wordRescue:!!word?.completed,zeroDown:!!zero?.completed};
   const games=activeOrder();return {day,completed,count:games.filter(id=>completed[id]).length,total:games.length};
 }
 function nextGame(from){
   const s=status(),order=activeOrder(),index=order.indexOf(from);
   if(s.count===s.total)return null;
   const rotated=index<0?order:[...order.slice(index+1),...order.slice(0,index+1)];
   return rotated.find(id=>!s.completed[id])||null;
 }
 function remaining(){const s=status();return Math.max(0,s.total-s.count);}
 function remainingLabel(){const n=remaining();return n?`Daily Challenges remaining: ${n}`:'All Daily Challenges complete, more tomorrow';}
 function summary(){
   const s=status();
   return `${s.count}/${s.total} complete today · Dot Trails ${s.completed.dotTrails?'✓':'○'} · Pipe Shift ${s.completed.pipeShift?'✓':'○'} · Word Rescue ${s.completed.wordRescue?'✓':'○'} · Zero Down ${s.completed.zeroDown?'✓':'○'}${root.BlocksOutApp?.dailyReady?' · Blocks Out '+(s.completed.blocksOut?'✓':'○'):''}${root.WordsDownApp?.dailyReady?' · Words Down '+(s.completed.wordsDown?'✓':'○'):''}`;
 }
 // Central Daily Challenge hub. The existing per-game saved records remain authoritative.
 const hubRoutes={
   dotTrails:{roots:['difficultyScreen','randomScreen','gameScreen','dotDailyScreen','levelsScreen','statsScreen'],landing:'dotDailyScreen',back:'dotDailyBack',app:()=>root.GridDotTrailsApp,open:'openDaily'},
   pipeShift:{roots:['pipeShiftScreen'],landing:'pipe-daily',back:'pipeDailyBack',app:()=>root.PipeShiftApp,open:'dailyMenu'},
   wordRescue:{roots:['wordRescueScreen'],landing:'wrDaily',back:'wrBack',app:()=>root.WordRescueApp,open:'openDaily'},
   zeroDown:{roots:['gridZeroScreen'],landing:'gzdMenu',back:'gzBack',app:()=>root.GridZeroApp,open:'openDaily'},
   blocksOut:{roots:['blocksOutScreen'],landing:'boDaily',back:'boBack',app:()=>root.BlocksOutApp,open:'openDaily'},
   wordsDown:{roots:['wordsDownScreen'],landing:'wdMenu',back:'wdBack',app:()=>root.WordsDownApp,open:'openDaily'}
 };
 let hubOrigin=null,hubKey='',hubMounted=false;
 const weeklyMode=(d=date())=>root.GridClubCredits?.weeklyMode?.(d)===true;
 const weeklyHosts=['gcHubWeekly'];
 let weeklyRequest=null,weeklyFetchedAt=0;
 function weekStart(d=date()){const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()-((t.getUTCDay()+6)%7));return t.toISOString().slice(0,10);}
 function renderWeeklyPanels(){
   const enabled=weeklyMode(),account=root.GridAccountBetaKind==='account',state=root.GridAuthoritativeWalletSession?.state()?.weekly_reward;
   const week=weekStart(),fresh=state?.week_start===week,days=fresh&&Array.isArray(state.days)?state.days:[],awarded=fresh&&Array.isArray(state.awarded)?state.awarded:[],milestones=state?.milestones||[{days:5,reward:10},{days:7,reward:10}];
   for(const id of weeklyHosts){
     const host=el(id);if(!host)continue;host.hidden=!enabled;if(!enabled)continue;
     const key=JSON.stringify([account,week,days,awarded,milestones,!!state,fresh]);if(host.dataset.weeklyKey===key)continue;host.dataset.weeklyKey=key;
     if(!account){host.replaceChildren(node('p','Create an account to earn Daily challenge rewards','gcWeeklyGuest'));continue;}
     const title=node('strong','Weekly Rewards');
     const strip=node('div',undefined,'gcWeeklyDays');for(let i=0;i<7;i++){const t=new Date(week+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+i);const d=t.toISOString().slice(0,10),done=days.includes(d),cell=node('span',undefined,'gcWeeklyDay');cell.dataset.done=String(done);cell.setAttribute('aria-label',d+(done?' complete':' not complete'));cell.append(node('small',['M','T','W','T','F','S','S'][i]),node('b',done?'✓':'○'));strip.append(cell);}
     const rewards=node('div',undefined,'gcWeeklyMilestones');for(const m of milestones){const earned=awarded.some(a=>a.days===m.days),tile=node('div',undefined,'gcWeeklyMilestone');tile.dataset.earned=String(earned);tile.append(node('strong',(earned?'✓ ':'')+m.reward+' ◉'),node('small',m.days+' days · '+(earned?'Awarded':'Locked')));rewards.append(tile);}
     const next=milestones.find(m=>!awarded.some(a=>a.days===m.days)),status=node('p',!state||!fresh?'Weekly progress will appear after server confirmation.':next?('Complete '+Math.max(0,next.days-days.length)+' more day'+(next.days-days.length===1?'':'s')+' for your next reward'):'Weekly rewards earned ✓','gcWeeklyCopy');
     host.replaceChildren(title,strip,rewards,status);
   }
 }
 function refreshWeekly(){
   renderWeeklyPanels();const wallet=root.GridAuthoritativeWalletSession;
   if(!weeklyMode()||root.GridAccountBetaKind!=='account'||!wallet||root.GridAccountBetaLocked||weeklyRequest||Date.now()-weeklyFetchedAt<15000)return;
   weeklyFetchedAt=Date.now();weeklyRequest=Promise.resolve(wallet.profile()).then(renderWeeklyPanels).catch(()=>{}).finally(()=>{weeklyRequest=null;});
 }
 function visible(id){const x=el(id);return !!x&&!x.hidden&&!x.closest('[hidden]');}
 function clearHubOrigin(){hubOrigin=null;}
 function closeVisibleGames(){for(const route of Object.values(hubRoutes))if(route.roots.some(visible))route.app()?.home?.();}
 function renderHub(force=false){
   renderWeeklyPanels();if(!hubMounted)return;
   const s=status(),games=activeOrder(),key=s.day+':'+games.map(id=>id+Number(s.completed[id])).join(',');
   if(!force&&key===hubKey)return;hubKey=key;
   el('gcHubHomeCount').textContent=s.count+' of '+s.total+' complete';
   el('gcHubDate').textContent=new Date(s.day+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
   el('gcHubProgress').textContent=s.count+' of '+s.total+' complete';
   el('gcHubAllDone').hidden=s.count!==s.total;
   const grid=el('gcHubGrid');grid.replaceChildren();
   for(const id of games){
     const done=s.completed[id],btn=node('button',undefined,'gcHubTile');btn.type='button';btn.dataset.game=id;btn.dataset.complete=String(done);
     btn.setAttribute('aria-label',names[id]+(done?', completed. View result or practise':', not completed. Open daily challenge'));
     const picture=node('span',undefined,'gcHubGameIcon'),icon=el(icons[id])?.querySelector('.tileIcon')?.cloneNode(true);
     if(icon)picture.append(icon);
     const tick=node('span','✓','gcHubTick');tick.setAttribute('aria-hidden','true');tick.hidden=!done;
     btn.append(picture,node('strong',names[id]),node('small',done?'Complete':'Play today'),tick);
     btn.onclick=()=>openGame(id);grid.append(btn);
   }
 }
 function openHub(){
   if(!hubMounted||root.GridAccountBetaLocked)return false;
   closeVisibleGames();hubOrigin=null;el('home').hidden=true;el('gcDailyHub').hidden=false;renderHub(true);refreshWeekly();root.scrollTo?.(0,0);return true;
 }
 function closeHub(){
   if(!hubMounted)return false;
   hubOrigin=null;el('gcDailyHub').hidden=true;el('home').hidden=false;renderHub(true);root.scrollTo?.(0,0);return true;
 }
 function openGame(id){
   const route=hubRoutes[id],app=route?.app();if(!hubMounted||root.GridAccountBetaLocked||!activeOrder().includes(id)||typeof app?.[route.open]!=='function')return false;
   el('gcDailyHub').hidden=true;hubOrigin=id;app[route.open]();root.scrollTo?.(0,0);return true;
 }
 function backToHub(id){
   if(hubOrigin!==id||!visible(hubRoutes[id]?.landing))return false;
   return openHub();
 }
 // Reuse the My Griddi destination mark, without reloading the app or changing accounts.
 function deckButton(b){if(!b||b.dataset.deckBack==='true')return;b.dataset.deckBack='true';b.classList.add('gcDeckBack');const mark=node('span',undefined,'gcDeckBackMark'),img=node('img');img.src='icons/griddi-concept2-mint.svg';img.alt='';mark.append(img);b.replaceChildren(mark,node('span','Back to Puzzle Deck'));b.setAttribute('aria-label','Back to Puzzle Deck');}
 function mountDeckButtons(){
   const routes={dotTrails:['difficultyScreen','randomScreen','levelsScreen','statsScreen','dotDailyScreen'],pipeShift:['pipe-menu','pipe-daily','pipe-stats','pipe-random','pipe-levels','pipe-stages'],wordRescue:['wrMenu','wrDaily','wrCampaign','wrFreePicker','wrStats','wrLeaderboard'],zeroDown:['gzMenu','gzdMenu','gzcList','gzDifficultyPicker','gzStatsPanel','gzLeaderboard'],blocksOut:['boMenu','boDaily','boLevels','boPicker','boStats'],wordsDown:['wdHome','wdMenu','wdLevels','wdPicker']};
   const old={dotDailyScreen:'dotDailyHome','pipe-daily':'pipeDailyHome',wrDaily:'wrDailyHome',boDaily:'boDailyHome',gzdMenu:'gzdMenuHome'};
   for(const [game,ids] of Object.entries(routes))for(const id of ids){const host=el(id);if(!host)continue;const b=old[id]?el(old[id]):node('button');if(!b)continue;b.type='button';deckButton(b);b.hidden=false;b.onclick=()=>{if(root.GridAccountBetaLocked)return;clearHubOrigin();home(game);root.scrollTo?.(0,0);};host.append(b);}
   const hub=el('gcDailyHub'),b=node('button');b.type='button';deckButton(b);b.onclick=closeHub;hub?.append(b);
   deckButton(el('gcDailyMenu'));
 }
 function mountHub(){
   if(hubMounted||!el('gcDailyHub')||!el('gcHubHome'))return;
   hubMounted=true;el('gcHubHome').onclick=openHub;el('gcHubBack').onclick=closeHub;
   for(const [id,route] of Object.entries(hubRoutes)){
     const back=el(route.back),original=back?.onclick;
     if(typeof original==='function')back.onclick=function(ev){if(!backToHub(id))original.call(this,ev);};
   }
   if(typeof document.createElement==='function'&&el('gcDailyHub')?.classList)mountDeckButtons();renderHub(true);
 }
 // Retain the legacy entry point used by every existing game; it now opens the hub.
 function visitNext(){return openHub();}
 // Shared completed Daily Challenge dialog. Game engines retain their own scoring and submission.
 const icons={dotTrails:'freeStart',pipeShift:'pipeShiftEntry',wordRescue:'wrEntry',zeroDown:'gzEntry',blocksOut:'boEntry',wordsDown:'wdEntry'};
 const el=id=>document.getElementById(id);
 const boardConfig={dotTrails:{id:'dot',action:'stats'},pipeShift:{id:'pipe',action:'pipe_leaderboard'},wordRescue:{id:'wr',action:'word_daily_board'},zeroDown:{id:'gz',action:'zero_daily_board'},blocksOut:{id:'bo',action:'blocks_daily_board'},wordsDown:{id:'wd',action:'words_down_board'}};
 const countRequests=new Map();
 function levelGrid(id,game,items,show=true){
   const host=el(id),rewards=el(id+'Rewards'),mastered=el(id+'Mastered');if(!host)return;
   if(!show){host.classList.remove('gcLevelGrid');if(rewards)rewards.hidden=true;if(mastered)mastered.hidden=true;return;}
   host.classList.add('gcLevelGrid');host.replaceChildren();
   const all=items.length>0&&items.every(x=>x.done),last=items.reduce((n,x,i)=>x.done||x.enabled?i+1:n,0),visible=all?items.length:Math.min(items.length,Math.max(6,Math.ceil((last+1)/3)*3));
   items.slice(0,visible).forEach((x,i)=>{const state=all?'gold':x.done?'done':x.enabled?'current':i===last?'locked':'empty',btn=document.createElement('button');btn.type='button';btn.className='gcLevelTile';btn.dataset.state=state;btn.disabled=!x.enabled||typeof x.open!=='function';btn.setAttribute('aria-label',state==='empty'?'Unrevealed level':'Level '+(i+1)+(state==='locked'?' locked':x.done?' complete':''));btn.textContent=state==='empty'?'':state==='locked'?'🔒':String(i+1);if(x.done&&!all){const tick=document.createElement('small');tick.className='gcLevelTick';tick.textContent='✓';btn.append(tick);}if(!btn.disabled)btn.onclick=x.open;host.append(btn);});
   if(mastered)mastered.hidden=!all;if(rewards){rewards.hidden=false;rewards.textContent='Total Rewards Earned: '+(root.GridClubCredits?.levelRewardsEarned?.(game)||0)+' ◉';}
 }
 const fmtTime=ms=>{if(ms==null)return '—';const s=Math.floor(Number(ms)/1000);return Number.isFinite(s)&&s>=0?String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0'):'—';};
 function normalizeBoard(game,data){
   const total=Math.max(0,Number(data.total??data.unassisted?.count)||0);
   const rows=(data.entries||data.leaderboard||[]).filter(r=>Number.isInteger(Number(r.rank??r.position))&&Number(r.rank??r.position)>0).map(r=>({...r,rank:Number(r.rank??r.position)}));
   const dot=data.unassisted||{},personalRank=game==='dotTrails'&&dot.yourTimeMs!=null&&dot.fasterCount!=null?Number(dot.fasterCount)+1:Number(data.yourRank||0);
   if(personalRank>0&&!rows.some(r=>r.isYou)&&(game==='dotTrails'||game==='pipeShift')){
     const own=game==='dotTrails'?{elapsedMs:dot.yourTimeMs,moves:dot.yourMoves}:{moves:data.yourMoves,elapsedMs:data.yourElapsedMs};
     if(own.moves!=null||own.elapsedMs!=null)rows.push({rank:personalRank,name:data.yourName||'Player',isYou:true,...own});
   }
   if(data.mine&&Number.isInteger(Number(data.mine.rank))&&!rows.some(r=>r.isYou))rows.push({...data.mine,rank:Number(data.mine.rank),isYou:true});
   const top=rows.filter(r=>r.rank<=10).slice(0,10),mine=rows.find(r=>r.isYou);
   if(mine&&!top.includes(mine))top.push(mine);
   return {total,rows:top,mine};
 }
 function smallRows(rows,mine){
   if(rows.length<=5)return rows;
   const i=mine?rows.indexOf(mine):-1;
   return i<0?rows.slice(0,5):rows.slice(Math.max(0,Math.min(i-2,rows.length-5)),Math.max(0,Math.min(i-2,rows.length-5))+5);
 }
 function scoreText(game,row){
   if(game==='dotTrails')return fmtTime(row.elapsedMs??row.timeMs);
   if(game==='pipeShift'||game==='blocksOut')return String(row.moves??'—')+' moves'+(Number(row.elapsedMs)>0?' · '+fmtTime(row.elapsedMs):'');
   if(game==='wordsDown')return String(row.used??'—')+'/15 letters · '+String(row.points??'—')+' pts · '+fmtTime(row.elapsedMs);
   if(game==='wordRescue')return String(row.rescues??'—')+'/'+(date()>='2026-12-14'?1:3)+' · '+String(row.score??'—')+' pts';
   return String(row.restarts??'—')+' restart'+(row.restarts===1?'':'s')+' · '+fmtTime(row.elapsedMs);
 }
 function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
 async function getBoard(game,day){if(!root.GridRanked?.configured||root.navigator?.onLine===false)throw Error('Offline');return normalizeBoard(game,await root.GridRanked.call(boardConfig[game].action,{day}));}
 function paintBoard(host,game,data,mini){
   host.replaceChildren();if(!mini)host.append(node('h3','Today’s Leaderboard'));
   if(mini&&data.mine)host.append(node('p','Your position: '+data.mine.rank+' of '+data.total,'gcSharedPosition'));
   else host.append(node('p','Players: '+data.total));
   const list=node('div',undefined,'gcSharedRows'),rows=mini?smallRows(data.rows,data.mine):data.rows;
   let previous=0;
   for(const r of rows){if(previous&&r.rank>previous+1)list.append(node('p','•••'));const line=node('div',undefined,'gcSharedRow');line.dataset.you=String(!!r.isYou);line.append(node('span',r.rank+'. '+(r.name||'Player')+(r.isYou?' (You)':'')),node('strong',scoreText(game,r)));list.append(line);previous=r.rank;}
   if(rows.length)host.append(list);else host.append(node('p',data.total?'Individual results unavailable.':'No ranked results yet.'));
 }
 async function loadBoard(game,host,mini=false,day=date()){
   if(typeof host==='string')host=el(host);if(!host)return;
   const token=Symbol();host._gcBoardToken=token;host.replaceChildren(...(mini?[]:[node('h3','Today’s Leaderboard')]),node('p','Loading rankings…'));
   try{const data=await getBoard(game,day);if(host._gcBoardToken!==token||day!==date())return;paintBoard(host,game,data,mini);}
   catch(_){if(host._gcBoardToken===token)host.replaceChildren(...(mini?[]:[node('h3','Today’s Leaderboard')]),node('p','Leaderboard unavailable.'));}
 }
 function statsBoard(game){return loadBoard(game,boardConfig[game].id+'StatsDailyBoard');}
 function dailyPresentation(game,complete){
   refreshWeekly();const cfg=boardConfig[game];if(!cfg)return;const count=el(cfg.id+'DailyCount'),full=el(cfg.id+'DailyFull');
   if(full)full.hidden=!complete;
   if(game==='blocksOut'&&complete)void loadBoard(game,'boDailyBoard');
   if(game==='wordsDown'){if(date()<'2026-12-09'){if(full)full.hidden=true;if(count)count.hidden=true;return;}if(complete)void loadBoard(game,'wdDailyBoard');}
   if(game==='zeroDown'){const button=el('gzdLeaderboard');if(button)button.hidden=!complete;if(complete)void loadBoard(game,'gzDailyInlineBoard');}
   if(!count)return;count.hidden=complete;if(complete)return;
   const day=date(),key=game+':'+day;
   const cached=countRequests.get(key);
   if(!cached||Date.now()-cached.at>60000){const promise=getBoard(game,day).catch(()=>{if(countRequests.get(key)?.promise===promise)countRequests.delete(key);return null;});countRequests.set(key,{at:Date.now(),promise});}
   const request=countRequests.get(key).promise;
   request.then(data=>{if(date()!==day||count.hidden||countRequests.get(key)?.promise!==request)return;count.textContent=data?(data.total===1?'1 ranked player today':data.total+' ranked players today')+(game==='blocksOut'?'.':''):'';});
 }
 function revealResultBoard(active){
   const host=el('gcDailyMini');if(!host||result!==active||!active.collected)return;
   host.hidden=false;if(active.day!==date()){host._gcBoardToken=null;host.replaceChildren(node('p','This challenge has ended. See Your stats for today’s leaderboard.'));return;}
   void loadBoard(active.game,host,true,active.day);
 }
 let result=null;
 function cleanStatus(value){return String(value||'').replace(/(Your result is on the leaderboard)\s*✔\uFE0F?/g,'$1').trim();}
 function closeResult(from){
   if(!result||(from&&result.game!==from))return false;
   const previous=result;result=null;previous.observer?.disconnect();const mini=el('gcDailyMini');if(mini){mini._gcBoardToken=null;mini.hidden=true;mini.replaceChildren();}
   root.GridClubVault?.show('gcDailyVault',{earned:0});
   const dialog=el('gcDailyResult');if(dialog.open)dialog.close();
   return true;
 }
 function showResult(game,options={}){
   if(!names[game])return false;
   if(result?.game===game&&el('gcDailyResult').open)return true;
   closeResult();
   const dialog=el('gcDailyResult'),primary=el('gcDailyPrimary'),board=el('gcDailyBoard'),menu=el('gcDailyMenu'),done=el('gcDailyDone'),holder=el('gcDailyIcon');
   const next=nextGame(game),weekly=weeklyMode(options.day||date()),amount=weekly?0:Math.max(0,Math.floor(Number(options.earned)||0));
   const active={game,day:options.day||date(),collected:weekly||(!amount&&!options.pending),pending:!weekly&&!!options.pending,observer:null,lastStatus:''};result=active;
   const mini=el('gcDailyMini');mini.hidden=true;mini._gcBoardToken=null;mini.replaceChildren();
   dialog.dataset.game=game;dialog.dataset.outcome='won';
   holder.replaceChildren();
   const icon=el(icons[game])?.querySelector('.tileIcon')?.cloneNode(true);
   if(icon){holder.append(icon);}
   el('gcDailyTitle').textContent=names[game];
   const rank=el('gcDailyRank'),detail=el('gcDailyDetail');
   function sync(){
     if(result!==active)return;
     rank.textContent=cleanStatus(options.statusSource?el(options.statusSource)?.textContent:options.status);
     rank.hidden=!rank.textContent;
     if(active.lastStatus!==rank.textContent){active.lastStatus=rank.textContent;if(active.collected&&!mini.hidden)revealResultBoard(active);}
     const raw=options.detailSource?el(options.detailSource)?.textContent||options.detail||'Daily Challenge complete':options.detail||'Daily Challenge complete';
     const metrics=el('gcDailyMetrics'),parts=String(raw).split(' · ');
     if((game==='dotTrails'||game==='blocksOut')&&parts[0]==='Daily Challenge complete'){detail.textContent=parts.shift();metrics.textContent=parts.join(' · ').replace(/ranked time/g,'time').replace(/^(\d+:\d+)(?= ·|$)/,'$1 time');metrics.hidden=!metrics.textContent;}
     else {detail.textContent=raw;metrics.textContent='';metrics.hidden=true;}
   }
   sync();
   if(typeof root.MutationObserver==='function'){
     active.observer=new root.MutationObserver(sync);
     for(const id of [options.statusSource,options.detailSource]){const source=id&&el(id);if(source)active.observer.observe(source,{childList:true,characterData:true,subtree:true});}
   }
   function allowed(){return result===active&&active.collected&&options.canCollect?.()!==false;}
   function controls(){
     board.disabled=menu.disabled=!active.collected;
     primary.disabled=active.pending;
     done.style.visibility=active.collected?'visible':'hidden';
   }
   function leave(action){if(!allowed())return;closeResult(game);action();}
   primary.hidden=false;primary.disabled=false;primary.textContent=HUB_LABEL;
   primary.onclick=()=>leave(()=>{if(!openHub())home(game);});
   board.onclick=()=>leave(()=>options.onBoard?.());board.hidden=typeof options.onBoard!=='function';
   menu.onclick=()=>leave(()=>{clearHubOrigin();home(game);root.scrollTo?.(0,0);});menu.hidden=false;
   done.hidden=!!next;done.textContent='All Daily Challenges complete ✔️';
   controls();
   dialog.oncancel=event=>{event.preventDefault();leave(()=>home(game));};
   dialog.showModal();
   function present(earned){if(result!==active)return;active.pending=false;active.collected=!earned;primary.textContent=HUB_LABEL;controls();if(active.collected)revealResultBoard(active);root.GridClubVault?.show('gcDailyVault',{earned,balance:options.balance,wallet:options.wallet,getBalance:options.getBalance,primary:'gcDailyPrimary',canCollect:options.canCollect,onCollected:()=>{options.onCollected?.();active.collected=true;if(result===active){controls();revealResultBoard(active);}}});}
   if(weekly){
     present(0);options.onCollected?.();renderWeeklyPanels();
     if(options.pending)Promise.resolve(options.pending).then(reply=>{if(root.GridAccountBetaLocked)return;renderWeeklyPanels();if(result===active&&reply?.pending){rank.textContent='Result saved. Verification pending.';rank.hidden=false;}}).catch(()=>{if(result===active&&!root.GridAccountBetaLocked){rank.textContent='Result saved. Verification pending.';rank.hidden=false;}});
     return true;
   }
   if(options.pending){primary.textContent='Confirming credits…';controls();Promise.resolve(options.pending).then(reply=>{if(result!==active||root.GridAccountBetaLocked)return;if(reply?.pending){rank.textContent='Result saved. Credit verification pending.';rank.hidden=false;}present(Math.max(0,Math.floor(Number(reply?.reward)||0)));}).catch(()=>{if(result!==active||root.GridAccountBetaLocked)return;rank.textContent='Result saved. Credit verification pending.';rank.hidden=false;present(0);});}
   else present(amount);
   return true;
 }
 function resultOpen(game){return result?.game===game&&!!el('gcDailyResult')?.open;}
 // Rollover is presentation-only: active puzzles retain their original challenge day.
 let displayedDay=date();
 function updateCalendarIcons(day=displayedDay){const number=String(Number(day.slice(8,10)));for(const holder of document.querySelectorAll('[data-calendar-day]'))holder.textContent=number;}
 function populateIcons(){for(const holder of document.querySelectorAll('[data-daily-icon]')){if(holder.childElementCount)continue;const icon=el(icons[holder.dataset.dailyIcon])?.querySelector('.tileIcon')?.cloneNode(true);if(icon)holder.append(icon);}}
 function checkRollover(){if(document.hidden)return;renderHub();const now=date();if(now===displayedDay)return;displayedDay=now;updateCalendarIcons(now);countRequests.clear();document.dispatchEvent(new Event('griddi-daily-rollover'));for(const [game,id] of Object.entries({dotTrails:'statsScreen',pipeShift:'pipe-stats',wordRescue:'wrStats',zeroDown:'gzStatsPanel',blocksOut:'boStats'})){const panel=el(id);if(panel&&!panel.hidden&&!panel.closest('[hidden]'))void statsBoard(game);}if(result?.collected)revealResultBoard(result);}
 populateIcons();updateCalendarIcons();
 document.addEventListener('visibilitychange',checkRollover);
 root.addEventListener('pageshow',checkRollover);root.addEventListener('focus',checkRollover);
 root.setInterval(checkRollover,1000);
 root.GridClubDailyJourney=Object.freeze({status,nextGame,remaining,remainingLabel,summary,visitNext,label,update,home,openHub,closeHub,openGame,mountHub,backToHub,clearHubOrigin,renderHub,showResult,closeResult,resultOpen,cleanStatus,statsBoard,levelGrid,renderWeeklyPanels,dailyPresentation,loadBoard,deckButton});
})(globalThis);
