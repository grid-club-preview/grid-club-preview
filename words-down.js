/* Words Down: Daily-only local beta; no ranked submission or wallet awards. */
(function(root,doc){
'use strict';const E=root.WordsDownEngine,$=id=>doc.getElementById(id),screen=$('wordsDownScreen'),home=$('home'),KEY='griddi-words-down-daily-v1';
let p=null,s=null,draft=[],selected=null,elapsed=0,started=null,practice=false,view='menu',tick=null;
const day=()=>new Date().toISOString().slice(0,10),storage=()=>root.GridPlayerStorage;
function read(){try{return JSON.parse(storage()?.getItem(KEY)||'{}')||{};}catch(_){return {};}}
function clock(){return elapsed+(started===null?0:Math.max(0,Date.now()-started));}
function time(ms){const n=Math.floor(ms/1000);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}
function stop(){cancelDrag();if(started!==null){elapsed=clock();started=null;}if(tick!==null){root.clearInterval(tick);tick=null;}}
function start(){if(started!==null||doc.hidden||view!=='play'||s?.finished)return;started=Date.now();tick=root.setInterval(()=>{$('wdTime').textContent=time(clock());},500);}
function save(finished=false){if(!p||!s||practice||root.GridAccountBetaLocked)return true;try{const all=read();if(all[p.day]?.completed)return true;all[p.day]={version:p.version,commits:s.commits,draft:finished?[]:draft,elapsed:clock(),completed:finished,score:finished?E.finalScore(p,s):undefined,target:p.version>=2?p.target:undefined,earnedPoints:finished&&p.version>=2?s.score:undefined,achieved:finished&&p.version>=2?E.achieved(p,s):undefined,used:s.commits.reduce((n,c)=>n+c.length,0)};storage().setItem(KEY,JSON.stringify(all));return true;}catch(_){$('wdMessage').textContent='Progress could not be saved. Please try again.';return false;}}
function route(v){cancelDrag();view=v;for(const [key,id] of [['menu','wdMenu'],['play','wdPlay'],['result','wdResult']])$(id).hidden=v!==key;screen.hidden=false;home.hidden=true;root.scrollTo(0,0);$('wdWallet').textContent='◉ '+(root.GridClubCredits?.balance?.()||0);}
function menu(){stop();if(view==='play')save();route('menu');const r=read()[day()];$('wdDate').textContent=day();$('wdStart').textContent=r?.completed?'View today’s result ›':r?'Continue today’s puzzle ›':'Play today’s puzzle ›';$('wdPractice').hidden=!r?.completed;const targetDay=day()>=E.TARGET_START;let spec=null;try{if(targetDay)spec=E.daily(day());}catch(_){}$('wdMenuNote').textContent=r?.completed?'Your first score: '+r.score+(r.version>=2?(r.score<=0?' · Target achieved':' · Target not reached'):' points'):spec?'Today’s target: '+spec.target+' points · 15 letters':'15 letters · 6 × 6 grid';const efficient=spec?.version>=3;$('wdMenuRules').textContent=efficient?'Reach zero using as few letters as possible.':targetDay?'Build connected words to bring your score down to zero. Keep going below zero for a better result. New letters appear each time you commit a word.':'Build connected words and make the most of the high-scoring squares. New letters appear each time you commit a word.';$('wdTargetRules').hidden=!targetDay;$('wdTargetRules').textContent=efficient?'Use as few letters as you can to rank higher on the leaderboard.': 'Reach zero or below to achieve the target. A lower score is better.';$('wdBonusRules').hidden=efficient;$('wdBonusRules').textContent=efficient?'':'Legacy rules: use all 15 letters for '+(spec?E.bonusFor(spec):E.BONUS)+' bonus points.';}
function leave(){if(screen.hidden)return;stop();if(view==='play')save();screen.hidden=true;home.hidden=false;view='menu';p=s=null;draft=[];selected=null;root.scrollTo(0,0);}
function openDaily(){if(root.GridAccountBetaLocked)return;menu();}
function back(){if(view==='play'||view==='result')menu();else leave();}
function message(t){$('wdMessage').textContent=t||'';}
function begin(asPractice=false){if(root.GridAccountBetaLocked||!storage())return;stop();try{p=E.daily(day());const r=asPractice?null:read()[p.day];practice=asPractice;elapsed=0;draft=[];selected=null;s=E.create(p);if(r?.version===p.version){s=E.replay(p,r.commits);elapsed=Number.isFinite(r.elapsed)&&r.elapsed>=0?r.elapsed:0;if(r.completed){s.finished=true;result();return;}if(Array.isArray(r.draft)){const taken=new Set(),cells=new Set();draft=r.draft.filter(t=>t&&Number.isInteger(t.index)&&t.index>=0&&t.index<36&&!s.board[t.index]&&s.rack.includes(t.tile)&&!taken.has(t.tile)&&!cells.has(t.index)&&(taken.add(t.tile),cells.add(t.index),true));}}if(s.finished){finish(true);return;}route('play');message('');render();start();}catch(_){$('wdMenuNote').textContent='Could not load this puzzle. Please try again.';route('menu');}}
// Pointer Events cover iPhone touch, pen and mouse, without HTML5 drag/drop.
let drag=null;
function clearTarget(d){d?.target?.classList.remove('wdDropTarget');if(d)d.target=null;}
function cancelDrag(){
 const d=drag;if(!d)return;drag=null;clearTarget(d);d.ghost?.remove();d.source.classList.remove('wdDragging');
 try{if(d.source.hasPointerCapture?.(d.pointer))d.source.releasePointerCapture(d.pointer);}catch(_){}
}
function hit(x,y){
 const el=doc.elementFromPoint?.(x,y),cell=el?.closest?.('#wdBoard .wdCell');
 if(cell){const i=Number(cell.dataset.index);if(Number.isInteger(i)&&i>=0&&i<36&&!s.board[i])return {index:i,element:cell};return null;}
 if(el?.closest?.('#wdRack'))return {rack:true,element:$('wdRack')};
 return null;
}
function bindDrag(source,id){
 source.classList.add('wdDraggable');let suppressClick=false;
 source.addEventListener('click',ev=>{if(suppressClick){suppressClick=false;ev.preventDefault();ev.stopImmediatePropagation();}},true);
 source.addEventListener('pointerdown',ev=>{
   if(ev.button!==0||ev.isPrimary===false||drag||view!=='play'||root.GridAccountBetaLocked||!s?.rack.includes(id))return;
   suppressClick=false;drag={source,id,pointer:ev.pointerId,x:ev.clientX,y:ev.clientY,active:false,target:null,ghost:null};
   try{source.setPointerCapture?.(ev.pointerId);}catch(_){}
 });
 source.addEventListener('pointermove',ev=>{
   const d=drag;if(!d||d.pointer!==ev.pointerId||d.source!==source)return;
   if(!d.active){if(Math.hypot(ev.clientX-d.x,ev.clientY-d.y)<7)return;d.active=true;suppressClick=true;source.classList.add('wdDragging');const ghost=doc.createElement('div');ghost.className='wdDragGhost';ghost.textContent=p.letters[id];ghost.setAttribute('aria-hidden','true');const size=source.getBoundingClientRect().width;ghost.style.width=ghost.style.height=Math.max(32,Math.min(56,size))+'px';doc.body.append(ghost);d.ghost=ghost;}
   ev.preventDefault();d.ghost.style.left=ev.clientX+'px';d.ghost.style.top=ev.clientY+'px';
   const target=hit(ev.clientX,ev.clientY)?.element;if(target!==d.target){clearTarget(d);if(target){target.classList.add('wdDropTarget');d.target=target;}}
 });
 source.addEventListener('pointerup',ev=>{
   const d=drag;if(!d||d.pointer!==ev.pointerId||d.source!==source)return;
   const active=d.active,target=active?hit(ev.clientX,ev.clientY):null;cancelDrag();
   if(!active)return;ev.preventDefault();suppressClick=true;
   if(!target||root.GridAccountBetaLocked||view!=='play')return;
   if(target.rack){const before=draft.length;draft=draft.filter(t=>t.tile!==id);if(draft.length!==before){selected=null;message('');render();save();}return;}
   selected=id;cell(target.index);
 });
 for(const event of ['pointercancel','lostpointercapture'])source.addEventListener(event,ev=>{if(drag?.source===source&&drag.pointer===ev.pointerId){if(drag.active)suppressClick=true;cancelDrag();}});
}
function render(){
 const countdown=p.version>=2,score=E.finalScore(p,s);$('wdScoreLabel').textContent=countdown?'Score':'Score';$('wdScore').textContent=String(score);$('wdScore').dataset.achieved=String(countdown&&score<=0);$('wdTargetProgress').hidden=!countdown;$('wdTargetProgress').textContent=countdown?(score<=0?(p.version>=3?'Target achieved! Finish to save your result.':'Target achieved! Keep going for a lower score.'):'Target: '+p.target+' · '+s.score+' points deducted'):'';$('wdLeft').textContent=String(15-s.commits.reduce((n,c)=>n+c.length,0));$('wdHidden').textContent=String(15-s.cursor)+' hidden';$('wdTime').textContent=time(clock());$('wdPlayDay').textContent=p.day+(practice?' · Practice':'');
 const board=$('wdBoard');board.replaceChildren();for(let i=0;i<36;i++){const b=doc.createElement('button'),t=draft.find(x=>x.index===i),letter=s.board[i]||(t?p.letters[t.tile]:'');b.type='button';b.className='wdCell';b.dataset.index=String(i);b.dataset.value=String(p.weights[i]);b.dataset.tile=s.board[i]?'fixed':t?'draft':'empty';b.setAttribute('aria-label','Row '+(Math.floor(i/6)+1)+', column '+(i%6+1)+', '+p.weights[i]+' points'+(letter?', '+letter+(s.board[i]?', committed':''):''));const v=doc.createElement('small');v.textContent=p.weights[i];b.append(v);if(letter){const l=doc.createElement('strong');l.textContent=letter;b.append(l);}b.onclick=()=>cell(i);if(t&&!s.board[i])bindDrag(b,t.tile);board.append(b);}
 const rack=$('wdRack');rack.replaceChildren();for(let k=0;k<7;k++){const id=s.rack[k],b=doc.createElement('button'),placed=draft.some(t=>t.tile===id);b.type='button';b.className='wdRackTile';b.textContent=id===undefined?'':p.letters[id];b.disabled=id===undefined||placed;b.setAttribute('aria-pressed',String(id!==undefined&&selected===id));b.setAttribute('aria-label',id===undefined?'Empty slot':p.letters[id]+(placed?', placed':''));if(!b.disabled){b.onclick=()=>{selected=selected===id?null:id;render();};bindDrag(b,id);}rack.append(b);}
 const reserve=$('wdReserve');reserve.replaceChildren();reserve.hidden=s.cursor===15;reserve.setAttribute('aria-label',(15-s.cursor)+' unrevealed letters');for(let i=s.cursor;i<15;i++){const tile=doc.createElement('span');tile.className='wdReserveTile';tile.setAttribute('aria-hidden','true');reserve.append(tile);}
 const preview=E.inspect(p,s,draft);$('wdPreview').textContent=draft.length?(preview.ok?preview.words.map(w=>w.word).join(' + ')+' · '+(countdown?'−':'+')+preview.points+' points'+(countdown?' → '+(score-preview.points):''):preview.message):'Drag letters onto the grid, or tap to place.';$('wdCommit').disabled=!preview.ok;$('wdClear').disabled=!draft.length;$('wdFinish').disabled=!s.commits.length;
}
function cell(i){if(root.GridAccountBetaLocked||s.board[i])return;const old=draft.find(t=>t.index===i);if(selected!==null&&s.rack.includes(selected)){draft=draft.filter(t=>t.index!==i&&t.tile!==selected);draft.push({index:i,tile:selected});selected=null;}else if(old){draft=draft.filter(t=>t.index!==i);selected=old.tile;}else return;message('');render();save();}
function commit(){if(root.GridAccountBetaLocked)return;const r=E.commit(p,s,draft);if(!r.ok){message(r.message);return;}draft=[];selected=null;if(s.finished){finish(true);return;}message(r.words.map(w=>w.word).join(' + ')+' committed · '+(p.version>=2?'−':'+')+r.points+' points'+(r.bonus?' (includes '+r.bonus+' bonus)':''));render();save();}
function finish(auto=false){if(root.GridAccountBetaLocked||!s?.commits.length)return;if(!auto&&!root.confirm(p.version>=2&&!E.achieved(p,s)?'Your target has not been reached. Finish anyway and save this score?': 'Finish and keep your current score? Uncommitted letters will not count.'))return;stop();draft=[];selected=null;s.finished=true;if(!save(true)){s.finished=false;render();start();return;}result();}
function result(){stop();route('result');const countdown=p.version>=2,won=E.achieved(p,s);$('wdResultTitle').textContent=countdown&&!won?'Target not reached':'Words Down!';$('wdResultScore').textContent=String(E.finalScore(p,s));$('wdResultScore').dataset.achieved=String(won);$('wdResultLabel').textContent=countdown?(won?'Target achieved':'Points remaining'):'Points';$('wdResultTargetRow').hidden=!countdown;$('wdResultTarget').textContent=countdown?String(p.target):'';$('wdResultAchieved').textContent=String(s.score);$('wdResultUsed').textContent=String(s.commits.reduce((n,c)=>n+c.length,0));$('wdResultTime').textContent=time(elapsed);$('wdResultStatus').textContent=practice?'Practice result · first result unchanged':'First result saved on this device · beta';const next=root.GridClubDailyJourney?.nextGame('wordsDown');$('wdNext').hidden=false;$('wdNext').textContent=root.GridClubDailyJourney?.label()||'More Daily Challenges ›';$('wdAllDone').hidden=!!next||practice;}
$('wdEntry').onclick=openDaily;$('wdBack').onclick=back;$('wdStart').onclick=()=>begin();$('wdPractice').onclick=()=>begin(true);$('wdCommit').onclick=commit;$('wdClear').onclick=()=>{draft=[];selected=null;message('');render();save();};$('wdFinish').onclick=()=>finish();$('wdResultMenu').onclick=menu;$('wdNext').onclick=()=>root.GridClubDailyJourney?.visitNext('wordsDown');
doc.addEventListener('visibilitychange',()=>{if(screen.hidden||view!=='play')return;if(doc.hidden){stop();save();}else start();});root.addEventListener('pagehide',()=>{stop();if(view==='play')save();});doc.addEventListener('griddi-daily-rollover',()=>{if(!screen.hidden&&view==='menu')menu();});
root.WordsDownApp=Object.freeze({dailyReady:true,openDaily,home:leave,back});
})(globalThis,document);
