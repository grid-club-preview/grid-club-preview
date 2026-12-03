/* Grid Club v0.9.5 · shared device-local Daily Challenge journey */
(function(root){
 'use strict';
 const order=['dotTrails','pipeShift','wordRescue','zeroDown'];
 const names={dotTrails:'Dot Trails',pipeShift:'Pipe Shift',wordRescue:'Word Rescue',zeroDown:'Zero Down'};
 function label(next){return next&&names[next]?'Next Daily Challenge • '+names[next]+' ›':'';}
 function update(from,complete,nextId,doneId,menuId){
   const next=complete?nextGame(from):null;
   const button=document.getElementById(nextId),finished=document.getElementById(doneId),menu=document.getElementById(menuId);
   if(button){button.hidden=!next;if(next)button.textContent=label(next);}
   if(finished){finished.hidden=!complete||!!next;finished.textContent='All Daily Challenges complete ✔️';}
   if(menu)menu.hidden=!complete;
   return next;
 }
 function home(from){const apps={dotTrails:root.GridDotTrailsApp,pipeShift:root.PipeShiftApp,wordRescue:root.WordRescueApp,zeroDown:root.GridZeroApp};apps[from]?.home?.();}
 const date=()=>new Date().toISOString().slice(0,10);
 function read(key){try{return JSON.parse((globalThis.GridPlayerStorage||localStorage).getItem(key)||'null')||{};}catch(_){return {};}}
 function status(){
   const day=date(),dot=read('gridclub-stats-v1').games?.dotTrails?.daily?.[day];
   const pipe=read('gridclub-pipeshift-progress-v1').daily?.[day];
   const word=read('gridclub-word-rescue-daily-v1')[day];
   const zero=read('gridclub-zero-daily-v1')[day];const completed={dotTrails:!!dot,pipeShift:!!pipe?.completed,wordRescue:!!word?.completed,zeroDown:!!zero?.completed};
   return {day,completed,count:order.filter(id=>completed[id]).length,total:order.length};
 }
 function nextGame(from){
   const s=status(),index=order.indexOf(from);
   if(s.count===s.total)return null;
   const rotated=index<0?order:[...order.slice(index+1),...order.slice(0,index+1)];
   return rotated.find(id=>!s.completed[id])||null;
 }
 function remaining(){const s=status();return Math.max(0,s.total-s.count);}
 function remainingLabel(){const n=remaining();return n?`Daily Challenges remaining: ${n}`:'All Daily Challenges complete, more tomorrow';}
 function summary(){
   const s=status();
   return `${s.count}/${s.total} complete today · Dot Trails ${s.completed.dotTrails?'✓':'○'} · Pipe Shift ${s.completed.pipeShift?'✓':'○'} · Word Rescue ${s.completed.wordRescue?'✓':'○'} · Zero Down ${s.completed.zeroDown?'✓':'○'}`;
 }
 function visitNext(from){
   const next=nextGame(from);if(!next)return false;
   root.WordRescueApp?.home?.();root.GridZeroApp?.home?.();
   if(next==='zeroDown'){root.GridDotTrailsApp?.home?.();root.PipeShiftApp?.home?.();if(!root.GridZeroApp?.openDaily)return false;root.GridZeroApp.openDaily();}
   else if(next==='wordRescue'){root.GridDotTrailsApp?.home?.();root.PipeShiftApp?.home?.();if(!root.WordRescueApp?.openDaily)return false;root.WordRescueApp.openDaily();}
   else if(next==='pipeShift'){
     if(!root.PipeShiftApp?.dailyMenu)return false;
     root.GridDotTrailsApp?.home?.();
     root.PipeShiftApp.dailyMenu();
   }else{
     if(!root.GridDotTrailsApp?.openDaily)return false;
     root.PipeShiftApp?.home?.();
     root.GridDotTrailsApp.openDaily();
   }
   return true;
 }
 // Shared completed Daily Challenge dialog. Game engines retain their own scoring and submission.
 const icons={dotTrails:'freeStart',pipeShift:'pipeShiftEntry',wordRescue:'wrEntry',zeroDown:'gzEntry'};
 const el=id=>document.getElementById(id);
 let result=null;
 function cleanStatus(value){return String(value||'').replace(/(Your result is on the leaderboard)\s*✔\uFE0F?/g,'$1').trim();}
 function closeResult(from){
   if(!result||(from&&result.game!==from))return false;
   const previous=result;result=null;previous.observer?.disconnect();
   root.GridClubVault?.show('gcDailyVault',{earned:0});
   const dialog=el('gcDailyResult');if(dialog.open)dialog.close();
   return true;
 }
 function showResult(game,options={}){
   if(!names[game])return false;
   if(result?.game===game&&el('gcDailyResult').open)return true;
   closeResult();
   const dialog=el('gcDailyResult'),primary=el('gcDailyPrimary'),board=el('gcDailyBoard'),menu=el('gcDailyMenu'),done=el('gcDailyDone'),holder=el('gcDailyIcon');
   const next=nextGame(game),amount=Math.max(0,Math.floor(Number(options.earned)||0));
   const active={game,collected:!amount,observer:null};result=active;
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
     const raw=options.detailSource?el(options.detailSource)?.textContent||options.detail||'Daily Challenge complete':options.detail||'Daily Challenge complete';
     const metrics=el('gcDailyMetrics'),parts=String(raw).split(' · ');
     if(game==='dotTrails'&&parts[0]==='Daily Challenge complete'){detail.textContent=parts.shift();metrics.textContent=parts.join(' · ').replace(/ranked time/g,'time').replace(/^(\d+:\d+)(?= ·|$)/,'$1 time');metrics.hidden=!metrics.textContent;}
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
     done.style.visibility=active.collected?'visible':'hidden';
   }
   function leave(action){if(!allowed())return;closeResult(game);action();}
   primary.hidden=false;primary.disabled=false;primary.textContent=next?label(next):'Back to menu ›';
   primary.onclick=()=>leave(()=>{if(!visitNext(game))home(game);});
   board.onclick=()=>leave(()=>options.onBoard?.());board.hidden=typeof options.onBoard!=='function';
   menu.onclick=()=>leave(()=>home(game));menu.hidden=!next;
   done.hidden=!!next;done.textContent='All Daily Challenges complete ✔️';
   controls();
   dialog.oncancel=event=>{event.preventDefault();leave(()=>home(game));};
   dialog.showModal();
   root.GridClubVault?.show('gcDailyVault',{earned:amount,balance:options.balance,wallet:options.wallet,getBalance:options.getBalance,primary:'gcDailyPrimary',canCollect:options.canCollect,onCollected:()=>{options.onCollected?.();active.collected=true;if(result===active)controls();}});
   return true;
 }
 function resultOpen(game){return result?.game===game&&!!el('gcDailyResult')?.open;}
 // Rollover is presentation-only: active puzzles retain their original challenge day.
 let displayedDay=date();
 function populateIcons(){for(const holder of document.querySelectorAll('[data-daily-icon]')){if(holder.childElementCount)continue;const icon=el(icons[holder.dataset.dailyIcon])?.querySelector('.tileIcon')?.cloneNode(true);if(icon)holder.append(icon);}}
 function checkRollover(){if(document.hidden)return;const now=date();if(now===displayedDay)return;displayedDay=now;document.dispatchEvent(new Event('griddi-daily-rollover'));}
 populateIcons();
 document.addEventListener('visibilitychange',checkRollover);
 root.addEventListener('pageshow',checkRollover);root.addEventListener('focus',checkRollover);
 root.setInterval(checkRollover,1000);
 root.GridClubDailyJourney=Object.freeze({status,nextGame,remaining,remainingLabel,summary,visitNext,label,update,home,showResult,closeResult,resultOpen,cleanStatus});
})(globalThis);
