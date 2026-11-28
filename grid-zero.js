/* Zero Down, local progress only. Internal storage keys retained. */
(function(){
'use strict';
const E=globalThis.GridZeroEngine,$=id=>document.getElementById(id),root=$('gridZeroScreen'),home=$('home');
if(!E||!root)return;
const KEY='gridclub-gridzero-v1',read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null');}catch(_){return null;}};
const modes=Object.keys(E.DIFFICULTIES),currentMode=k=>({apprentice:'medium',advanced:'hard'})[k]||k,label=k=>{const n=currentMode(k);return n[0].toUpperCase()+n.slice(1);};
let difficulty='beginner',puzzle=null,state=null,selected=0,elapsed=0,restarts=0,timer=null,started=null,screen='menu',best={},unlocked=0,furthest=0,unlockMessage='',fiendishSeen=false;
const bestKey=()=>puzzle?.version<6?'v'+puzzle.version+':'+puzzle.difficulty:puzzle?.difficulty||difficulty;
function seed(){return (Date.now()^Math.floor(Math.random()*4294967296))>>>0||1;}
const now=()=>performance.now(),time=()=>Math.max(0,elapsed+(started===null?0:now()-started));
const fmt=ms=>{const s=Math.floor(ms/1000);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');};
function save(){try{localStorage.setItem(KEY,JSON.stringify({version:6,difficulty,unlocked,furthest,unlockMessage,fiendishSeen,seed:puzzle?.seed??null,puzzleVersion:puzzle?.version??null,puzzleDifficulty:puzzle?.difficulty??null,traySize:puzzle?.traySize??null,state,elapsed:Math.round(time()),restarts,best}));}catch(_){}}
function clock(){ $('gzTime').textContent=fmt(time()); }
function stop(){if(started!==null){elapsed=time();started=null;}if(timer!==null){clearInterval(timer);timer=null;}clock();}
function run(){if(started!==null||screen!=='play'||root.hidden||document.hidden||E.status(state)!=='playing')return;started=now();timer=setInterval(()=>{clock();},250);}
function route(which){screen=which;$('gzMenu').hidden=which!=='menu';$('gzPlay').hidden=which!=='play';}
function restore(){const x=read();if(!x||![1,2,3,4,5,6].includes(x.version))return;
 if(x.version===1){best=Object.fromEntries(Object.entries(x.best||{}).map(([k,v])=>['legacy:'+k,v]));difficulty='beginner';}
 else{best=x.best&&typeof x.best==='object'?x.best:{};if(x.version>=2&&x.version<=5)best=Object.fromEntries(Object.entries(best).map(([k,v])=>[['beginner','apprentice','advanced','medium','hard','expert','fiendish'].includes(k)?'v'+x.version+':'+k:k,v]));const mode=currentMode(x.difficulty);difficulty=modes.includes(mode)?mode:'beginner';}
 unlocked=Math.max(0,Math.min(modes.length-1,Math.floor(Number(x.unlocked)||0)));
 for(const k of Object.keys(best)){const n=currentMode(k.split(':').pop()),i=modes.indexOf(n);if(i>=0&&Number.isFinite(best[k]))unlocked=Math.max(unlocked,Math.min(i+1,modes.length-1));}
 if(modes.indexOf(difficulty)>unlocked)difficulty=modes[unlocked];
 fiendishSeen=!!x.fiendishSeen;
 if(!Number.isInteger(x.seed)||x.version===1||x.puzzleVersion===1)return;
 let p;try{const v=x.puzzleVersion||x.version,oldMode=x.puzzleDifficulty||x.difficulty||'beginner';p=v===2?E.version2(x.seed,oldMode):v===3?E.version3(x.seed,oldMode):v===4?E.version4(x.seed,currentMode(oldMode)):v===5?E.version5(x.seed,currentMode(oldMode)):E.generate(x.seed,currentMode(oldMode));}catch(_){return;}
 if(!E.valid(p,x.state))return;puzzle=p;state=x.state;elapsed=Math.max(0,Number(x.elapsed)||0);restarts=Math.max(0,Math.floor(Number(x.restarts)||0));selected=Math.max(0,state.tray.findIndex(v=>v!==null));furthest=Math.max(state.cursor,Math.min(p.numbers.length,Number(x.furthest)||0));unlockMessage=typeof x.unlockMessage==='string'?x.unlockMessage:'';}
function menu(){stop();save();route('menu');for(const [i,n] of modes.entries()){const b=$('gzChoice'+label(n));b.disabled=i>unlocked;b.setAttribute('aria-pressed',String(n===difficulty));b.textContent=n===difficulty?label(n):label(n);if(i>unlocked){const note=document.createElement('small');note.textContent='Complete '+label(modes[i-1])+' to unlock';b.append(note);}}$('gzContinue').hidden=!puzzle||E.status(state)==='won';$('gzContinue').textContent='Continue last puzzle ›';}
function open(){home.hidden=true;root.hidden=false;menu();}
function begin(mode=difficulty){mode=currentMode(mode);if(!modes.includes(mode)||modes.indexOf(mode)>unlocked)return;if(puzzle&&state&&E.status(state)==='playing'&&state.moves&&!confirm('Replace your current Zero Down puzzle?'))return;stop();difficulty=mode;puzzle=E.generate(seed(),mode);state=E.fresh(puzzle);furthest=state.cursor;unlockMessage='';selected=0;elapsed=0;restarts=0;route('play');render();run();save();}
function resume(){if(!puzzle)return;route('play');render();run();save();}
function restart(){if(!puzzle)return;if(E.status(state)==='playing'&&state.moves&&!confirm('Restart this puzzle? Your stopwatch will keep its elapsed time.'))return;stop();state=E.fresh(puzzle);unlockMessage='';selected=0;restarts++;render();run();save();}
function choose(n){if(!modes.includes(n)||modes.indexOf(n)>unlocked||n===difficulty)return;difficulty=n;menu();}
function back(){if($('gzFiendishIntro').open){$('gzFiendishIntro').close();return;}if($('gzIntro').open){$('gzIntro').close();return;}if(screen==='play'){menu();return;}stop();save();root.hidden=true;home.hidden=false;}
function tile(value,index,kind){const el=document.createElement('button');el.type='button';el.className=kind;el.textContent=value===null?'·':String(value);el.dataset.index=String(index);return el;}
function render(){
 if(!puzzle||!state)return;const status=E.status(state),won=status==='won',stuck=status==='stuck',locked=state.cells.filter(n=>n===0).length;
 if(state.tray[selected]===null)selected=Math.max(0,state.tray.findIndex(v=>v!==null));
 const size=puzzle.traySize,active=state.tray[selected];$('gzDifficulty').textContent=label(puzzle.difficulty);$('gzSequence').dataset.single=String(size===1);$('gzSecured').textContent=locked+'/9';$('gzRestarts').textContent=String(restarts);clock();
 $('gzBoard').replaceChildren();state.cells.forEach((n,i)=>{const b=tile(n,i,'gzCell');b.classList.toggle('gzLocked',n===0);b.classList.toggle('gzExact',n>0&&active===n);b.disabled=status!=='playing'||n===0||active===null||n<active;b.setAttribute('aria-label','Square '+(i+1)+', '+(n===0?'secured':n+' remaining'));b.onclick=()=>{if(!E.place(puzzle,state,selected,i))return;furthest=Math.max(furthest,state.cursor);const next=E.status(state);if(next!=='playing'){stop();if(next==='won'){if(best[bestKey()]===undefined||elapsed<best[bestKey()])best[bestKey()]=Math.round(elapsed);const i=modes.indexOf(currentMode(puzzle.difficulty));if(i>=unlocked&&i<modes.length-1){unlocked=i+1;unlockMessage=label(modes[unlocked])+' unlocked!';}}}save();render();};$('gzBoard').append(b);});
 $('gzTray').replaceChildren();$('gzTray').style.setProperty('--gz-tray',String(size));state.tray.forEach((n,i)=>{const b=tile(n,i,'gzNumber');b.disabled=n===null||status!=='playing';b.setAttribute('aria-pressed',String(i===selected));b.setAttribute('aria-label',n===null?'Empty tray slot':size===1?'Active number '+n:'Select '+n);b.onclick=()=>{selected=i;render();};$('gzTray').append(b);});
 $('gzQueue').replaceChildren();for(let i=0;i<E.PREVIEW;i++){const el=document.createElement('span');el.className='gzIncoming';const index=state.cursor+i,masked=E.concealed(puzzle,index,state.cursor,furthest);el.textContent=masked?'?':puzzle.numbers[index]??'·';el.classList.toggle('gzMystery',masked);el.setAttribute('aria-label',masked?'Hidden upcoming number':puzzle.numbers[index]===undefined?'No upcoming number':'Upcoming number '+(i+1)+': '+puzzle.numbers[index]);$('gzQueue').append(el);}
 $('gzMessage').textContent='Numbers remaining: '+E.remaining(puzzle,state);
 $('gzMessage').dataset.outcome=status;$('gzMessage').hidden=status!=='playing';$('gzPlayControls').hidden=status!=='playing';$('gzResult').hidden=status==='playing';$('gzResult').dataset.outcome=status;$('gzResultTitle').textContent=won?'Zero Down!':'Grid lock!';$('gzResultText').textContent=won?'Time '+fmt(time())+' and '+restarts+' restart'+(restarts===1?'':'s'):'No moves left · '+locked+'/9 squares complete';$('gzUnlock').hidden=!won||!unlockMessage;$('gzUnlock').textContent=unlockMessage;$('gzResultRestart').className=won?'gzSecondary':'gzPrimary';$('gzResultNext').className=won?'gzPrimary':'gzSecondary';
}
const INTRO_KEY='gridclub-zero-down-intro-v1';let introSeen=false,pendingMode=null;
try{introSeen=localStorage.getItem(INTRO_KEY)==='1';}catch(_){}
function requestStart(){if(difficulty==='fiendish'&&!fiendishSeen){$('gzFiendishIntro').showModal();return;}if(introSeen){begin(difficulty);return;}pendingMode=difficulty;$('gzIntro').showModal();}
$('gzFiendishStart').onclick=()=>{fiendishSeen=true;$('gzFiendishIntro').close();begin('fiendish');};
$('gzIntro').addEventListener('close',()=>{pendingMode=null;});
$('gzIntroStart').onclick=()=>{const mode=pendingMode||difficulty;introSeen=true;try{localStorage.setItem(INTRO_KEY,'1');}catch(_){}$('gzIntro').close();begin(mode);};
$('gzEntry').onclick=open;$('gzBack').onclick=back;$('gzStart').onclick=requestStart;$('gzContinue').onclick=resume;$('gzRestart').onclick=restart;$('gzNew').onclick=()=>begin(puzzle?.difficulty||difficulty);$('gzResultNext').onclick=()=>begin(puzzle?.difficulty||difficulty);$('gzResultRestart').onclick=restart;$('gzResultMenu').onclick=menu;for(const n of modes)$('gzChoice'+label(n)).onclick=()=>choose(n);
document.addEventListener('visibilitychange',()=>{if(root.hidden||screen!=='play')return;if(document.hidden){stop();save();}else run();});window.addEventListener('pagehide',()=>{if(!root.hidden&&screen==='play'){stop();save();}});
restore();globalThis.GridZeroApp=Object.freeze({open,back,menu});
})();
