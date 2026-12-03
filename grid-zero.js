/* Zero Down: ranked Just Play and local personal statistics. */
(function(){
'use strict';
const E=globalThis.GridZeroEngine,$=id=>document.getElementById(id),root=$('gridZeroScreen'),home=$('home');
if(!E||!root)return;
const KEY='gridclub-gridzero-v1',read=()=>{try{return JSON.parse((globalThis.GridPlayerStorage||localStorage).getItem(KEY)||'null');}catch(_){return null;}};
const modes=Object.keys(E.DIFFICULTIES),currentMode=k=>({apprentice:'medium',advanced:'hard'})[k]||k,label=k=>{const n=currentMode(k);return n[0].toUpperCase()+n.slice(1);};
let difficulty='beginner',puzzle=null,state=null,selected=0,elapsed=0,restarts=0,timer=null,started=null,screen='menu',best={},unlocked=0,furthest=0,unlockMessage='',fiendishSeen=false,stats={},tracked=false,counted=false,rank=null,rankText='',startSerial=0,starting=false,boardSerial=0;
const bestKey=()=>puzzle?.version<6?'v'+puzzle.version+':'+puzzle.difficulty:puzzle?.difficulty||difficulty;
function seed(){return (Date.now()^Math.floor(Math.random()*4294967296))>>>0||1;}
const now=()=>Date.now(),time=()=>Math.max(0,elapsed+(started===null?0:now()-started));
const fmt=ms=>{const s=Math.floor(ms/1000);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');};
function save(){try{(globalThis.GridPlayerStorage||localStorage).setItem(KEY,JSON.stringify({version:6,difficulty,unlocked,furthest,unlockMessage,fiendishSeen,stats,tracked,counted,seed:puzzle?.seed??null,puzzleVersion:puzzle?.version??null,puzzleDifficulty:puzzle?.difficulty??null,traySize:puzzle?.traySize??null,state,elapsed:Math.round(time()),restarts,best}));}catch(_){}}
function rankedReady(){return !!globalThis.GridRanked?.configured&&globalThis.navigator?.onLine!==false;}
function stat(d){return stats[d]||(stats[d]={started:0,completed:0,clean:0,totalMs:0,totalRestarts:0,bestMs:null});}
function invalidateRank(){if(rank&&!rank.finished){rank=null;rankText='Personal practice · interrupted game';if(screen==='play'&&state)renderRankNote();}}
function renderRankNote(){const note=$('gzPlayRank');note.hidden=!!rank||!rankText||E.status(state)!=='playing';note.textContent=rankText;}
function cancelStart(){globalThis.GridPrepare?.cancel('zero-free');startSerial++;starting=false;$('gzStart').disabled=false;$('gzStart').textContent='Start new game ›';$('gzNew').disabled=false;$('gzResultNext').disabled=false;}
function clock(){ $('gzTime').textContent=fmt(time()); }
function stop(){if(started!==null){elapsed=time();started=null;}if(timer!==null){clearInterval(timer);timer=null;}clock();}
function run(){if(starting||!state||started!==null||screen!=='play'||root.hidden||document.hidden||E.status(state)==='won')return;started=now();timer=setInterval(()=>{clock();},250);}
function route(which){if(which!=='menu'&&$('gzDifficultyPicker').open)$('gzDifficultyPicker').close();if(screen==='daily'&&which!=='daily')globalThis.GridZeroDaily?.hide();if(screen==='campaign'&&which!=='campaign')globalThis.GridZeroCampaign?.hide();if(which!=='campaign'&&which!=='daily'){$('gzHeaderEyebrow').textContent='GRIDDI · PUZZLE DECK';$('gzHeaderTitle').textContent='Zero Down';}screen=which;$('gzDaily').hidden=which!=='daily';$('gzCampaign').hidden=which!=='campaign';$('gzMenu').hidden=which!=='menu';$('gzPlay').hidden=which!=='play';$('gzLeaderboard').hidden=which!=='board';$('gzStatsPanel').hidden=which!=='stats';}
function restore(){const x=read();if(!x||![1,2,3,4,5,6].includes(x.version))return;
 if(x.version===1){best=Object.fromEntries(Object.entries(x.best||{}).map(([k,v])=>['legacy:'+k,v]));difficulty='beginner';}
 else{best=x.best&&typeof x.best==='object'?x.best:{};if(x.version>=2&&x.version<=5)best=Object.fromEntries(Object.entries(best).map(([k,v])=>[['beginner','apprentice','advanced','medium','hard','expert','fiendish'].includes(k)?'v'+x.version+':'+k:k,v]));const mode=currentMode(x.difficulty);difficulty=modes.includes(mode)?mode:'beginner';}
 unlocked=Math.max(0,Math.min(modes.length-1,Math.floor(Number(x.unlocked)||0)));
 for(const k of Object.keys(best)){const n=currentMode(k.split(':').pop()),i=modes.indexOf(n);if(i>=0&&Number.isFinite(best[k]))unlocked=Math.max(unlocked,Math.min(i+1,modes.length-1));}
 if(modes.indexOf(difficulty)>unlocked)difficulty=modes[unlocked];
 fiendishSeen=!!x.fiendishSeen;stats=x.stats&&typeof x.stats==='object'?x.stats:{};tracked=!!x.tracked;counted=!!x.counted;
 if(!Number.isInteger(x.seed)||x.version===1||x.puzzleVersion===1)return;
 let p;try{const v=x.puzzleVersion||x.version,oldMode=x.puzzleDifficulty||x.difficulty||'beginner';p=v===2?E.version2(x.seed,oldMode):v===3?E.version3(x.seed,oldMode):v===4?E.version4(x.seed,currentMode(oldMode)):v===5?E.version5(x.seed,currentMode(oldMode)):E.generate(x.seed,currentMode(oldMode));}catch(_){return;}
 if(!E.valid(p,x.state))return;puzzle=p;state=x.state;elapsed=Math.max(0,Number(x.elapsed)||0);restarts=Math.max(0,Math.floor(Number(x.restarts)||0));selected=Math.max(0,state.tray.findIndex(v=>v!==null));furthest=Math.max(state.cursor,Math.min(p.numbers.length,Number(x.furthest)||0));unlockMessage=typeof x.unlockMessage==='string'?x.unlockMessage:'';}
function menu(){$('gzWallet').textContent='◉ '+(globalThis.GridClubCredits?.balance?.()||0);cancelStart();boardSerial++;invalidateRank();stop();save();route('menu');for(const [i,n] of modes.entries()){const b=$('gzChoice'+label(n));b.disabled=i>unlocked;b.setAttribute('aria-pressed',String(n===difficulty));b.textContent=n===difficulty?label(n):label(n);if(i>unlocked){const note=document.createElement('small');note.textContent='Complete '+label(modes[i-1])+' to unlock';b.append(note);}}$('gzContinue').hidden=!puzzle||E.status(state)==='won';$('gzContinue').textContent='Continue last game ›';}
function open(){home.hidden=true;root.hidden=false;menu();}
async function begin(mode=difficulty){
 mode=currentMode(mode);if(starting||!modes.includes(mode)||modes.indexOf(mode)>unlocked)return;
 if(puzzle&&state&&E.status(state)==='playing'&&state.moves&&!confirm('Replace your current Zero Down puzzle?'))return;
 invalidateRank();stop();starting=true;const ticket=++startSerial;
 $('gzStart').disabled=true;$('gzStart').textContent='Preparing game…';$('gzNew').disabled=true;$('gzResultNext').disabled=true;
 const prepared=await globalThis.GridPrepare.run({owner:'zero-free',game:'Zero Down',size:3,task:async()=>{let issued=null,reason='ranking unavailable',timeout;if(rankedReady()){try{issued=await Promise.race([globalThis.GridRanked.call('zero_start',{mode}),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Connection timeout')),10000);})]);}catch(error){console.warn('Zero Down ranked start:',error);reason='ranked connection unavailable';}finally{clearTimeout(timeout);}}else if(navigator.onLine===false)reason='offline';const eligible=issued?.rules===E.VERSION&&Number.isInteger(issued.seed)&&typeof issued.attemptId==='string'&&!document.hidden;if(issued&&!eligible)reason=document.hidden?'interrupted game':'ranking rules unavailable';return {puzzle:E.generate(eligible?issued.seed:seed(),mode),issued,eligible,reason};}});
 if(ticket!==startSerial)return;
 cancelStart();if(!prepared){run();return;}difficulty=mode;
 const {issued,eligible,reason}=prepared.value;puzzle=prepared.value.puzzle;state=E.fresh(puzzle);furthest=state.cursor;unlockMessage='';selected=0;elapsed=0;restarts=0;
 rank=eligible?{id:issued.attemptId,events:[],finished:false}:null;rankText=eligible?'Ranked puzzle':'Personal practice · '+reason;
 tracked=true;counted=false;stat(mode).started++;route('play');render();run();save();
}
function complete(){
 const d=currentMode(puzzle.difficulty),t=Math.round(elapsed);
 if(tracked&&!counted){const a=stat(d);a.completed++;a.clean+=restarts===0?1:0;a.totalMs+=t;a.totalRestarts+=restarts;a.bestMs=a.bestMs===null?t:Math.min(a.bestMs,t);counted=true;}
 if(!rank||rank.finished)return;
 const attempt=rank;attempt.finished=true;rankText='Submitting your result…';
 void submitRank(attempt,t);
}
async function submitRank(attempt,t){
 const payload={attemptId:attempt.id,events:attempt.events.slice(),elapsedMs:t};let message='Result not verified';
 for(let i=0;i<2;i++){try{const result=await globalThis.GridRanked.call('zero_submit',payload);message=result.verified?'Your result is on the leaderboard ✔️':'Result not verified';break;}catch(error){const detail=String(error?.message||error);console.warn('Zero Down ranked submission:',detail);const rejected=/HTTP 4\d\d|Invalid event|Illegal subtraction|Puzzle not completed|Invalid Zero Down trace|Rules changed|Ranked puzzle timing invalid/.test(detail);if(rejected){message='Not on leaderboard · '+(/timing/i.test(detail)?'timing verification failed':'result could not be verified');break;}message='Result saved. Leaderboard submission unsuccessful.';if(i===0)await new Promise(resolve=>setTimeout(resolve,750));}}
 if(rank!==attempt)return;rankText=message;if(screen==='play')render();if(screen==='board')loadBoard();
}
function resume(){if(!puzzle)return;cancelStart();rankText='Personal practice · resumed game';route('play');render();run();save();}
function restart(){if(!puzzle||starting)return;if(E.status(state)==='playing'&&state.moves&&!confirm('Restart this puzzle? Your stopwatch will keep its elapsed time.'))return;stop();if(rank?.finished){rank=null;rankText='Personal practice · replayed puzzle';}if(rank)rank.events.push({type:'restart',at:Math.round(elapsed)});state=E.fresh(puzzle);unlockMessage='';selected=0;restarts++;render();run();save();}
function choose(n){if(starting||!modes.includes(n)||modes.indexOf(n)>unlocked)return;difficulty=n;$('gzDifficultyPicker').close();requestStart();}
function back(){if($('gzDifficultyPicker').open){$('gzDifficultyPicker').close();return;}if(screen==='daily'){if(globalThis.GridZeroDaily?.back())return;menu();return;}if(screen==='campaign'){if(globalThis.GridZeroCampaign?.back())return;menu();return;}if($('gzFiendishIntro').open){$('gzFiendishIntro').close();return;}if($('gzIntro').open){$('gzIntro').close();return;}if(screen!=='menu'){menu();return;}cancelStart();stop();save();root.hidden=true;home.hidden=false;}
function tile(value,index,kind){const el=document.createElement('button');el.type='button';el.className=kind;el.textContent=value===null?'·':String(value);el.dataset.index=String(index);return el;}
function render(){
 if(!puzzle||!state)return;const status=E.status(state),won=status==='won',stuck=status==='stuck',locked=state.cells.filter(n=>n===0).length;
 if(state.tray[selected]===null)selected=Math.max(0,state.tray.findIndex(v=>v!==null));
 const size=puzzle.traySize,active=state.tray[selected];$('gzDifficulty').textContent=label(puzzle.difficulty);$('gzSequence').dataset.single=String(size===1);$('gzSecured').textContent=locked+'/9';$('gzRestarts').textContent=String(restarts);clock();
 $('gzBoard').replaceChildren();state.cells.forEach((n,i)=>{const b=tile(n,i,'gzCell');b.classList.toggle('gzLocked',n===0);b.classList.toggle('gzExact',n>0&&active===n);b.disabled=status!=='playing'||n===0||active===null||n<active;b.setAttribute('aria-label','Square '+(i+1)+', '+(n===0?'secured':n+' remaining'));b.onclick=()=>{if(starting||!E.place(puzzle,state,selected,i))return;furthest=Math.max(furthest,state.cursor);const next=E.status(state);if(next==='won')stop();if(rank&&!rank.finished)rank.events.push({type:'place',cell:i,at:Math.round(time())});if(next==='won'){if(best[bestKey()]===undefined||elapsed<best[bestKey()])best[bestKey()]=Math.round(elapsed);const i=modes.indexOf(currentMode(puzzle.difficulty));if(i>=unlocked&&i<modes.length-1){unlocked=i+1;unlockMessage=globalThis.GridClubWinMessages?.difficultyUnlock?.[modes[unlocked]]||label(modes[unlocked])+' difficulty unlocked!';}complete();}save();render();};$('gzBoard').append(b);});
 $('gzTray').replaceChildren();$('gzTray').style.setProperty('--gz-tray',String(size));state.tray.forEach((n,i)=>{const b=tile(n,i,'gzNumber');b.disabled=n===null||status!=='playing';b.setAttribute('aria-pressed',String(i===selected));b.setAttribute('aria-label',n===null?'Empty tray slot':size===1?'Active number '+n:'Select '+n);b.onclick=()=>{selected=i;render();};$('gzTray').append(b);});
 $('gzQueue').replaceChildren();for(let i=0;i<E.PREVIEW;i++){const el=document.createElement('span');el.className='gzIncoming';const index=state.cursor+i,masked=E.concealed(puzzle,index,state.cursor,furthest);el.textContent=masked?'?':puzzle.numbers[index]??'·';el.classList.toggle('gzMystery',masked);el.setAttribute('aria-label',masked?'Hidden upcoming number':puzzle.numbers[index]===undefined?'No upcoming number':'Upcoming number '+(i+1)+': '+puzzle.numbers[index]);$('gzQueue').append(el);}
 $('gzMessage').textContent='Numbers remaining: '+E.remaining(puzzle,state);
 $('gzMessage').dataset.outcome=status;$('gzMessage').hidden=status!=='playing';$('gzPlayControls').hidden=status!=='playing';$('gzPlay').dataset.outcome=status;$('gzBoard').inert=status!=='playing';$('gzSequence').inert=status!=='playing';$('gzResult').hidden=status==='playing';renderRankNote();$('gzResult').dataset.outcome=status;$('gzResultTitle').textContent=won?'Zero Down!':'Grid lock!';$('gzResultText').textContent=won?'Time '+fmt(time())+' and '+restarts+' restart'+(restarts===1?'':'s'):'No moves left · '+locked+'/9 squares complete';$('gzUnlock').hidden=!won||!unlockMessage;$('gzUnlock').textContent=globalThis.GridClubWinMessages?.difficultyUnlock?.[unlockMessage.match(/^(easy|medium|hard|expert|fiendish) unlocked!$/i)?.[1]?.toLowerCase()]||unlockMessage;$('gzRankStatus').hidden=!won;$('gzRankStatus').textContent=rankText==='Personal practice · interrupted game'?'Game interrupted. Result saved to personal stats only.':rankText||'Result saved to personal stats only.';$('gzResultBoard').hidden=!won;$('gzResultRestart').className=won?'gzSecondary':'gzPrimary';$('gzResultNext').className=won?'gzPrimary':'gzSecondary';
}
const INTRO_KEY='gridclub-zero-down-intro-v1';let introSeen=false,pendingMode=null;
try{introSeen=(globalThis.GridPlayerStorage||localStorage).getItem(INTRO_KEY)==='1';}catch(_){}
function requestStart(){if(starting)return;if(difficulty==='fiendish'&&!fiendishSeen){$('gzFiendishIntro').showModal();return;}if(introSeen){begin(difficulty);return;}pendingMode=difficulty;$('gzIntro').showModal();}
$('gzFiendishStart').onclick=()=>{fiendishSeen=true;$('gzFiendishIntro').close();begin('fiendish');};
$('gzIntro').addEventListener('close',()=>{pendingMode=null;});
$('gzIntroStart').onclick=()=>{const mode=pendingMode||difficulty;introSeen=true;try{(globalThis.GridPlayerStorage||localStorage).setItem(INTRO_KEY,'1');}catch(_){}$('gzIntro').close();begin(mode);};
$('gzEntry').onclick=open;$('gzBack').onclick=back;$('gzStart').onclick=()=>{if(!starting)$('gzDifficultyPicker').showModal();};$('gzDifficultyClose').onclick=()=>$('gzDifficultyPicker').close();$('gzContinue').onclick=resume;$('gzRestart').onclick=restart;$('gzNew').onclick=()=>begin(puzzle?.difficulty||difficulty);$('gzResultNext').onclick=()=>begin(puzzle?.difficulty||difficulty);$('gzResultRestart').onclick=restart;$('gzResultMenu').onclick=menu;for(const n of modes)$('gzChoice'+label(n)).onclick=()=>choose(n);
document.addEventListener('visibilitychange',()=>{if(root.hidden||screen!=='play')return;if(document.hidden){save();}else{run();clock();}});window.addEventListener('pagehide',()=>{if(!root.hidden&&screen==='play'){invalidateRank();stop();save();}});
let boardMode='beginner',period='all';
function openBoard(mode=difficulty){cancelStart();invalidateRank();stop();save();boardMode=modes.includes(currentMode(mode))?currentMode(mode):'beginner';$('gzBoardMode').value=boardMode;route('board');loadBoard();}
async function loadBoard(){
 const token=++boardSerial;$('gzBoardRows').replaceChildren();$('gzBoardRank').textContent='';$('gzBoardStatus').textContent='Loading global rankings…';
 if(!rankedReady()){$('gzBoardStatus').textContent='Global leaderboard unavailable offline.';return;}
 try{const data=await globalThis.GridRanked.call('zero_leaderboard',{mode:boardMode,period});if(token!==boardSerial||screen!=='board')return;
 const entries=Array.isArray(data.entries)?data.entries:[];
 for(const a of entries.filter(a=>a.rank<=10||a.isYou)){const tr=document.createElement('tr');if(a.isYou)tr.className='gzYou'+(a.rank>10?' gzOwnRank':'');for(const v of [a.rank<=3?['🥇','🥈','🥉'][a.rank-1]:a.rank,a.isYou?a.name+' (You)':a.name,a.restarts,fmt(a.elapsedMs)]){const td=document.createElement('td');td.textContent=String(v);tr.append(td);}$('gzBoardRows').append(tr);}
 $('gzBoardStatus').textContent=entries.length?'':'No ranked puzzles in this period yet.';
 $('gzBoardRank').textContent=data.total+' ranked player'+(data.total===1?'':'s');
 }catch(_){if(token===boardSerial&&screen==='board')$('gzBoardStatus').textContent='Leaderboard unavailable. Try Refresh.';}
}
function showStats(){
 cancelStart();invalidateRank();stop();save();route('stats');void globalThis.GridClubDailyJourney.statsBoard('zeroDown');const rows=$('gzStatsRows');rows.replaceChildren();
 for(const d of modes){const a=stats[d]||{},n=a.completed||0,starts=a.started||0,tr=document.createElement('tr');const values=[label(d),n,starts?Math.round((a.clean||0)*100/starts)+'%':'—',n?(a.totalRestarts/n).toFixed(1):'—',n?fmt(a.totalMs/n):'—',n?fmt(a.bestMs):'—'];for(const v of values){const td=document.createElement('td');td.textContent=String(v);tr.append(td);}rows.append(tr);}
 const totals=Object.values(stats).reduce((a,b)=>({started:a.started+(b.started||0),completed:a.completed+(b.completed||0),clean:a.clean+(b.clean||0),totalMs:a.totalMs+(b.totalMs||0),totalRestarts:a.totalRestarts+(b.totalRestarts||0)}),{started:0,completed:0,clean:0,totalMs:0,totalRestarts:0});
 $('gzStatsSummary').textContent=totals.completed+' puzzles completed · '+totals.started+' started';
 const older=Object.entries(best).filter(([k,v])=>k.startsWith('v')&&Number.isFinite(v));$('gzOldBests').textContent=older.length?'Earlier beta bests (different rules): '+modes.map(d=>{const vals=older.filter(([k])=>currentMode(k.split(':').pop())===d).map(([,v])=>v);return vals.length?label(d)+' '+fmt(Math.min(...vals)):null;}).filter(Boolean).join(' · '):'';
}
$('gzLevels').onclick=()=>{cancelStart();invalidateRank();stop();save();route('campaign');globalThis.GridZeroCampaign.show();};$('gzLeaderboards').onclick=()=>openBoard();$('gzResultBoard').onclick=()=>openBoard(puzzle.difficulty);$('gzPersonalStats').onclick=showStats;$('gzStatsToday').onclick=()=>globalThis.GridClubDailyJourney.statsBoard('zeroDown');$('gzBoardMode').onchange=()=>{boardMode=$('gzBoardMode').value;loadBoard();};$('gzBoardPeriod').onchange=()=>{period=$('gzBoardPeriod').value;loadBoard();};$('gzBoardRefresh').onclick=loadBoard;
function openDaily(){home.hidden=true;root.hidden=false;cancelStart();invalidateRank();stop();save();route('daily');globalThis.GridZeroDaily.show();}
function goHome(){if($('gzDifficultyPicker').open)$('gzDifficultyPicker').close();cancelStart();stop();save();route('menu');root.hidden=true;home.hidden=false;}
$('gzDailyEntry').onclick=openDaily;restore();globalThis.GridZeroApp=Object.freeze({open,back,menu,home:goHome,openDaily});
})();
