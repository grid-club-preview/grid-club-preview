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
 root.GridClubDailyJourney=Object.freeze({status,nextGame,remaining,remainingLabel,summary,visitNext,label,update,home});
})(globalThis);
