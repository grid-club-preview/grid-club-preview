/* Zero Down campaign v1. Separate from Just Play and global rankings. */
(function(root){
'use strict';
const E=root.GridZeroEngine,$=id=>document.getElementById(id),KEY='gridclub-zero-campaign-v1';
const {LEVELS,STAGES,puzzleFor}=root.GridZeroCampaignRules;
const label=s=>s[0].toUpperCase()+s.slice(1),desc=s=>label(s.mode)+(s.hidden?' · '+s.hidden+'?':'')+(s.seconds?' · '+s.seconds+'s':' · Untimed');
let proof=null;let data={version:1,done:{},attempts:{},pendingReward:null},active=null,puzzle=null,start=null,timer=null,view='list',visible=false,busy=false;
try{const x=JSON.parse((globalThis.GridPlayerStorage||localStorage).getItem(KEY)||'null');if(x?.version===1&&x.done&&x.attempts)data=x;}catch(_){}
function save(){try{(globalThis.GridPlayerStorage||localStorage).setItem(KEY,JSON.stringify(data));return true;}catch(_){return false;}}
const credits=root.GridClubCredits,serverWallet=()=>!!credits?.serverMode();
const balance=()=>credits?.balance?.()||0;
function wallet(){ $('gzWallet').textContent='◉ '+balance(); }
const fmt=ms=>{const n=Math.max(0,Math.ceil(ms/1000));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');};
const spec=()=>STAGES.find(s=>s.id===active?.id),time=()=>Math.max(0,(active?.elapsed||0)+(start===null?0:Date.now()-start));
const available=()=>STAGES.find(s=>!data.done[s.id]);
async function startProof(s,a){proof=null;if(!root.GridAccountLabActive||!root.GridRanked?.configured||a.state.moves||a.elapsed>0)return;try{const r=await root.GridRanked.call('zero_level_start',{stageId:s.id,puzzleAttempt:a.attempt});if(active===a&&r.attemptId)proof={id:r.attemptId,cells:[]};}catch(_){/* gameplay remains local */}}
function stop(){if(start!==null&&active){active.elapsed=time();start=null;}if(timer!==null){clearInterval(timer);timer=null;}save();}
function tick(){if(!active||active.awaitingStart)return;const s=spec();$('gzcTime').textContent=fmt(s.seconds?s.seconds*1000-time():time());if($('gzcResult').open&&!active.won&&!active.expired&&s.seconds)$('gzcResultClock').textContent='Time left: '+fmt(s.seconds*1000-time());if(s.seconds&&time()>=s.seconds*1000&&!active.won&&!active.expired){stop();active.elapsed=s.seconds*1000;active.expired=true;save();render();}}
function run(){if(busy||!visible||view!=='play'||document.hidden||start!==null||!active||active.won||active.expired||active.awaitingStart)return;start=Date.now();timer=setInterval(tick,200);tick();}
function closeResult(){const d=$('gzcResult');if(d.open)d.close();}
function closeTimedIntro(){const d=$('gzcTimedIntro');if(d.open)d.close();}
function playTimed(){if(!visible||view!=='play'||!active?.awaitingStart)return;active.awaitingStart=false;save();closeTimedIntro();render();run();}
function notice(message){$('gzcNotice').textContent=message;$('gzcLiveNotice').textContent=message;}
function panels(v){closeResult();closeTimedIntro();view=v;$('gzHeaderEyebrow').textContent=v==='list'?'ZERO DOWN':'ZERO DOWN · LEVELS';$('gzHeaderTitle').textContent=v==='list'?'Levels':'Zero Down';$('gzcList').hidden=v!=='list';$('gzcPlay').hidden=v!=='play';$('gzcReward').hidden=v!=='reward';}
function make(tag,klass,txt){const e=document.createElement(tag);if(klass)e.className=klass;if(txt!==undefined)e.textContent=String(txt);return e;}
function reconcile(){if(serverWallet()){wallet();return;}if(data.pendingReward){wallet();return;}for(let l=1;l<=LEVELS.length;l++){if(STAGES.filter(s=>s.level===l).every(s=>data.done[s.id])){const a=root.GridClubCredits?.awardLevel?.('zero',l);if(a?.awarded&&!data.pendingReward){data.pendingReward={level:l,earned:a.awarded};save();break;}}}wallet();}
function list(){
 proof=null;stop();active=null;puzzle=null;reconcile();panels('list');const next=available(),host=$('gzcRows');host.replaceChildren();
 $('gzcProgress').hidden=true;
 root.GridClubDailyJourney.levelGrid('gzcRows','zero',LEVELS.map((_,i)=>{const level=i+1,items=STAGES.filter(s=>s.level===level),done=items.every(s=>data.done[s.id]),open=next?.level===level;return {done,enabled:open,open:open?()=>openStage(next.id):null};}));
 if(data.pendingReward)showReward();
}
function show(){visible=true;wallet();list();}
function hide(){proof=null;root.GridPrepare?.cancel('zero-campaign');visible=false;closeResult();closeTimedIntro();stop();if($('gzcVault')._vaultDispose)$('gzcVault')._vaultDispose();}
function back(){if(busy)return true;if(view==='reward'){if(data.pendingReward?.collected){finishReward();return true;}hide();return false;}if(view==='play'){list();return true;}hide();return false;}
async function openStage(id){
 const s=available();if(!s||s.id!==id||busy)return;stop();busy=true;
 let saved=data.attempts[id];if(serverWallet()&&saved?.state?.moves&&!Array.isArray(saved.campaignCells)){if(!confirm('This unfinished stage predates server verification. Restart this stage? Completed stages and Club Credits are preserved.')){busy=false;return;}try{(root.GridPlayerStorage||localStorage).setItem('griddi-legacy-zero-stage-'+id,JSON.stringify(saved));}catch(_){}saved=null;}const waiting=!!s.seconds&&(!saved||(saved.awaitingStart===undefined?!saved.expired&&!saved.won&&!saved.state.moves&&!saved.elapsed&&!saved.restarts:saved.awaitingStart));
 const result=await root.GridPrepare.run({owner:'zero-campaign',game:'Zero Down',size:3,timed:waiting?'Zero Down in '+s.seconds+'s or less':'',timedTitle:'This level is timed',task:()=>{const p=puzzleFor(s,saved?.attempt||0);if(saved&&!E.valid(p,saved.state))throw Error('Saved stage unavailable');return p;}});
 busy=false;if(!result||!visible)return;const p=result.value;
 let a=saved;if(!a){a={id,attempt:0,retries:0,restarts:0,elapsed:0,furthest:1,state:E.fresh(p),expired:false,won:false,awaitingStart:false};data.attempts[id]=a;}
 puzzle=p;active=a;a.awaitingStart=false;save();busy=true;await startProof(s,a);busy=false;if(!visible||active!==a)return;panels('play');render();run();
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
 if(cost&&!(serverWallet()?await credits.pay(5,'zero-stage-retry',key,0):credits?.spend?.(5,'zero-stage-retry',key))){notice('Unable to spend credits. Please try again.');busy=false;run();return;}
 proof=null;active.retries++;if(fresh){active.attempt++;puzzle=nextPuzzle;active.elapsed=0;active.furthest=1;active.expired=false;active.awaitingStart=false;}
 active.restarts++;active.state=E.fresh(puzzle);active.campaignCells=[];save();await startProof(s,active);busy=false;wallet();render();run();
}
async function win(){
 const verified=proof;proof=null;stop();active.won=true;const s=spec();
 if(verified)void root.GridRanked.call('zero_level_submit',{attemptId:verified.id,cells:verified.cells}).catch(()=>{});data.done[s.id]={elapsed:Math.round(active.elapsed),retries:active.retries};
 const levelDone=STAGES.filter(x=>x.level===s.level).every(x=>data.done[x.id]);
 if(!save()){notice('Progress could not be saved.');return;}
 if(serverWallet()){const original=active;busy=true;render();notice('Confirming completion…');try{const result=await credits.verifyStage('zero',s.id,{attempt:original.attempt,cells:original.campaignCells});if(active!==original||root.GridAccountBetaLocked)return;if(levelDone&&!result.pending){const earned=result.already?0:Math.max(0,Number(result.reward)||0);data.pendingReward={level:s.level,earned,collected:!earned};save();}if(result.pending)notice('Credit verification pending.');}finally{busy=false;}if(data.pendingReward){showReward();return;}wallet();render();return;}
 if(levelDone){const a=credits?.awardLevel?.('zero',s.level);if(a&&!a.saveFailed){const earned=a.awarded||0;data.pendingReward={level:s.level,earned,collected:!earned};save();}if(data.pendingReward){showReward();return;}}
 render();
}
function render(){
 if(!active||!puzzle)return;const s=spec(),st=active.state,status=active.expired?'expired':E.status(st),won=active.won||status==='won',stuck=status==='stuck',finished=won||stuck||active.expired,waiting=!!active.awaitingStart,zeroed=st.cells.filter(n=>n===0).length,cost=active.retries===0?'':' · ◉ 5 credits';
 $('gzcStageTitle').textContent='Level '+s.level+' · Stage '+s.number+' / '+LEVELS[s.level-1][1].length;
 $('gzcStageSpec').textContent=(s.hidden?s.hidden+' hidden number'+(s.hidden===1?'':'s')+' · ':'')+(s.seconds?'Complete within '+s.seconds+'s':'Untimed');$('gzcZeroed').textContent=zeroed+'/9';$('gzcTimeLabel').textContent=s.seconds?'Time left':'Time';$('gzcTime').textContent=fmt(s.seconds?s.seconds*1000-time():time());$('gzcRestarts').textContent=active.restarts;
 notice('');$('gzcBoard').replaceChildren();st.cells.forEach((n,i)=>{const b=make('button','gzCell',n);b.type='button';b.classList.toggle('gzLocked',n===0);b.classList.toggle('gzExact',n>0&&n===st.tray[0]);b.disabled=finished||waiting||n===0||n<st.tray[0];b.onclick=()=>{if(busy||active.expired||active.won||active.awaitingStart)return;tick();if(active.expired||!E.place(puzzle,st,0,i))return;if(proof)proof.cells.push(i);if(!Array.isArray(active.campaignCells))active.campaignCells=[];active.campaignCells.push(i);active.furthest=Math.max(active.furthest,st.cursor);if(E.status(st)==='won'){win();return;}save();render();};$('gzcBoard').append(b);});
 $('gzcActive').textContent=st.tray[0]??'·';$('gzcQueue').replaceChildren();for(let i=0;i<E.PREVIEW;i++){const j=st.cursor+i,hidden=E.concealed(puzzle,j,st.cursor,active.furthest);const e=make('span','gzIncoming'+(hidden?' gzMystery':''),hidden?'?':puzzle.numbers[j]??'·');$('gzcQueue').append(e);}
 $('gzcRemaining').textContent='Numbers remaining: '+E.remaining(puzzle,st);$('gzcPuzzleContent').classList.toggle('gzcConcealed',finished||waiting);$('gzcPuzzleContent').inert=finished||waiting;const result=$('gzcResult');result.dataset.outcome=won?'won':active.expired?'expired':'stuck';$('gzcResultTitle').textContent=won?'Zero Down!':active.expired?'Time’s up!':'Grid lock!';$('gzcResultText').textContent=won?'Stage complete · '+fmt(active.elapsed):zeroed+'/9 squares complete';$('gzcResultClock').hidden=!stuck||!s.seconds;$('gzcResultClock').textContent=s.seconds?'Time left: '+fmt(s.seconds*1000-time()):'';
 $('gzcRestart').hidden=won;$('gzcRestart').textContent=(active.expired?'Try new puzzle':'↻ Restart')+cost;$('gzcRestartLive').textContent='↻ Restart'+cost;$('gzcNext').hidden=!won;$('gzcNext').disabled=busy;$('gzcReturn').disabled=busy;$('gzcNext').textContent=available()?'Continue ›':'Finish ✓';if(waiting&&visible&&view==='play'){closeResult();$('gzcTimedLimit').textContent='Zero Down in '+s.seconds+'s or less';const intro=$('gzcTimedIntro');if(!intro.open)intro.showModal();}else{closeTimedIntro();if(finished&&visible&&view==='play'){if(!result.open)result.showModal();}else closeResult();}
}
function showReward(){stop();panels('reward');wallet();const p=data.pendingReward;$('gzcFinish').textContent=p.level===LEVELS.length?'View all levels ›':'Level Up ›';$('gzcRewardTitle').textContent='Level '+p.level+' complete!';$('gzcRewardText').textContent=LEVELS[p.level-1][1].length+' stages completed';root.GridClubVault?.show?.('gzcVault',{earned:p.collected?0:p.earned,balance:balance(),wallet:'gzWallet',getBalance:balance,primary:'gzcFinish',onCollected:()=>{p.collected=true;save();}});}
function finishReward(){if(data.pendingReward&&!data.pendingReward.collected)return;data.pendingReward=null;save();list();if(!data.pendingReward&&available())void openStage(available().id);}
$('gzcTimedIntro').addEventListener('cancel',e=>{e.preventDefault();list();});$('gzcTimedStart').onclick=playTimed;$('gzcResult').addEventListener('cancel',e=>{e.preventDefault();if(!busy)list();});$('gzcRestartLive').onclick=()=>retry(false);$('gzcReturnLive').onclick=list;$('gzcRestart').onclick=()=>retry(!!active?.expired);$('gzcNext').onclick=()=>{const n=available();if(n&&n.level===spec()?.level)openStage(n.id);else list();};$('gzcReturn').onclick=list;$('gzcFinish').onclick=finishReward;
document.addEventListener('visibilitychange',()=>{if(!visible)return;if(document.hidden){save();}else{if(view==='play'&&active)tick();run();}});window.addEventListener('pagehide',()=>{if(visible)stop();});
root.GridZeroCampaign=Object.freeze({show,hide,back,puzzleFor,STAGES,LEVELS});
})(globalThis);
