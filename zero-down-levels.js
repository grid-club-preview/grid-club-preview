/* Zero Down campaign v1. Separate from Just Play and global rankings. */
(function(root){
'use strict';
const E=root.GridZeroEngine,$=id=>document.getElementById(id),KEY='gridclub-zero-campaign-v1';
const B='beginner',M='medium',H='hard',X='expert',F='fiendish';
const stage=(mode,hidden=0,seconds=0)=>({mode,hidden,seconds});
const LEVELS=[
 ['First Steps',[stage(B),stage(B,1),stage(B,0,60)]],
 ['Hidden Potential',[stage(B,2),stage(M),stage(B,0,55)]],
 ['Finding Balance',[stage(M),stage(M),stage(M,0,100)]],
 ['Think Ahead',[stage(M,1),stage(M,1),stage(M,0,90)]],
 ['Against the Clock',[stage(M,2),stage(B,0,45),stage(M,0,80)]],
 ['Higher Stakes',[stage(H),stage(M,0,80),stage(M,2,100)]],
 ['The Hard Way',[stage(H),stage(H,1),stage(H,0,240)]],
 ['Calculated Risk',[stage(H,3),stage(X),stage(H,0,220)]],
 ['Expert Territory',[stage(X),stage(X,2),stage(X,0,300)]],
 ['No Easy Answers',[stage(X,1),stage(X,2),stage(X,0,200)]],
 ['The Final Countdown',[stage(F),stage(F),stage(X,0,180),stage(X,0,150),stage(F,0,150)]]
];
const STAGES=LEVELS.flatMap(([name,stages],l)=>stages.map((s,i)=>({...s,level:l+1,number:i+1,id:(l+1)+':'+(i+1)})));
const label=s=>s[0].toUpperCase()+s.slice(1),desc=s=>label(s.mode)+(s.hidden?' · '+s.hidden+'?':'')+(s.seconds?' · '+s.seconds+'s':' · Untimed');
function puzzleFor(s,attempt=0){
 let seed=2166136261;for(const ch of 'zero-campaign-v1:'+s.id+':'+attempt)seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;
 const p=E.generate(seed||1,s.mode);
 if(s.mode===F)return p;
 const hidden=[];let x=(seed^0xc2b2ae35)>>>0||1;
 const rnd=()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};
 const indices=Array.from({length:p.numbers.length-4},(_,i)=>i+4);
 while(indices.length&&hidden.length<s.hidden){const i=indices.splice(Math.floor(rnd()*indices.length),1)[0];if(hidden.every(h=>Math.abs(h.index-i)>=4))hidden.push({index:i,reveal:1+Math.floor(rnd()*3)});}
 // At least 18 numbers are generated; spaced fallback guarantees exact count.
 if(hidden.length!==s.hidden){hidden.length=0;for(let i=0;i<s.hidden;i++)hidden.push({index:4+i*4,reveal:1+Math.floor(rnd()*3)});}
 return {...p,hidden};
}
let data={version:1,done:{},attempts:{},pendingReward:null},active=null,puzzle=null,start=null,timer=null,view='list',visible=false,busy=false;
try{const x=JSON.parse(localStorage.getItem(KEY)||'null');if(x?.version===1&&x.done&&x.attempts)data=x;}catch(_){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(data));return true;}catch(_){return false;}}
const balance=()=>root.GridClubCredits?.balance?.()||0;
function wallet(){ $('gzWallet').textContent='◉ '+balance(); }
const fmt=ms=>{const n=Math.max(0,Math.ceil(ms/1000));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');};
const spec=()=>STAGES.find(s=>s.id===active?.id),time=()=>Math.max(0,(active?.elapsed||0)+(start===null?0:performance.now()-start));
const available=()=>STAGES.find(s=>!data.done[s.id]);
function stop(){if(start!==null&&active){active.elapsed=time();start=null;}if(timer!==null){clearInterval(timer);timer=null;}save();}
function tick(){if(!active||active.awaitingStart)return;const s=spec();$('gzcTime').textContent=fmt(s.seconds?s.seconds*1000-time():time());if($('gzcResult').open&&!active.won&&!active.expired&&s.seconds)$('gzcResultClock').textContent='Time left: '+fmt(s.seconds*1000-time());if(s.seconds&&time()>=s.seconds*1000&&!active.won&&!active.expired){stop();active.elapsed=s.seconds*1000;active.expired=true;save();render();}}
function run(){if(busy||!visible||view!=='play'||document.hidden||start!==null||!active||active.won||active.expired||active.awaitingStart)return;start=performance.now();timer=setInterval(tick,200);tick();}
function closeResult(){const d=$('gzcResult');if(d.open)d.close();}
function closeTimedIntro(){const d=$('gzcTimedIntro');if(d.open)d.close();}
function playTimed(){if(!visible||view!=='play'||!active?.awaitingStart)return;active.awaitingStart=false;save();closeTimedIntro();render();run();}
function notice(message){$('gzcNotice').textContent=message;$('gzcLiveNotice').textContent=message;}
function panels(v){closeResult();closeTimedIntro();view=v;$('gzHeaderEyebrow').textContent=v==='list'?'ZERO DOWN':'ZERO DOWN · LEVELS';$('gzHeaderTitle').textContent=v==='list'?'Levels':'Zero Down';$('gzcList').hidden=v!=='list';$('gzcPlay').hidden=v!=='play';$('gzcReward').hidden=v!=='reward';}
function make(tag,klass,txt){const e=document.createElement(tag);if(klass)e.className=klass;if(txt!==undefined)e.textContent=String(txt);return e;}
function reconcile(){for(let l=1;l<=LEVELS.length;l++){if(STAGES.filter(s=>s.level===l).every(s=>data.done[s.id])){const a=root.GridClubCredits?.award?.('club:zero-campaign-v1:'+l,20,'zero-campaign');if(a?.awarded&&!data.pendingReward){data.pendingReward={level:l,earned:20};save();}}}wallet();}
function list(){
 stop();active=null;puzzle=null;reconcile();panels('list');const next=available(),host=$('gzcRows');host.replaceChildren();
 $('gzcProgress').textContent=Object.keys(data.done).length+' stages complete';
 LEVELS.forEach(([name,ss],i)=>{const level=i+1,items=STAGES.filter(s=>s.level===level),count=items.filter(s=>data.done[s.id]).length,complete=count===items.length,open=next?.level===level;
 const card=make('button','pipeStage gzcLevelCard');card.type='button';card.dataset.stage=String(i%6+1);card.disabled=!open&&!complete;card.setAttribute('aria-label','Level '+level+' · '+name+' · '+count+' of '+items.length+' stages complete'+(complete?' · Completed':open?'':' · Locked'));
 if(complete)card.setAttribute('aria-disabled','true');
 const number=make('span','pipeStageNum',level),copy=make('span','pipeStageContent'),title=make('strong','','Level '+level+' · '+name),small=make('small','',count+' of '+items.length+' stages complete'),arrow=make('span','pipeChevron',complete?'✓':open?'›':'🔒');copy.append(title,small);card.append(number,copy,arrow);
 if(open)card.onclick=()=>openStage(next.id);host.append(card);});
 if(data.pendingReward)showReward();
}
function show(){visible=true;wallet();list();}
function hide(){root.GridPrepare?.cancel('zero-campaign');visible=false;closeResult();closeTimedIntro();stop();if($('gzcVault')._vaultDispose)$('gzcVault')._vaultDispose();}
function back(){if(view==='reward'){finishReward();return true;}if(view==='play'){list();return true;}hide();return false;}
async function openStage(id){
 const s=available();if(!s||s.id!==id||busy)return;stop();busy=true;
 const saved=data.attempts[id],waiting=!!s.seconds&&(!saved||(saved.awaitingStart===undefined?!saved.expired&&!saved.won&&!saved.state.moves&&!saved.elapsed&&!saved.restarts:saved.awaitingStart));
 const result=await root.GridPrepare.run({owner:'zero-campaign',game:'Zero Down',size:3,timed:waiting?'Zero Down in '+s.seconds+'s or less':'',timedTitle:'This level is timed',task:()=>{const p=puzzleFor(s,saved?.attempt||0);if(saved&&!E.valid(p,saved.state))throw Error('Saved stage unavailable');return p;}});
 busy=false;if(!result||!visible)return;const p=result.value;
 let a=saved;if(!a){a={id,attempt:0,retries:0,restarts:0,elapsed:0,furthest:1,state:E.fresh(p),expired:false,won:false,awaitingStart:false};data.attempts[id]=a;}
 puzzle=p;active=a;a.awaitingStart=false;save();panels('play');render();run();
}
async function retry(fresh){
 if(!active||active.won||active.awaitingStart||busy)return;const s=spec();tick();if(active.expired&&!fresh)return;if(!active.expired&&fresh)return;
 const cost=active.retries===0?0:5;
 if(cost&&balance()<cost){notice('You need 5 Club Credits. Earn more in other levels or Daily Challenges.');return;}
 const msg=(fresh?'Try a new puzzle? The timer will reset.':'Restart the same puzzle? '+(s.seconds?'Your remaining time will not reset.':'Your elapsed time will be retained.'))+(cost?' This costs 5 Club Credits.':' Your first retry is free.');
 if(!confirm(msg))return;
 tick();if(active.expired&&!fresh)return;
 busy=true;stop();let nextPuzzle=puzzle;if(fresh){const result=await root.GridPrepare.run({owner:'zero-campaign',game:'Zero Down',size:3,timed:s.seconds?'Zero Down in '+s.seconds+'s or less':'',timedTitle:'This level is timed',task:()=>puzzleFor(s,active.attempt+1)});if(!result||!visible){busy=false;return;}nextPuzzle=result.value;}
 const key='zero-campaign-v1:'+s.id+':retry:'+ (active.retries+1);
 if(cost&&!root.GridClubCredits?.spend?.(5,'zero-stage-retry',key)){notice('Unable to spend credits. Please try again.');busy=false;run();return;}
 active.retries++;if(fresh){active.attempt++;puzzle=nextPuzzle;active.elapsed=0;active.furthest=1;active.expired=false;active.awaitingStart=false;}
 active.restarts++;active.state=E.fresh(puzzle);save();busy=false;wallet();render();run();
}
function win(){
 stop();active.won=true;const s=spec();data.done[s.id]={elapsed:Math.round(active.elapsed),retries:active.retries};
 const levelDone=STAGES.filter(x=>x.level===s.level).every(x=>data.done[x.id]);
 if(!save()){notice('Progress could not be saved.');return;}
 if(levelDone){const a=root.GridClubCredits?.award?.('club:zero-campaign-v1:'+s.level,20,'zero-campaign');if(a?.awarded){data.pendingReward={level:s.level,earned:a.awarded};save();}if(data.pendingReward){showReward();return;}}
 render();
}
function render(){
 if(!active||!puzzle)return;const s=spec(),st=active.state,status=active.expired?'expired':E.status(st),won=active.won||status==='won',stuck=status==='stuck',finished=won||stuck||active.expired,waiting=!!active.awaitingStart,zeroed=st.cells.filter(n=>n===0).length,cost=active.retries===0?'':' · ◉ 5 credits';
 $('gzcStageTitle').textContent='Level '+s.level+' · Stage '+s.number+' / '+LEVELS[s.level-1][1].length;
 $('gzcStageSpec').textContent=(s.hidden?s.hidden+' hidden number'+(s.hidden===1?'':'s')+' · ':'')+(s.seconds?'Complete within '+s.seconds+'s':'Untimed');$('gzcZeroed').textContent=zeroed+'/9';$('gzcTimeLabel').textContent=s.seconds?'Time left':'Time';$('gzcTime').textContent=fmt(s.seconds?s.seconds*1000-time():time());$('gzcRestarts').textContent=active.restarts;
 notice('');$('gzcBoard').replaceChildren();st.cells.forEach((n,i)=>{const b=make('button','gzCell',n);b.type='button';b.classList.toggle('gzLocked',n===0);b.classList.toggle('gzExact',n>0&&n===st.tray[0]);b.disabled=finished||waiting||n===0||n<st.tray[0];b.onclick=()=>{if(busy||active.expired||active.won||active.awaitingStart)return;tick();if(active.expired||!E.place(puzzle,st,0,i))return;active.furthest=Math.max(active.furthest,st.cursor);if(E.status(st)==='won'){win();return;}save();render();};$('gzcBoard').append(b);});
 $('gzcActive').textContent=st.tray[0]??'·';$('gzcQueue').replaceChildren();for(let i=0;i<E.PREVIEW;i++){const j=st.cursor+i,hidden=E.concealed(puzzle,j,st.cursor,active.furthest);const e=make('span','gzIncoming'+(hidden?' gzMystery':''),hidden?'?':puzzle.numbers[j]??'·');$('gzcQueue').append(e);}
 $('gzcRemaining').textContent='Numbers remaining: '+E.remaining(puzzle,st);$('gzcPuzzleContent').classList.toggle('gzcConcealed',finished||waiting);$('gzcPuzzleContent').inert=finished||waiting;const result=$('gzcResult');result.dataset.outcome=won?'won':active.expired?'expired':'stuck';$('gzcResultTitle').textContent=won?'Zero Down!':active.expired?'Time’s up!':'Grid lock!';$('gzcResultText').textContent=won?'Stage complete · '+fmt(active.elapsed):zeroed+'/9 squares complete';$('gzcResultClock').hidden=!stuck||!s.seconds;$('gzcResultClock').textContent=s.seconds?'Time left: '+fmt(s.seconds*1000-time()):'';
 $('gzcRestart').hidden=won;$('gzcRestart').textContent=(active.expired?'Try new puzzle':'↻ Restart')+cost;$('gzcRestartLive').textContent='↻ Restart'+cost;$('gzcNext').hidden=!won;$('gzcNext').textContent=available()?'Continue ›':'Finish ✓';if(waiting&&visible&&view==='play'){closeResult();$('gzcTimedLimit').textContent='Zero Down in '+s.seconds+'s or less';const intro=$('gzcTimedIntro');if(!intro.open)intro.showModal();}else{closeTimedIntro();if(finished&&visible&&view==='play'){if(!result.open)result.showModal();}else closeResult();}
}
function showReward(){stop();panels('reward');const p=data.pendingReward;$('gzcRewardTitle').textContent='Level '+p.level+' complete!';$('gzcRewardText').textContent=LEVELS[p.level-1][1].length+' stages completed';root.GridClubVault?.show?.('gzcVault',{earned:p.earned,balance:balance(),detail:'Level completion reward'});wallet();}
function finishReward(){if($('gzcVault')._vaultDispose)$('gzcVault')._vaultDispose();data.pendingReward=null;save();list();}
$('gzcTimedIntro').addEventListener('cancel',e=>{e.preventDefault();list();});$('gzcTimedStart').onclick=playTimed;$('gzcResult').addEventListener('cancel',e=>{e.preventDefault();list();});$('gzcRestartLive').onclick=()=>retry(false);$('gzcReturnLive').onclick=list;$('gzcRestart').onclick=()=>retry(!!active?.expired);$('gzcNext').onclick=()=>{const n=available();if(n&&n.level===spec()?.level)openStage(n.id);else list();};$('gzcReturn').onclick=list;$('gzcFinish').onclick=finishReward;
document.addEventListener('visibilitychange',()=>{if(!visible)return;if(document.hidden)stop();else run();});window.addEventListener('pagehide',()=>{if(visible)stop();});
root.GridZeroCampaign=Object.freeze({show,hide,back,puzzleFor,STAGES,LEVELS});
})(globalThis);
