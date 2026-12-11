/* Grid Club Word Rescue v0.9.42 · hazard-only play display. */
(function(){
'use strict';
const engine=globalThis.GridClubWordRescueEngine;
const $=id=>document.getElementById(id);
const root=$('wordRescueScreen'),home=$('home');
if(!engine||!root||!home||!$('wrEntry'))return;
const KEY='gridclub-word-rescue-alpha-v1',STATS_KEY='gridclub-word-rescue-records-v1',RULES_KEY='gridclub-word-rescue-rules-v1';
let state=null,screen='menu',timer=null,lastTick=0,lastSecond=-1,flash='',rulesOpen=false,firstRules=false;
const rulesSeen=new Set();
const letterButtons=[];
let drawnBlocks=-1;
const safeGet=(key)=>{try{return (globalThis.GridPlayerStorage||localStorage).getItem(key);}catch(_){return null;}};
const safeSave=(key,value)=>{try{(globalThis.GridPlayerStorage||localStorage).setItem(key,JSON.stringify(value));return true;}catch(_){return false;}};
const safeDel=key=>{try{(globalThis.GridPlayerStorage||localStorage).removeItem(key);}catch(_){}};
const readState=()=>{try{const s=JSON.parse(safeGet(KEY)||'null');if(!engine.validState(s)||s.won||s.expired)return null;
  // Repair impossible old racks without consuming a free shuffle, credits
  // or time. Keep construction, score, elapsed time and sunk slots.
  if(!s.rackRules){s.rackRules=3;s.allowTriple=false;}if(!Array.isArray(s.campaignEvents)&&engine.ensurePlayable(s))safeSave(KEY,s);
  return s;
 }catch(_){return null;}};
const credits=globalThis.GridClubCredits,serverWallet=()=>!!credits?.serverMode();let creditPending=false;
const balance=()=>credits?.balance?.()||0;
function trace(run,event){if(Array.isArray(run?.campaignEvents)&&run.campaignEvents.length<6001)run.campaignEvents.push(event);}
async function payWord(cost,kind,ordinal){if(creditPending||!state)return false;const original=state;creditPending=true;root.inert=true;stop();try{return await credits.pay(cost,kind,original.attemptId,ordinal)&&state===original&&!globalThis.GridAccountBetaLocked;}finally{creditPending=false;root.inert=false;if(state===original&&!document.hidden&&!state.won&&!state.expired&&screen==='play')startTimer();}}
const RERACK_COST=5;
const SCORE_KEY='gridclub-word-rescue-scores-v1';
let boardMode='tide',boardPeriod='day',statsMode='all';
let rankStarting=false,boardRequest=0;
const RANK_HISTORY_KEY='gridclub-word-rescue-ranking-status-v1';
let resultReadyAt=0;
const RESULT_TAP_GUARD_MS=900;
const rankedReady=()=>!!globalThis.GridRanked?.configured&&globalThis.navigator?.onLine!==false;
function unrank(reason='Round was saved or paused.'){
 if(state){state.rankEligible=false;state.rankAttempt=null;state.rankReason=state.rankReason||reason;if(state.daily&&dailyRun){dailyRun.eligible=false;dailyRun.rankReason=state.rankReason;storeDaily(dailyRun);}}
 rankStarting=false;
}
function rankHistory(){try{return JSON.parse(safeGet(RANK_HISTORY_KEY)||'{}')||{};}catch(_){return {};}}
function renderRankDetails(){
 const item=rankHistory()[boardMode];
 $('wrBoardLastResult').textContent=item?'Last successful rescue: '+item.score+'. '+item.note:'No submission details recorded for this mode yet.';
}
function rememberRank(run,note){
 const all=rankHistory(),existing=all[run.mode];
 if(!existing||existing.id===run.attemptId||existing.at<=run.rankFinishedAt){
   all[run.mode]={id:run.attemptId,at:run.rankFinishedAt,score:run.score,note};safeSave(RANK_HISTORY_KEY,all);
 }
 if(screen==='leaderboard')renderRankDetails();
 if(screen==='play'&&state===run&&!run.daily){$('wrRankConfirmation').hidden=false;$('wrRankConfirmation').textContent=note;}
}
const makeAttempt=()=>`word:${Date.now()}:${Math.random().toString(36).slice(2,12)}`;
function ensureDictionary(){
 // All words are loaded synchronously from the PWA bundle before this app
 // initialises. No first-launch download, account or connectivity required.
 $('wrDictionaryStatus').textContent=engine.WORD_SET.size.toLocaleString('en-GB')+
   ' English words available · ready offline';
}
const day=()=>new Date().toISOString().slice(0,10);
const formatMs=ms=>{const n=Math.ceil(ms/1000);return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');};
function stop(){if(timer!==null)clearInterval(timer);timer=null;lastTick=0;}
function save(){if(state&&!state.won&&!state.expired)safeSave(KEY,state);else safeDel(KEY);}
function records(){try{const x=JSON.parse(safeGet(STATS_KEY)||'null');return x&&typeof x==='object'?x:{};}catch(_){return {};}}
function modeName(mode){return mode==='sinking'?'Sinking Letters':mode==='raft'?'Raft Escape':'Rising Tide';}
const RULES={
 tide:['Build upwards to save Gridda','Hurry, the tide is rising!','Keep Gridda above the water until the rescue boat arrives.'],
 raft:['Build towards Gridda','Hurry, the shark is approaching!','Reach Gridda before the shark does.'],
 sinking:['Build upwards to save Gridda','The tide is rising and letters are sinking!','Stay above the water until rescue arrives. Every 10 seconds, a letter disappears into the ocean.']

};
function seen(mode){return rulesSeen.has(mode)||safeGet(RULES_KEY+':'+mode)==='true';}
function startTimer(){
 if(!state||state.won||state.expired||rulesOpen||timer!==null||rankStarting||globalThis.GridPrepare.busy())return;
 if(state.daily){startDailyTimer();return;}
 if(state.rankEligible===undefined&&state.elapsedMs===0&&state.words.length===0&&rankedReady()){
   const original=state;rankStarting=true;state.rankEligible=false;
   $('wrDock').inert=true;render();
   const pace=state.mode==='raft'?4:3;
   let timeout;
   globalThis.GridPrepare.run({owner:'word',game:'Word Rescue',size:4,task:()=>Promise.race([globalThis.GridRanked.call('word_start',{mode:original.mode,rackRules:4,raftPace:pace,sinkRules:3}),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Connection timeout')),10000);})]).then(reply=>{if(!reply.attemptId||!Number.isInteger(reply.seed)||reply.rules!==(pace===4?10:9))return null;return {reply,newState:engine.create(reply.seed,original.mode,4,pace,3)};}).catch(()=>null)}).then(result=>{const reply=result?.value?.reply;
     if(state!==original||screen!=='play'||!rankStarting)return;
     if(!reply)throw Error('Ranked rescue unavailable');
     state=result.value.newState;
     state.attemptId=original.attemptId;state.reracks=0;state.started=true;
     state.rankEligible=true;state.rankAttempt=reply.attemptId;state.rankEvents=[];
     delete state.rankReason;
   }).catch(()=>{
     if(state===original&&screen==='play'&&rankStarting)state.rankReason='Could not establish an online ranking session at the start.';
   }).finally(()=>{
     clearTimeout(timeout);
     if(!rankStarting||screen!=='play'||state.attemptId!==original.attemptId)return;
     rankStarting=false;$('wrDock').inert=false;render();save();startTimer();
   });
   return;
 }
 if(state.rankEligible===undefined){state.rankEligible=false;state.rankReason='An online ranking session was unavailable at the start.';}
 lastTick=Date.now();timer=setInterval(tick,125);
}
function showRules(first=false){
 if(!state||rulesOpen||rankStarting)return;
 if(!first&&!state.won&&!state.expired&&state.rankEligible){if(!confirm('Opening instructions pauses this round and makes it personal practice only. Continue?'))return;unrank('Instructions were opened during the round.');}
 stop();rulesOpen=true;firstRules=first;
 const [lead,warning,detail]=RULES[state.mode];
 $('wrRulesMode').textContent=modeName(state.mode);
 $('wrRulesLead').textContent=lead;$('wrRulesWarning').textContent=warning;
 $('wrRulesDetail').textContent=detail+(state.mode==='raft'&&!state.daily?' Call a friend once for 10 Club Credits to gain 10 seconds.':'');
 $('wrRulesBuild').textContent=state.mode==='raft'?'Build words of 3+ letters. Each letter adds one plank.':'Build words of 3+ letters. Each letter adds one block.';
 $('wrRulesShuffle').textContent=state.daily?'One free reshuffle per rescue.':'First reshuffle free; extras cost 5 Club Credits.';
 $('wrRulesDetails').hidden=false;
 $('wrRulesPlay').textContent=first?'Play':state.won||state.expired?'Close':'Continue';$('wrRules').hidden=false;
 $('wrDock').inert=true;render();$('wrRulesPlay').focus?.();
}
function closeRules(){
 if(!rulesOpen)return;
 if(firstRules){rulesSeen.add(state.mode);safeSave(RULES_KEY+':'+state.mode,true);}
 rulesOpen=false;firstRules=false;$('wrRules').hidden=true;$('wrDock').inert=false;
 if(state.won||state.expired){render();return;}
 state.started=true;render();save();startTimer();
}

const CAMPAIGN_KEY='gridclub-word-rescue-campaign-v1';
const CAMPAIGN=[
 ['Shipwrecked','tide',{tide:.85,rescueMs:35000},180],
 ['Shark in the Distance','raft',{shark:5},180],
 ['Drifting Wreckage','sinking',{tide:.9,rescueMs:40000,sinkInterval:12000},180],
 ['Higher Water','tide',{tide:1.03},225],
 ['Make for Shore','raft',{blocks:27},225],
 ['Fading Debris','sinking',{sinkInterval:9000},225],
 ['SOS','tide',{constraint:'start'},240],
 ['Hungry Waters','raft',{shark:-3},240],
 ['Hold On','tide',{rescueMs:49000},270],
 ['Signal Fire','raft',{constraint:'contains'},255],
 ['Storm Tide','tide',{tide:.87,storm:.003},270],
 ['Against the Current','raft',{blocks:30,shark:-3},285],
 ['Vanishing Wreckage','sinking',{sinkInterval:8000},270],
 ['Distress Signal','tide',{constraint:'four'},300],
 ['Ultimate Rescue','mixed',{constraint:'four'},315]
];
const campaignMode=(l,t)=>CAMPAIGN[l-1][1]==='mixed'?['tide','raft','sinking'][t-1]:CAMPAIGN[l-1][1];
function campaignSpec(l,t){
 const [name,,config,target]=CAMPAIGN[l-1],mode=campaignMode(l,t),rules={...config};
 if(l===15)Object.assign(rules,mode==='raft'?{blocks:30,shark:-3}:mode==='sinking'?{sinkInterval:8000,rescueMs:45000}:{tide:.90,storm:.002,rescueMs:48000});
 return {level:l,stage:t,name,mode,target,...rules};
}
function campaignProgress(){try{const x=JSON.parse(safeGet(CAMPAIGN_KEY)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:{};}catch(_){return {};}}
const stageKey=(l,t)=>l+':'+t;
function stageUnlocked(p,l,t){return t>1?!!p[stageKey(l,t-1)]:l===1||!!p[stageKey(l-1,3)];}
function levelSummary(p,l){
 const a=[1,2,3].map(t=>p[stageKey(l,t)]),complete=a.every(Boolean);
 return {complete,score:a.reduce((sum,x)=>sum+(x?.score||0),0),bonus:a.every(x=>x?.bonus),target:CAMPAIGN[l-1][3],count:a.filter(Boolean).length};
}
function awardCampaign(p,l){
 const s=levelSummary(p,l);if(!s.complete)return 0;
 return globalThis.GridClubCredits?.awardLevel?.('word',l)?.awarded||0;
}
let campaignLevel=null;
function campaignMenu(level=null){globalThis.GridClubDailyJourney?.closeResult('wordRescue');
 globalThis.GridClubVault?.show('wrCampaignVault',{earned:0});$('wrDaily').hidden=true;
 if(rankStarting||state?.rankEligible&&!state.won){unrank();save();}
 stop();boardRequest++;screen='campaign';$('wrFreePicker').hidden=true;globalThis.GridJustPlayAccess.leave('wordRescue');$('wrMenu').hidden=true;$('wrPlay').hidden=true;$('wrLeaderboard').hidden=true;$('wrStats').hidden=true;$('wrCampaign').hidden=false;$('wrInfo').hidden=true;$('wrRules').hidden=true;
 const p=campaignProgress(),list=$('wrCampaignList');list.replaceChildren();
 $('wrCampaignSummary').textContent='';
 $('wrCampaignTitle').textContent=level?'Level '+level:'Levels';
 $('wrCampaignBack').hidden=!level;campaignLevel=level;
 const add=(title,detail,enabled,action)=>{const b=document.createElement('button');b.type='button';b.className='wrMode';b.disabled=!enabled;const copy=document.createElement('span'),a=document.createElement('strong'),d=document.createElement('small'),mark=document.createElement('span');a.textContent=title;d.textContent=detail;copy.append(a,d);mark.textContent=enabled?'›':'🔒';b.append(copy,mark);b.onclick=action;list.append(b);};
 if(!level){$('wrWallet').textContent='◉ '+balance();globalThis.GridClubDailyJourney.levelGrid('wrCampaignList','word',CAMPAIGN.map((_,i)=>({done:levelSummary(p,i+1).complete,enabled:stageUnlocked(p,i+1,1),open:()=>campaignMenu(i+1)})));}
 else{
   globalThis.GridClubDailyJourney.levelGrid('wrCampaignList','word',[],false);
   const s=levelSummary(p,level);$('wrWallet').textContent='◉ '+balance();
   $('wrCampaignSummary').textContent=s.count+'/3 stages · Score '+s.score+'/'+s.target+' · Bonus '+(s.bonus?'✓':'5+ letter word each stage');
   [1,2,3].forEach(t=>{const rec=p[stageKey(level,t)],spec=campaignSpec(level,t);add('Stage '+t,(rec?'Completed · Best '+rec.score+' · ':'')+modeName(spec.mode)+' · '+campaignDescription(spec),stageUnlocked(p,level,t),()=>begin(spec.mode,false,spec));});
 }
}
async function campaignFinish(run){
 if(!run.won)return '';
 const c=run.campaign,p=campaignProgress(),key=stageKey(c.level,c.stage),old=p[key],alreadyComplete=levelSummary(p,c.level).complete;
 p[key]={score:Math.max(old?.score||0,run.score),bonus:!!old?.bonus||run.words.some(w=>w.word.length>=5)};
 if(!safeSave(CAMPAIGN_KEY,p))return ' Campaign progress could not be saved.';
 let earned=0;if(serverWallet()){const result=await credits.verifyStage('word',key,{seed:run.campaignSeed,events:run.campaignEvents,attemptId:run.attemptId});earned=result.already?0:result.reward||0;run.campaignPending=!!result.pending;}else earned=alreadyComplete?0:awardCampaign(p,c.level);
 run.campaignReward=earned;
 return levelSummary(p,c.level).complete?'Level '+c.level+' complete!':'Stage complete!';
}
function campaignConstraint(s){
 const type=s.campaign?.constraint;if(!type)return '';
 trace(s,{type:'constraint'});
 const signature=s.rack.join(',')+'|'+s.used.join(',');
 if(s.campaign.constraintSignature===signature)return s.campaign.letter||'';
 if(type==='four'){
   for(let i=0;i<24&&engine.shortChoices(s.rack,s.used)[4]===0;i++)engine.rerack(s);
   s.campaign.constraintSignature=s.rack.join(',')+'|'+s.used.join(',');return '';
 }
 const words=engine.possibleWords(s.rack,s.used),word=words.find(w=>w.length===3||w.length===4)||words[0]||'';
 s.campaign.letter=type==='start'?word[0]||'':word[Math.min(1,word.length-1)]||'';
 s.campaign.constraintSignature=signature;
 return s.campaign.letter;
}
function campaignDescription(c){
 const parts=[];if(c.mode==='raft')parts.push((c.blocks||24)+' planks to safety');else parts.push('Hold on for '+((c.rescueMs||45000)/1000)+'s');
 if(c.shark<0)parts.push('faster shark');if(c.shark>0)parts.push('extra time');if(c.sinkInterval)parts.push('letters sink every '+c.sinkInterval/1000+'s');if(c.storm)parts.push('accelerating tide');else if(c.tide>1)parts.push('faster tide');
 if(c.constraint==='start')parts.push('start with highlighted letter');if(c.constraint==='contains')parts.push('use highlighted letter');if(c.constraint==='four')parts.push('4+ letter words');return parts.join(' · ');
}
function campaignText(s){
 const c=s.campaign;if(!c)return '';
 const letter=campaignConstraint(s);
 const rule=c.constraint==='start'?' · Start words with '+letter:c.constraint==='contains'?' · Include '+letter+' in every word':c.constraint==='four'?' · Words must have 4+ letters':'';
 return 'Level '+c.level+' · Stage '+c.stage+'/3'+rule;
}


const DAILY_KEY='gridclub-word-rescue-daily-v1';
let dailyRun=null,dailyBusy=false,dailyBoardRequest=0;
const SINGLE_RESCUE_START='2026-12-14';
const dailyStageCount=d=>d>=SINGLE_RESCUE_START?1:3;
function tripleSpec(day,index){
 const n=Math.floor(Date.parse(day+'T00:00:00Z')/86400000),modes=['tide','raft','sinking'];
 const order=n%2===0?modes:[modes[0],modes[2],modes[1]];
 const single=dailyStageCount(day)===1;
 let seed=2166136261;for(const ch of (single?'word-daily-v2:':'word-daily-v1:')+day+':'+index){seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;}
 const mode=single?modes[seed%3]:order[((n%3)+index)%3];
 return {mode,seed:seed||1};
}
function tripleTotal(stages,day){const lengths=new Set(stages.flatMap(x=>x.lengths||[]));return {rescues:stages.filter(x=>x.won).length,score:stages.reduce((n,x)=>n+x.score,0)+(dailyStageCount(day)===1?0:[5,6,7].reduce((n,l)=>n+(lengths.has(l)?(l-4)*10:0),0)),elapsedMs:stages.reduce((n,x)=>n+x.elapsedMs,0)};}
function dailyRecords(){try{return JSON.parse(safeGet(DAILY_KEY)||'{}')||{};}catch(_){return {};}}
function dailyStored(){return dailyRecords()[day()]||null;}
function storeDaily(run){if(run.practice)return true;const all=dailyRecords();all[run.day]=run;return safeSave(DAILY_KEY,all);}
function dailyStatus(run){return run?.verified?'Your result is on the leaderboard':run?.pending?'Result saved. Leaderboard submission pending.':'Personal result only. '+(run?.rankReason||'Online verification unavailable.');}
function dailyMenu(retry=true){globalThis.GridClubDailyJourney?.closeResult('wordRescue');
 globalThis.GridClubVault?.show('wrCampaignVault',{earned:0}); if(state?.daily&&screen==='play'&&!state.won&&!state.expired){unrank('Round paused.');save();}
 else if(screen==='play'&&!state?.won&&!state?.expired){unrank();save();}
 stop();screen='daily';$('wrFreePicker').hidden=true;globalThis.GridJustPlayAccess.leave('wordRescue');boardRequest++;$('wrMenu').hidden=true;$('wrPlay').hidden=true;$('wrCampaign').hidden=true;$('wrLeaderboard').hidden=true;$('wrStats').hidden=true;$('wrDaily').hidden=false;$('wrRules').hidden=true;$('wrInfo').hidden=true;
 const run=dailyStored(),total=tripleTotal(run?.stages||[],day()),count=dailyStageCount(day());
 $('wrDailyTitle').textContent=count===1?modeName(tripleSpec(day(),0).mode):'Triple Rescue';$('wrDailyDescription').textContent=count===1?'Save Gridda and score as many points as possible.':'Three rescues. Save Gridda as often as you can. Find 5, 6 and 7-letter words for one-time bonuses of 10, 20 and 30 points.';
 $('wrDailyDate').textContent=day();$('wrDailyPlay').textContent=run?.completed?'Practise today’s rescue':run?'Continue today’s rescue':'Play today’s rescue';$('wrDailyPlay').classList.toggle('wrActionMain',!run?.completed);
 $('wrDailySummary').textContent=run?.completed?total.rescues+'/'+count+' saved · '+total.score+' points':'';
 const list=$('wrDailyStages');list.replaceChildren();
 for(let i=0;i<count;i++){const result=run?.stages?.[i],row=document.createElement('div');row.className='wrDailyStage';const title=document.createElement('strong'),detail=document.createElement('span');title.textContent=(count===1?'':(i+1)+'. ')+modeName(tripleSpec(day(),i).mode);detail.textContent=result?(result.won?'✓ Saved':'✕ Failed')+' · '+result.score: 'Waiting';row.append(title,detail);list.append(row);}
 $('wrDailyConfirmation').hidden=!run?.completed&&!run?.pending;$('wrDailyConfirmation').textContent=run?.completed||run?.pending?dailyStatus(run):'';
 globalThis.GridClubDailyJourney.update('wordRescue',!!run?.completed,'wrDailyNext','wrDailyTomorrow','wrDailyHome');
 refreshDailyBoard();if(retry&&run?.pending&&!dailyBusy){dailyRun=run;void retryDailyPending();}
}
async function refreshDailyBoard(){
 const request=++dailyBoardRequest,list=$('wrDailyRows');list.replaceChildren();$('wrDailyRank').textContent='Loading rankings…';
 if(!rankedReady()){$('wrDailyRank').textContent='Leaderboard unavailable offline.';return;}
 try{const requestedDay=day(),result=await globalThis.GridRanked.call('word_daily_board',{day:requestedDay});if(screen!=='daily'||request!==dailyBoardRequest||day()!==requestedDay)return;
 for(const row of result.entries||[]){const tr=document.createElement('tr');for(const v of [row.rank<=3?['🥇','🥈','🥉'][row.rank-1]:row.rank,(row.name||'Player')+(row.isYou?' (You)':''),row.rescues+'/'+dailyStageCount(requestedDay),row.score]){const td=document.createElement('td');td.textContent=v;tr.append(td);}list.append(tr);}
 $('wrDailyRank').textContent=result.yourRank?'Your position: '+result.yourRank+' of '+result.total:result.total?'Players: '+result.total:'No ranked rescues yet today.';
 }catch(_){if(screen==='daily'&&request===dailyBoardRequest)$('wrDailyRank').textContent='Could not load rankings. Try Refresh.';}
}
function startDaily(){
 if(dailyBusy)return;const existing=dailyStored();if(existing?.pending){dailyRun=existing;void retryDailyPending();$('wrDailyConfirmation').hidden=false;$('wrDailyConfirmation').textContent='Previous rescue awaiting verification. Retry when connected.';return;}const saved=readState();
 if(saved&&!saved.daily&&!confirm('Start a daily rescue? Your unfinished game will be replaced.'))return;
 if(existing?.completed)dailyRun={day:day(),stages:[],practice:true,eligible:false};
 else dailyRun=existing||{day:day(),stages:[],eligible:true,practice:false};
 if(!dailyRun.practice&&saved?.daily?.day===dailyRun.day&&saved.daily.index===dailyRun.stages.length){dailyRun.eligible=false;storeDaily(dailyRun);return begin(saved.mode,true);}
 if(dailyRun.stages.length>=dailyStageCount(dailyRun.day)){dailyMenu();return;}
 storeDaily(dailyRun);nextDailyStage();
}
function nextDailyStage(){
 if(!dailyRun||dailyRun.day!==day())return dailyMenu();
 if(dailyRun.pending){void retryDailyPending();$('wrRankConfirmation').hidden=false;$('wrRankConfirmation').textContent='Previous rescue awaiting verification. Retry when connected.';return;}
 if(dailyRun.stages.length>=dailyStageCount(dailyRun.day))return dailyMenu();
 const index=dailyRun.stages.length,spec=tripleSpec(dailyRun.day,index);
 begin(spec.mode,false,null,{day:dailyRun.day,index,seed:spec.seed,practice:dailyRun.practice});
}
function startDailyTimer(){
 const run=state,meta=run.daily;
 if(run.dailyStarted||!dailyRun?.eligible||dailyRun.practice||!rankedReady()){
   if(!run.dailyStarted&&dailyRun){dailyRun.eligible=false;dailyRun.rankReason='An online ranking session was unavailable at the start.';storeDaily(dailyRun);}
   run.dailyStarted=true;run.rankEligible=!!run.dailyRanked&&!!dailyRun?.eligible;
   lastTick=Date.now();timer=setInterval(tick,125);return;
 }
 rankStarting=true;$('wrDock').inert=true;render();let timeout;
 globalThis.GridPrepare.run({owner:'word',game:'Word Rescue',size:4,task:()=>Promise.race([globalThis.GridRanked.call('word_daily_start',{index:meta.index,day:meta.day}),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Connection timeout')),10000);})]).catch(()=>null)}).then(result=>{const reply=result?.value;
 if(state!==run||screen!=='play'||!rankStarting)return;
 if(!reply||reply.seed!==meta.seed||reply.mode!==run.mode)throw Error('Daily version mismatch');
 run.dailyRanked=true;run.rankEligible=true;run.rankEvents=[];
 }).catch(()=>{if(state===run&&dailyRun){dailyRun.eligible=false;dailyRun.rankReason='Could not establish an online ranking session.';storeDaily(dailyRun);run.rankEligible=false;}}).finally(()=>{
 clearTimeout(timeout);if(state!==run||screen!=='play'||!rankStarting)return;
 rankStarting=false;run.dailyStarted=true;$('wrDock').inert=false;save();render();startTimer();
 });
}
function syncWordDailyResult(){
 const final=!!(state?.daily&&dailyRun?.completed),complete=final&&!dailyRun.practice,ready=complete&&(!dailyBusy||credits?.weeklyMode?.(dailyRun.day))&&!vaultPending()&&!vaultAnimation;
 $('wrResult').dataset.dailyFinal=String(final);
 $('wrResultModes').disabled=final&&!dailyRun.practice&&!ready;
 if(complete){$('wrRankConfirmation').hidden=false;$('wrRankConfirmation').textContent=dailyBusy?'Result saved · verifying…':dailyStatus(dailyRun);}
 globalThis.GridClubDailyJourney.update('wordRescue',ready,'wrResultNextDaily','wrResultDailyDone','wrResultHome');
 if(!final&&dailyRun?.pending){$('wrRankConfirmation').hidden=false;$('wrRankConfirmation').textContent=dailyBusy?'Submitting your result…':dailyStatus(dailyRun);}
 if(final){
   $('wrTryAgain').hidden=true;
   $('wrResultHome').hidden=!(ready||dailyRun.practice);
 }
}
function finishDaily(run){
 const meta=run.daily;if(!dailyRun||dailyRun.day!==meta.day)return;
 const result={mode:run.mode,won:run.won,score:run.score,elapsedMs:Math.round(run.elapsedMs),lengths:[...new Set(run.words.map(w=>w.word.length))]};
 if(dailyRun.stages.length!==meta.index)return;
 dailyRun.stages.push(result);
 const final=meta.index===dailyStageCount(meta.day)-1,total=tripleTotal(dailyRun.stages,meta.day);
 if(final){dailyRun.completed=true;dailyRun.verified=false;}
 const saved=storeDaily(dailyRun);
 if(final&&!dailyRun.practice&&saved&&!serverWallet()&&!credits?.weeklyMode?.(meta.day)){const amount=[0,3,6,10][total.rescues];if(amount){const award=globalThis.GridClubCredits?.award('club:word:daily:'+meta.day,amount,'word-daily');dailyRun.credits=award?.awarded||0;storeDaily(dailyRun);}}
 $('wrResultCampaignNote').hidden=false;$('wrResultCampaignNote').textContent=total.rescues+'/'+(meta.index+1)+' saved · '+total.score+' total points';
 $('wrTryAgain').textContent='Continue ›';if(final)$('wrResultModes').textContent='View results';
 if(dailyRun.practice||!dailyRun.eligible||!run.rankEligible||!run.dailyRanked){dailyRun.eligible=false;dailyRun.rankReason ||= run.rankReason||'No verified online session.';storeDaily(dailyRun);return;}
 dailyRun.pending={index:meta.index,day:meta.day,events:run.rankEvents,elapsedMs:result.elapsedMs};storeDaily(dailyRun);void retryDailyPending();
}
async function retryDailyPending(){
 const active=dailyRun?.day===day()&&!dailyRun.practice?dailyRun:dailyStored();
 if(!active?.pending||dailyBusy||!rankedReady()||active.day!==day()||globalThis.GridAccountBetaLocked)return;
 dailyBusy=true;let timeout;const pinned=globalThis.GridAccountPinnedPlayer;const stillCurrent=()=>!globalThis.GridAccountBetaLocked&&globalThis.GridAccountPinnedPlayer===pinned;
 try{
   const payload=active.pending,submit=()=>globalThis.GridRanked.call('word_daily_submit',payload);
   const reply=await Promise.race([submit().catch(()=>submit()),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Connection timeout')),12000);})]);
   if(!stillCurrent())return;if(reply.verified!==true)throw Error('HTTP 409 · Not verified');
   if(payload.index===dailyStageCount(active.day)-1){active.verified=true;if(serverWallet()&&!credits?.weeklyMode?.(active.day)){const reward=reply.walletReward??await Promise.race([credits.verifiedDaily('word',active.day),new Promise(resolve=>setTimeout(()=>resolve({pending:true}),1500))]);active.credits=reward.reward||0;active.creditPending=!!reward.pending;}else if(credits?.weeklyMode?.(active.day)){active.credits=0;active.creditPending=false;}}
   delete active.pending;
 }catch(error){
   if(!stillCurrent())return;const detail=String(error?.message||error);
   if(/HTTP 4\d\d/.test(detail)&&!(/HTTP (401|429)/.test(detail))){active.eligible=false;active.rankReason=/timing/i.test(detail)?'Timing verification failed.':'Leaderboard submission could not be verified.';delete active.pending;}
 }finally{clearTimeout(timeout);dailyBusy=false;if(!stillCurrent())return;storeDaily(active);if(screen==='daily'){dailyMenu(false);}else if(screen==='play'&&state?.daily){$('wrTryAgain').disabled=false;syncWordDailyResult();if(serverWallet()&&active.completed&&active.credits&&!active.vaultFilled){globalThis.GridClubDailyJourney.closeResult('wordRescue');showDailyResult();}if(active.pending){$('wrRankConfirmation').hidden=false;$('wrRankConfirmation').textContent=dailyStatus(active);}}}
}

let vaultAnimation=false;
function vaultPending(){return !!(state?.daily&&!credits?.weeklyMode?.(dailyRun?.day)&&dailyRun?.completed&&!dailyRun.practice&&dailyRun.credits&&!dailyRun.vaultFilled);}
function showWallet(){ $('wrWallet').textContent='◉ '+Math.max(0,balance()-(vaultPending()?dailyRun.credits:0));}
function viewTriple(){
 const panel=$('wrTripleResults'),show=panel.hidden;panel.hidden=!show;
 $('wrResultModes').textContent=show?'‹ Back':'View results';
 $('wrResultOutcome').hidden=show;$('wrResultText').hidden=show;
 if(!show)return;
 panel.replaceChildren();const totals=tripleTotal(dailyRun.stages,dailyRun.day);
 for(const result of dailyRun.stages){const row=document.createElement('div'),name=document.createElement('strong'),detail=document.createElement('span');row.className='wrDailyStage';name.textContent=modeName(result.mode);detail.textContent=(result.won?'✓ Saved':'✕ Failed')+' · '+result.score+' pts';row.append(name,detail);panel.append(row);}
 if(dailyStageCount(dailyRun.day)===3){const bonus=document.createElement('p');bonus.textContent='Word bonuses: +'+(totals.score-dailyRun.stages.reduce((n,r)=>n+r.score,0))+' points';panel.append(bonus);}
}
function showDailyResult(){
 if(!state?.daily||!dailyRun?.completed||dailyRun.practice)return false;
 const active=dailyRun,total=tripleTotal(active.stages,active.day),amount=vaultPending()?active.credits:0;
 $('wrResult').hidden=true;
 return globalThis.GridClubDailyJourney.showResult('wordRescue',{day:active.day,detail:'Daily Challenge complete · '+total.rescues+'/'+dailyStageCount(active.day)+' saved · '+total.score+' points',statusSource:'wrRankConfirmation',earned:amount,balance:balance(),wallet:'wrWallet',getBalance:balance,canCollect:()=>performance.now()>=resultReadyAt,
 onBoard:()=>{dailyMenu();requestAnimationFrame(()=>$('wrDailyRows').scrollIntoView({block:'center'}));},
 onCollected:()=>{active.vaultFilled=true;storeDaily(active);vaultAnimation=false;if(dailyRun===active&&state?.daily&&screen==='play')syncWordDailyResult();}});
}
function dailyObjective(s){
 const stages=[...(dailyRun?.stages||[]).slice(0,s.daily.index),{won:s.won,score:s.score,elapsedMs:s.elapsedMs,lengths:s.words.map(w=>w.word.length)}];
 const total=tripleTotal(stages,s.daily.day),lengths=new Set(stages.flatMap(x=>x.lengths||[]));
 if(dailyStageCount(s.daily.day)===1)return modeName(s.mode)+' · Daily Challenge';
 return 'Rescue '+(s.daily.index+1)+'/3 · Bonuses '+[5,6,7].map(l=>l+' '+(lengths.has(l)?'✓':'○')).join(' · ')+' · '+total.score+' total pts';
}

function menu(){if(screen==='select')globalThis.GridPrepare?.cancel('word');$('wrFreePicker').hidden=true;globalThis.GridJustPlayAccess.leave('wordRescue');globalThis.GridClubDailyJourney?.closeResult('wordRescue');
 globalThis.GridClubVault?.show('wrCampaignVault',{earned:0});$('wrDaily').hidden=true;
 $('wrCampaign').hidden=true;
 if(rankStarting||state?.rankEligible&&!state.won){unrank();save();}
 boardRequest++;
 rulesOpen=false;firstRules=false;$('wrRules').hidden=true;$('wrDock').inert=false;$('wrInfo').hidden=true;
 stop();screen='menu';$('wrMenu').hidden=false;$('wrPlay').hidden=true;$('wrLeaderboard').hidden=true;$('wrStats').hidden=true;
 const saved=readState();$('wrContinue').hidden=!saved||!!saved.daily||!!saved.campaign;$('wrCampaignContinue').hidden=!saved?.campaign||!!saved.daily;
 ensureDictionary();
 if(saved&&!saved.campaign&&!saved.daily)$('wrContinueLabel').textContent='Continue last game';
 $('wrWallet').textContent='◉ '+balance();

}
function homeScreen(){$('wrFreePicker').hidden=true;globalThis.GridJustPlayAccess.leave('wordRescue');globalThis.GridClubDailyJourney?.closeResult('wordRescue');globalThis.GridClubVault?.show('wrCampaignVault',{earned:0});globalThis.GridPrepare?.cancel('word');if(!root.hidden&&screen==='play'){if(rankStarting||state?.rankEligible&&!state.won&&!state.expired)unrank();save();}stop();root.hidden=true;home.hidden=false;}
function open(){
 home.hidden=true;root.hidden=false;menu();
}
function scoreHistory(){
 try{const items=JSON.parse(safeGet(SCORE_KEY)||'[]');return Array.isArray(items)?items.filter(x=>x&&typeof x.id==='string'&&['tide','raft','sinking'].includes(x.mode)&&Number.isFinite(x.score)&&Number.isFinite(x.ms)&&Number.isFinite(x.at)):[];}catch(_){return [];}
}
function scoreRows(mode,period,now=Date.now()){
 const date=new Date(now).toISOString().slice(0,10);
 return scoreHistory().filter(x=>{
   if(x.mode!==mode||x.won===false||x.rescueRules!==(mode==='raft'?2:3))return false;
   const completed=new Date(x.at).toISOString().slice(0,10);
   return period==='all'||(period==='day'?completed===date:completed.slice(0,7)===date.slice(0,7));
 }).sort((a,b)=>b.score-a.score||a.ms-b.ms||a.at-b.at).slice(0,10);
}
async function renderScoreboard(){
 for(const [id,value] of [['wrBoardTide','tide'],['wrBoardRaft','raft'],['wrBoardSinking','sinking']])$(id).setAttribute('aria-pressed',String(boardMode===value));
 for(const [id,value] of [['wrBoardDay','day'],['wrBoardMonth','month'],['wrBoardAll','all']])$(id).setAttribute('aria-pressed',String(boardPeriod===value));
 renderRankDetails();
 const list=$('wrBoardRows'),request=++boardRequest;
 list.replaceChildren();$('wrBoardEmpty').hidden=false;$('wrBoardRank').textContent='';
 $('wrBoardEmpty').textContent='Loading global rankings…';
 if(!rankedReady()){$('wrBoardEmpty').textContent='Global leaderboard unavailable offline. Your stats remain available.';return;}
 try{
   const result=await globalThis.GridRanked.call('word_leaderboard',{mode:boardMode,period:boardPeriod,rackRules:4,raftPace:3,sinkRules:3});
   if(request!==boardRequest||screen!=='leaderboard')return;
   const rows=result.entries||[];
   $('wrBoardEmpty').hidden=rows.length>0;$('wrBoardEmpty').textContent='No ranked rescues in this period yet.';
   for(const row of rows){
     const tr=document.createElement('tr');
     if(row.isYou)tr.className='wrBoardYou';
     for(const value of [String(row.rank<=3?['🥇','🥈','🥉'][row.rank-1]:row.rank),(row.name||'Player')+(row.isYou?' (You)':''),String(row.score)]){
       const td=document.createElement('td');td.textContent=value;tr.append(td);
     }
     list.append(tr);
   }
   $('wrBoardRank').textContent=result.yourRank?'Your position: '+result.yourRank+' of '+result.total+' · Score '+result.yourScore:result.total+' ranked player'+(result.total===1?'':'s');
 }catch(_){if(request===boardRequest&&screen==='leaderboard')$('wrBoardEmpty').textContent='Could not load global rankings. Try Refresh.';}
}
function showScoreboard(mode=boardMode){
 $('wrDaily').hidden=true;
 if(screen==='play')save();
 stop();screen='leaderboard';$('wrFreePicker').hidden=true;globalThis.GridJustPlayAccess.leave('wordRescue');boardMode=mode;
 $('wrMenu').hidden=true;$('wrPlay').hidden=true;$('wrLeaderboard').hidden=false;$('wrStats').hidden=true;$('wrInfo').hidden=true;
 renderScoreboard();
}
function personalStats(mode){
 const rows=scoreHistory().filter(x=>mode==='all'||x.mode===mode);
 const wins=rows.filter(x=>x.won!==false),tracked=rows.filter(x=>typeof x.won==='boolean');
 const trackedWins=tracked.filter(x=>x.won).length;
 const older=Object.entries(records()).filter(([key])=>mode==='all'||key===mode).map(([,x])=>x).filter(x=>x&&Number.isFinite(x.seconds));
 const bestTimes=wins.map(x=>x.ms).concat(older.map(x=>x.seconds*1000));
 const scores=wins.map(x=>x.score).concat(older.map(x=>x.score).filter(Number.isFinite));
 return {
   rescues:wins.length,rounds:tracked.length,defeats:tracked.length-trackedWins,
   success:tracked.length?Math.round(trackedWins/tracked.length*100):null,
   score:scores.length?Math.max(...scores):null,
   fastest:bestTimes.length?Math.min(...bestTimes):null,
   average:wins.length?wins.reduce((sum,x)=>sum+x.score,0)/wins.length:null,
   longest:tracked.reduce((max,x)=>Math.max(max,x.longest||0),0)
 };
}
function renderPersonalStats(){
 for(const [id,value] of [['wrStatsAll','all'],['wrStatsTide','tide'],['wrStatsRaft','raft'],['wrStatsSinking','sinking']])$(id).setAttribute('aria-pressed',String(statsMode===value));
 const s=personalStats(statsMode);
 const values=[
   ['Successful rescues',s.rescues],['Rounds tracked',s.rounds],['Defeats',s.defeats],
   ['Success rate',s.success===null?'—':s.success+'%'],
   ['Highest recorded score',s.score??'—'],['Fastest rescue',s.fastest===null?'—':(s.fastest/1000).toFixed(1)+'s'],
   ['Average rescue score',s.average===null?'—':s.average.toFixed(1)],['Longest word',s.longest?s.longest+' letters':'—'],['vs Global','—']
 ];
 const grid=$('wrStatsGrid');grid.replaceChildren();
 for(const [label,value] of values){const card=document.createElement('div');card.className='wrStat';const name=document.createElement('small');name.textContent=label;const number=document.createElement('strong');number.textContent=String(value);card.append(name,number);grid.append(card);if(label==='vs Global'){const samples=globalThis.GridPerformance?.samples(statsMode==='all'?'word:':'word:'+statsMode+':')||[];globalThis.GridPerformance?.compare([{samples}]).then(v=>globalThis.GridPerformance.show(number,v[0],'',true));}}
}
function showStats(){
 $('wrDaily').hidden=true;
 boardRequest++;stop();screen='stats';$('wrFreePicker').hidden=true;globalThis.GridJustPlayAccess.leave('wordRescue');$('wrMenu').hidden=true;$('wrPlay').hidden=true;$('wrLeaderboard').hidden=true;$('wrStats').hidden=false;$('wrInfo').hidden=true;
 renderPersonalStats();void globalThis.GridClubDailyJourney.statsBoard('wordRescue');
}
function persistRecord(){
 const entries=scoreHistory();
 if(!entries.some(x=>x.id===state.attemptId)){
   entries.push({id:state.attemptId,mode:state.mode,score:state.score,ms:state.elapsedMs,at:Date.now(),reracks:state.reracks||0,rescueRules:state.rescueRules||1,won:state.won,words:state.words.length,longest:state.words.reduce((max,x)=>Math.max(max,x.word.length),0)});
   safeSave(SCORE_KEY,entries);
 }
 if(!state.won)return;
 const previous=records(),time=Math.round(state.elapsedMs/1000),mode=state.mode;
 if(!previous[mode]||time<previous[mode].seconds){
   previous[mode]={seconds:time,score:state.score,words:state.words.length};
   safeSave(STATS_KEY,previous);
 }
}
// Rotate through each mode's pool, avoiding the last displayed title even
// when switching modes. Store only the rotation cursor, separate from scores.
const WIN_KEY='gridclub-word-rescue-win-messages-v1';
let winRotation=null;
function victoryTitle(mode){
 if(!winRotation){
   try{winRotation=JSON.parse(safeGet(WIN_KEY)||'null');}catch(_){}
   if(!winRotation||typeof winRotation!=='object'||Array.isArray(winRotation))winRotation={};
 }
 const catalog=globalThis.GridClubWinMessages?.wordRescue;
 const general=catalog?.general||['Safe at last!','What a rescue!','What a relief!'];
 const specific=catalog?.[mode]||[];
 // Interleave mode-specific messages rather than leaving them until the end.
 const pool=general.flatMap((phrase,i)=>i<specific.length?[phrase,specific[i]]:[phrase]);
 const n=pool.length;
 let i=Number.isInteger(winRotation[mode])&&winRotation[mode]>=0?winRotation[mode]%n:0;
 if(n>1&&pool[i]===winRotation.last)i=(i+1)%n;
 const title=pool[i];
 winRotation[mode]=(i+1)%n;winRotation.last=title;safeSave(WIN_KEY,winRotation);
 return title;
}
const LOSS_KEY='gridclub-word-rescue-loss-messages-v1';
let lossRotation=null;
function defeatTitle(mode){
 if(!lossRotation){
   try{lossRotation=JSON.parse(safeGet(LOSS_KEY)||'null');}catch(_){}
   if(!lossRotation||typeof lossRotation!=='object'||Array.isArray(lossRotation))lossRotation={};
 }
 const catalog=globalThis.GridClubWinMessages?.wordRescueLoss;
 const general=catalog?.general||['This is awkward.','Poor Gridda.','Better luck next time, Gridda.','Oh no!'];
 const specific=catalog?.[mode]||(mode==='raft'?['Shark meat.']:['The water caught up!']);
 const pool=general.flatMap((phrase,i)=>i<specific.length?[phrase,specific[i]]:[phrase]);
 const n=pool.length;
 let i=Number.isInteger(lossRotation[mode])&&lossRotation[mode]>=0?lossRotation[mode]%n:0;
 if(n>1&&pool[i]===lossRotation.last)i=(i+1)%n;
 const title=pool[i];
 lossRotation[mode]=(i+1)%n;lossRotation.last=title;safeSave(LOSS_KEY,lossRotation);
 return title;
}
function publishRank(run){
 run.rankFinishedAt=Date.now();
 if(!run.rankEligible||!run.rankAttempt){rememberRank(run,run.rankReason||'No online ranking session was established.');return;}
 const payload={attemptId:run.rankAttempt,events:run.rankEvents,elapsedMs:Math.round(run.elapsedMs)};
 rememberRank(run,'Submitting your result…');
 const submit=()=>globalThis.GridRanked.call('word_submit',payload);
 submit().catch(()=>submit()).then(result=>{
   rememberRank(run,result.verified?'Your result is on the leaderboard':'The server did not verify this result.');
   if(screen==='leaderboard'&&boardMode===run.mode)renderScoreboard();
 }).catch(()=>{rememberRank(run,'Result saved. Leaderboard submission unsuccessful.');});
}
async function finished(){
 if(creditPending)return;
 stop();state.selected=[];rulesOpen=false;$('wrRules').hidden=true;$('wrDock').inert=false;
 persistRecord();
 const won=state.won,c=state.campaign,raft=state.mode==='raft';$('wrResult').dataset.dailyFinal='false';$('wrResultModes').disabled=false;$('wrTryAgain').hidden=false;$('wrRankConfirmation').hidden=true;globalThis.GridClubDailyJourney.update('wordRescue',false,'wrResultNextDaily','wrResultDailyDone','wrResultHome');
 $('wrTripleResults').hidden=true;$('wrResultOutcome').hidden=false;$('wrResultText').hidden=false;$('wrResultTitle').textContent=won?victoryTitle(state.mode):defeatTitle(state.mode);
 if(won&&!c&&!state.daily){publishRank(state);if(!state.friendHelp&&(state.reracks||0)<=1&&!/paused|backgrounded|resumed|closed|instructions/i.test(state.rankReason||''))globalThis.GridPerformance?.record(state.attemptId,'word:'+state.mode+':'+(state.mode==='raft'?state.raftPace===4?10:9:9),state.score);}
 const count=raft?Math.min(engine.targetBlocks(state),state.blocks):state.blocks;
 const material=raft?(count===1?' plank':' planks'):(count===1?' piece of wreckage':' pieces of wreckage');
 $('wrResultOutcome').textContent=won?'You saved Gridda!':'You didn’t save Gridda!';
 $('wrResultText').textContent=(raft?'You built ':'You stacked ')+count+material+' using '+state.words.length+(state.words.length===1?' word':' words')+' in '+Math.round(state.elapsedMs/1000)+' seconds.';
 let note='';if(c){const original=state;if(serverWallet()){creditPending=true;root.inert=true;}try{note=(await campaignFinish(original)).trim();if(original.campaignPending)note+=' · Credit verification pending';}finally{creditPending=false;root.inert=false;}if(state!==original||globalThis.GridAccountBetaLocked)return;}
 $('wrResultCampaignNote').textContent=note;$('wrResultCampaignNote').hidden=!note;
 $('wrTryAgain').textContent=c?(won?(c.stage<3?'Continue ›':c.level<15?'Level Up ›':'Finish ✓'):'↻ Retry'):'↻ Play again';
 $('wrResultModes').textContent=c?'‹ Challenge menu':'‹ Menu';
 $('wrResult').dataset.outcome=won?'won':'lost';
 $('wrResult').dataset.context=c||state.daily?'campaign':'free';
 $('wrResultBoard').hidden=!won||!!c||!!state.daily;
 $('wrResultLevels').hidden=!!c||!!state.daily;
 if(state.daily){$('wrResultModes').textContent='‹ Daily menu';finishDaily(state);syncWordDailyResult();}
 // Leave the former letter row free of result controls. Also ignore taps
 // still in flight when the rescue ends, including a rapid Build double-tap.
 resultReadyAt=performance.now()+RESULT_TAP_GUARD_MS;
 const finishedRun=state;
 $('wrResult').hidden=false;$('wrDock').hidden=true;if(state.daily)showDailyResult();else globalThis.GridClubVault?.show('wrCampaignVault',{earned:state.campaignReward||0,balance:balance(),wallet:'wrWallet',getBalance:balance,primary:c&&state.campaignReward?'wrTryAgain':null,canCollect:()=>performance.now()>=resultReadyAt});
 $('wrTryAgain').disabled=true;
 if(typeof globalThis.setTimeout==='function')globalThis.setTimeout(()=>{
   if(state===finishedRun&&screen==='play'&&(state.won||state.expired)&&!dailyBusy)$('wrTryAgain').disabled=false;
 },RESULT_TAP_GUARD_MS);
 if(!globalThis.GridClubDailyJourney.resultOpen('wordRescue'))$('wrResultTitle').focus?.({preventScroll:true});
 save();
 if(!state.campaignReward)showWallet();
}
function tick(){
 if(!state||!state.started||screen!=='play'||rulesOpen||state.won||state.expired||document.hidden)return;
 const now=Date.now(),delta=Math.max(0,Math.floor(now-lastTick));
 lastTick=Math.max(lastTick,now);
 const previousCount=state.rack.filter(Boolean).length,previousWarning=engine.sinkWarning(state);
 // Replay elapsed wall time in bounded increments, stopping at the terminal state.
 let remaining=delta;while(remaining>0&&!state.won&&!state.expired){const step=Math.min(125,remaining);engine.advance(state,step);trace(state,{type:'advance',ms:step});remaining-=step;}
 if(state.mode==='sinking')renderSinkWarning();
 if(state.mode==='raft')renderShark();
 if(state.expired||state.won){finished();render();return;}
 const second=Math.floor(state.elapsedMs/1000);
 if(second!==lastSecond){
   lastSecond=second;save();render();
   if(engine.sinkWarning(state)&&!previousWarning)message('Wreckage is drifting away!',false);
   if(previousCount>state.rack.filter(Boolean).length)message(state.rescueRules>=3?(state.sinkRules>=2?'Wreckage is sinking!':state.rack.filter(Boolean).length%2===0?'Wreckage is drifting away!':'Wreckage is sinking!'):'A letter sank. Complete a word to refill the tray.',false);
 }
}
async function begin(mode,continueSaved=false,campaign=null,dailyMeta=null){globalThis.GridClubDailyJourney?.closeResult('wordRescue');
 if(globalThis.GridPrepare.busy())return;
 rankStarting=false;stop();globalThis.GridClubVault?.show('wrCampaignVault',{earned:0});
 if(!continueSaved){
   if(!dailyMeta&&readState()&&!confirm('Start a new run? Your unfinished Word Rescue attempt will be replaced.'))return;if(!dailyMeta&&!campaign){if(globalThis.GridJustPlayAccess.enabled()&&!await globalThis.GridJustPlayAccess.authorize('wordRescue',mode,{}))return;}
   const seed=dailyMeta?.seed||(Date.now()>>>0),result=await globalThis.GridPrepare.run({owner:'word',game:'Word Rescue',size:4,timed:'Save Gridda before danger catches her.',timedTitle:'This game is timed',task:()=>engine.create(seed,mode,4,mode==='raft'?4:3,3)});if(!result){if(root.hidden)return;if(dailyMeta)dailyMenu();else if(campaign)campaignMenu(campaign.level);else menu();return;}state=result.value;
   if(dailyMeta){state.daily=dailyMeta;state.rankEligible=false;state.rankEvents=[];}
   if(campaign){state.campaign={...campaign};state.campaignSeed=seed;state.campaignEvents=[];state.rankEligible=false;state.rankReason='Campaign stages are personal challenges.';}
 }else {state=readState();if(serverWallet()&&state?.campaign&&!Array.isArray(state.campaignEvents)){if(!confirm('This unfinished stage predates server verification. Restart this stage? Completed stages and Club Credits are preserved.'))return;const previous=state;safeSave('griddi-legacy-word-stage-'+previous.campaign.level+'-'+previous.campaign.stage,previous);return begin(previous.mode,false,campaignSpec(previous.campaign.level,previous.campaign.stage));}if(state?.daily){dailyRun=dailyStored();if(!dailyRun||dailyRun.day!==state.daily.day||dailyRun.completed){safeDel(KEY);return dailyMenu();}}if(state)unrank('A saved round was resumed.');}
 if(!state)return menu();

 if(typeof state.attemptId!=='string'||!state.attemptId)state.attemptId=makeAttempt();
 if(!Number.isInteger(state.reracks)||state.reracks<0)state.reracks=0;
 $('wrWallet').textContent='◉ '+balance();
 screen='play';$('wrFreePicker').hidden=true;globalThis.GridJustPlayAccess.leave('wordRescue');$('wrDaily').hidden=true;$('wrCampaign').hidden=true;$('wrMenu').hidden=true;$('wrPlay').hidden=false;$('wrLeaderboard').hidden=true;$('wrStats').hidden=true;
 $('wrResult').hidden=true;$('wrTryAgain').disabled=false;resultReadyAt=0;$('wrDock').hidden=false;$('wrRules').hidden=true;$('wrInfo').hidden=false;rulesOpen=false;firstRules=false;flash='';lastSecond=-1;
 state.started=seen(state.mode);
 $('wrModeTitle').textContent=modeName(state.mode);
 $('wrModeNote').textContent=state.mode==='sinking'?
   (state.sinkRules>=2?'Wreckage drifts away every 10 seconds until four letters remain.':'Wreckage drifts away every 7 seconds. Lost letter slots cannot be recovered.'):
   state.mode==='raft'?'Build from the island towards Gridda before the shark catches her.':
   'Stack the wreckage to stay above the water until the rescue boat arrives.';
 render();save();
 if(!seen(state.mode))showRules(true);else startTimer();
}
function back(){
 if(vaultAnimation)return;if(screen==='play'&&vaultPending()){viewTriple();return;}
 if(screen==='play'){if(rankStarting||state?.rankEligible&&!state.won)unrank();save();if(state?.daily)dailyMenu();else if(state?.campaign)campaignMenu(state.campaign.level);else menu();}
 else if(screen==='campaign'){if(campaignLevel)campaignMenu();else menu();}
 else if(screen==='daily'||screen==='leaderboard'||screen==='stats'||screen==='select')menu();
 else homeScreen();
}
function message(text,error){
 flash=text;const box=$('wrMessage');box.textContent=text||' ';box.dataset.error=String(!!error);
}
function renderShark(){
 if(state.mode==='raft')$('wrShark').style.left=(94-75*engine.sharkProgress(state)).toFixed(3)+'%';
}
function raftLead(s){return s.mode==='raft'?engine.sharkProgress(s)-Math.min(1,s.blocks/engine.targetBlocks(s)):0;}
function threatExpression(s,danger){
 if(s.won)return 'calm';if(s.expired)return 'fear';
 if(s.mode==='raft'&&(engine.remainingSafetySeconds(s)<=5||(s.elapsedMs>=3000&&raftLead(s)>=.12)))return 'fear';
 if(danger>=.86)return 'fear';if(danger>=.48||(s.mode==='raft'&&s.elapsedMs>=3000&&raftLead(s)>=.06))return 'worried';return 'calm';
}
function situation(danger){
 if(state.won)return 'SAFE';
 if(state.expired)return 'FAILED';
 const phase=state.mode==='raft'?Math.min(1,state.blocks/engine.targetBlocks(state)):engine.rescueProgress(state);
 const variant=Math.floor(state.elapsedMs/5000)%2;
 if(danger>=.86)return variant?'Hurry, Gridda!':'It’s not looking good!';
 if(state.mode==='raft'&&engine.remainingSafetySeconds(state)<=5)return 'Hurry, Gridda!';
 if(danger>=.65)return 'Danger rising!';
 if(threatExpression(state,danger)!=='calm')return 'Getting stressful';
 if(phase>=.78)return variant?'Nearly there!':'Just a little longer';
 if(state.mode!=='raft'&&phase>=.22)return variant?'Help is on the way!':'There’s a boat on the horizon';
 return variant?'Keep building!':'Holding steady';
}
function render(){
 if(!state)return;
 const completed=state.won||state.expired;
 $('wrCampaignObjective').hidden=!state.campaign&&!state.daily;$('wrCampaignObjective').textContent=state.daily?dailyObjective(state):state.campaign?(completed?'Level '+state.campaign.level+' · Stage '+state.campaign.stage+'/3':campaignText(state)):'';
 const danger=engine.dangerFraction(state);
 const scene=$('wrScene');
 scene.dataset.mode=state.mode==='raft'?'raft':'tower';
 const arrival=engine.rescueProgress(state);
 $('wrRescueBoat').setAttribute('data-visible',String(state.mode!=='raft'&&!state.expired&&(state.won||arrival>=.20)));
 scene.style.setProperty('--wrBoatRight',(-20+20*Math.min(1,Math.max(0,(arrival-.20)/.80))).toFixed(2)+'%');
 scene.style.setProperty('--wrBoatWidth',(12+32*Math.min(1,Math.max(0,(arrival-.20)/.80))).toFixed(2)+'cqw');
 scene.style.setProperty('--wrWater',engine.waterHeight(state)+'%');
 scene.dataset.danger=state.won?'won':state.expired?'lost':danger>=.90?'critical':danger>=.68?'alert':'safe';
 scene.dataset.expression=threatExpression(state,danger);
 scene.dataset.panic=state.won||state.expired?'end':danger>=.92?'frantic':danger>=.78||scene.dataset.expression==='fear'?'panicking':scene.dataset.expression==='worried'?'worried':'calm';
 scene.style.setProperty('--wrDanger',String(danger));
 scene.style.setProperty('--wrBuild',String(Math.min(24,state.blocks)));
 // The fixed jetty is at x=80%; the floating platform ends at x=26%.
 // Grow the bridge left from the jetty, closing that 54% gap at 24 planks.
 scene.style.setProperty('--wrRaftLength',(Math.min(engine.targetBlocks(state),state.blocks)/engine.targetBlocks(state)*54).toFixed(3)+'cqw');
 scene.style.setProperty('--wrBodySpeed',(1.65-danger*1.22).toFixed(2)+'s');
 scene.style.setProperty('--wrArmSpeed',(1.20-danger*.88).toFixed(2)+'s');
 renderShark();
 $('wrBlocks').textContent=situation(danger);
 $('wrBlocks').classList.toggle('wrSafe',state.won);
 $('wrInfo').disabled=rulesOpen||rankStarting;
 $('wrFriend').hidden=state.mode!=='raft'||!!state.daily;$('wrFriend').disabled=completed||rulesOpen||rankStarting||state.friendHelp===true;
 $('wrFriend').textContent=state.friendHelp?'Friend lifeline used':'Call a friend · +10s · ◉ 10';
 $('wrScore').textContent=String(state.score);
 $('wrModeTitle').textContent=modeName(state.mode);
 $('wrProgress').style.width='0%';
 $('wrSea').style.height=engine.waterHeight(state)+'%';
 $('wrBuildNotice').textContent=state.mode==='raft'?(state.won?'Together at last!':'Make words. Bring the jetty to Gridda.'):(state.won?'The rescue boat is here!':state.expired?'The tide caught up.':(arrival>=.20?'Keep building until the boat reaches you.':'Stack the wreckage. Help is coming.'));
 const bricks=$('wrBricks'),count=Math.min(24,state.blocks);
 if(drawnBlocks!==count){
   bricks.replaceChildren();
   for(let i=0;i<count;i++){
     const brick=document.createElement('div');brick.className='wrBrick';bricks.append(brick);
   }
   drawnBlocks=count;
 }
 // Animation state is owned by the scene CSS; never replace the SVG avatar
 // on each timer tick, which would restart its animation.
 $('wrSceneLabel').textContent=state.won?'GRIDDA IS SAFE':state.expired?(state.mode==='raft'?['THE SHARK GOT GRIDDA!','GRIDDA COULDN’T ESCAPE!','THE SHARK STRUCK!'][state.words.length%3]:['THE TIDE CAUGHT GRIDDA!','GRIDDA WENT UNDER!','THE WATER ROSE TOO QUICKLY!'][state.words.length%3]):state.mode==='raft'?'SHARK APPROACHING':state.mode==='sinking'?'LETTERS SINKING':'RISING TIDE';
 renderLetters();
 $('wrWordHistory').textContent=state.words.length?
   'Words: '+state.words.slice(-7).map(x=>x.word).join(' · '):
   state.mode==='raft'?'Longer words build more planks. Reach shore before the shark.':
   'Longer words earn more points. Each letter adds one block.';
 $('wrResult').hidden=!completed;$('wrDock').hidden=completed; $('wrDock').dataset.mode=state.mode;
}
function renderSinkWarning(){
 const warning=engine.sinkWarning(state);
 for(let i=0;i<letterButtons.length;i++){
   const b=letterButtons[i],active=warning?.index===i;
   if(b.dataset.sinking!==String(active))b.dataset.sinking=String(active);
   if(active)b.style.setProperty('--wrSinkOpacity',String(1-.82*warning.progress));
 }
}
function renderLetters(){
 const completed=state.won||state.expired||rankStarting;
 const selected=state.selected.map(i=>state.rack[i]).join('');
 // Keep the chosen word in the action button itself, so the rack never shifts.
 const buildLabel=selected?'Build: '+selected:'Build with this word';
 if($('wrSubmit').textContent!==buildLabel)$('wrSubmit').textContent=buildLabel;
 if($('wrSelected').textContent!==selected)$('wrSelected').textContent=selected;
 // Never remove a button between a finger touching it and the resulting click.
 // Keep the seven original DOM nodes through every timer update and word.
 if(!letterButtons.length){
   for(let i=0;i<7;i++){
     const b=document.createElement('button');
     b.type='button';b.className='wrLetter';b.dataset.letterIndex=String(i);
     letterButtons.push(b);$('wrTray').append(b);
   }
 }
 for(let i=0;i<7;i++){
   const b=letterButtons[i],letter=state.rack[i],pressed=state.selected.includes(i);
   const value=letter||'·',disabled=completed||rulesOpen||!letter;
   if(b.textContent!==value)b.textContent=value;
   const required=String(!!letter&&!!state.campaign?.letter&&state.campaign.letter===letter);if(b.dataset.required!==required)b.dataset.required=required;
   if(b.disabled!==disabled)b.disabled=disabled;
   const label=letter?'Letter '+letter+(pressed?', selected':'')+(required==='true'?', required letter':''):'Empty letter slot';
   if(b.dataset.pressed!==String(pressed)){
     b.dataset.pressed=String(pressed);b.setAttribute('aria-pressed',String(pressed));
   }
   if(b.dataset.label!==label){b.dataset.label=label;b.setAttribute('aria-label',label);}
 }
 $('wrSubmit').disabled=completed||rulesOpen||state.selected.length<3;
 renderSinkWarning();
 $('wrBackspace').disabled=completed||rulesOpen||state.selected.length===0;
 $('wrClear').disabled=completed||rulesOpen||state.selected.length===0;
 $('wrRerack').disabled=completed||rulesOpen||!!(state.daily&&state.reracks>0);
 const shuffleLabel=state.daily&&state.reracks>0?'↻ Free reshuffle used':state.reracks>0?'↻ New letters · ◉ 5':'↻ New letters';
 if($('wrRerack').textContent!==shuffleLabel)$('wrRerack').textContent=shuffleLabel;
}
function submit(){
 if(creditPending||!state||rulesOpen||rankStarting||state.won||state.expired)return;
 if(timer!==null)tick();if(state.won||state.expired)return;
 const indices=state.selected.slice(),c=state.campaign;
 if(c?.constraint){const letter=campaignConstraint(state),word=engine.wordFor(state);if(c.constraint==='four'&&word.length<4||c.constraint==='start'&&!word.startsWith(letter)||c.constraint==='contains'&&!word.includes(letter)){message(c.constraint==='four'?'Use at least four letters.':c.constraint==='start'?'Start your word with '+letter+'.':'Include '+letter+' in your word.',true);return;}}
 const result=engine.submit(state);
 if(!result.ok){message(result.reason,true);return;}
 if(state.rankEligible)state.rankEvents.push({type:'word',at:state.elapsedMs,indices});trace(state,{type:'word',indices});
 message(result.word+' · +'+result.blocks+(state.mode==='raft'?' planks':' blocks')+' · +'+result.points+' points',false);
 if(result.won)finished();
 else{save();}
 render();
}
async function callFriend(){
 if(creditPending||!state||rulesOpen||rankStarting||state.won||state.expired||state.mode!=='raft'||state.friendHelp||state.daily)return;
 const next=JSON.parse(JSON.stringify(state));
 if(!engine.callFriend(next))return;
 if(!(serverWallet()?await payWord(10,'word-friend',0):credits?.spend?.(10,'word-friend',state.attemptId))){
   message('You need 10 Club Credits to call a friend.',true);return;
 }
 state=next;trace(state,{type:'friend'});unrank('The friend lifeline was used.');
 save();$('wrWallet').textContent='◉ '+balance();
 render();message('A friend distracts the shark! +10 seconds',false);
}
async function rerack(){
 if(creditPending||!state||rulesOpen||rankStarting||state.won||state.expired)return;
 if(timer!==null)tick();if(state.won||state.expired)return;
 const paid=state.reracks>0;if(paid&&state.daily){message('One free reshuffle per rescue.',true);return;}
 // Prepare a new rack without modifying the live state until payment succeeds.
 const next=JSON.parse(JSON.stringify(state));
 if(!engine.rerack(next))return;
 if(paid&&!(serverWallet()?await payWord(RERACK_COST,'word-rerack',state.reracks):credits?.spend?.(RERACK_COST,'word-rerack',state.attemptId))){
   message(balance()<RERACK_COST?'You need 5 Club Credits for new letters.':'Could not spend credits. Please try again.',true);
   return;
 }
 next.reracks=(state.reracks||0)+1;state=next;trace(state,{type:'shuffle'});
 if(paid&&state.rankEligible){unrank('A paid reshuffle was used.');}
 else if(state.rankEligible)state.rankEvents.push({type:'shuffle',at:state.elapsedMs});
 save();$('wrWallet').textContent='◉ '+balance();
 renderLetters();message(paid?'New letters · 5 credits used':'New letters',false);
}
$('wrEntry').onclick=open;
$('wrBack').onclick=back;
$('wrStartNew').onclick=()=>{if(globalThis.GridPrepare.busy())return;screen='select';$('wrMenu').hidden=true;$('wrFreePicker').hidden=false;void globalThis.GridJustPlayAccess.open('wordRescue');window.scrollTo(0,0);};
$('wrNewTide').onclick=()=>begin('tide');
$('wrNewSinking').onclick=()=>begin('sinking');
$('wrNewRaft').onclick=()=>begin('raft');
$('wrContinue').onclick=()=>begin('tide',true);
$('wrTryAgain').onclick=()=>{if(screen!=='play'||!state||!(state.won||state.expired)||performance.now()<resultReadyAt)return;safeDel(KEY);if(state.daily){if(dailyBusy||vaultAnimation)return;if(vaultPending())return;return dailyRun?.stages.length===dailyStageCount(dailyRun?.day)?dailyMenu():nextDailyStage();}const c=state.campaign;if(!c)return begin(state.mode);if(!state.won)return begin(c.mode,false,campaignSpec(c.level,c.stage));if(!campaignProgress()[stageKey(c.level,c.stage)])return campaignMenu(c.level);if(c.stage<3)return begin(campaignMode(c.level,c.stage+1),false,campaignSpec(c.level,c.stage+1));if(c.level<15){const next=campaignSpec(c.level+1,1);return begin(next.mode,false,next);}campaignMenu();};
$('wrResultModes').onclick=()=>{
 if(state?.daily){
   if(!dailyRun?.completed)return dailyMenu();
   if(dailyRun.practice)return viewTriple();
   if((dailyBusy&&!credits?.weeklyMode?.(dailyRun.day))||vaultPending()||vaultAnimation)return;
   safeDel(KEY);dailyMenu();globalThis.scrollTo?.(0,0);return;
 }
 return state?.campaign?campaignMenu():menu();
};
$('wrDailyEntry').onclick=dailyMenu;$('wrDailyPlay').onclick=startDaily;$('wrDailyRefresh').onclick=()=>{void retryDailyPending();void refreshDailyBoard();};$('wrDailyNext').onclick=$('wrResultNextDaily').onclick=()=>globalThis.GridClubDailyJourney?.visitNext('wordRescue');$('wrDailyHome').onclick=$('wrResultHome').onclick=homeScreen;
$('wrResultLevels').onclick=()=>campaignMenu();
$('wrCampaignEntry').onclick=()=>campaignMenu();$('wrCampaignContinue').onclick=()=>{const s=readState();if(s?.campaign)begin(s.mode,true);};$('wrCampaignBack').onclick=()=>campaignMenu();
$('wrBoardEntry').onclick=()=>showScoreboard();
$('wrBoardRefresh').onclick=renderScoreboard;
$('wrStatsEntry').onclick=showStats;$('wrStatsToday').onclick=()=>globalThis.GridClubDailyJourney.statsBoard('wordRescue');
for(const [id,value] of [['wrStatsAll','all'],['wrStatsTide','tide'],['wrStatsRaft','raft'],['wrStatsSinking','sinking']])$(id).onclick=()=>{statsMode=value;renderPersonalStats();};
$('wrResultBoard').onclick=()=>showScoreboard(state.mode);
for(const [id,value] of [['wrBoardTide','tide'],['wrBoardRaft','raft'],['wrBoardSinking','sinking']])$(id).onclick=()=>{boardMode=value;renderScoreboard();};
for(const [id,value] of [['wrBoardDay','day'],['wrBoardMonth','month'],['wrBoardAll','all']])$(id).onclick=()=>{boardPeriod=value;renderScoreboard();};
$('wrInfo').onclick=()=>showRules(false);
$('wrRulesPlay').onclick=closeRules;
$('wrRulesBack').onclick=back;
// Select on contact on the fixed letter tray, not on the delayed mobile click.
// Cancel the compatibility click; preserve keyboard and mouse activation.
let lastTouchButton=null,lastTouchAt=-Infinity;
function activateLetter(btn){
 if(!btn||btn.disabled||!state||rulesOpen||rankStarting||screen!=='play'||state.won||state.expired)return false;
 if(engine.select(state,Number(btn.dataset.letterIndex))){if(flash)message('',false);renderLetters();return true;}
 return false;
}
$('wrTray').addEventListener('touchstart',event=>{
 if(event.touches&&event.touches.length!==1)return;
 const btn=event.target.closest('[data-letter-index]');
 if(!btn||btn.disabled)return;
 if(event.cancelable)event.preventDefault();
 lastTouchButton=btn;lastTouchAt=performance.now();
 activateLetter(btn);
},{passive:false});
$('wrTray').addEventListener('click',event=>{
 const btn=event.target.closest('[data-letter-index]');
 if(event.detail>0&&btn===lastTouchButton&&performance.now()-lastTouchAt<800)return;
 activateLetter(btn);
});
$('wrSubmit').onclick=submit;
$('wrBackspace').onclick=()=>{if(!state||rulesOpen||state.won||state.expired)return;engine.removeLast(state);renderLetters();};
$('wrClear').onclick=()=>{if(!state||rulesOpen||rankStarting||state.won||state.expired)return;state.selected=[];renderLetters();};
$('wrRerack').onclick=rerack;
$('wrFriend').onclick=callFriend;
document.addEventListener('keydown',event=>{
 if(root.hidden||screen!=='play'||!state||rankStarting||state.won||state.expired)return;
 if(rulesOpen){if(event.key==='Escape'){event.preventDefault();if(firstRules)back();else closeRules();}return;}
 if(event.key==='Enter'){event.preventDefault();submit();}
 if(event.key==='Backspace'){event.preventDefault();engine.removeLast(state);renderLetters();}
 if(event.key==='Escape'){back();}
});
document.addEventListener('griddi-daily-rollover',()=>{if(!root.hidden&&screen==='daily')dailyMenu();});
document.addEventListener('visibilitychange',()=>{
 if(root.hidden||screen!=='play'||!state)return;
 if(document.hidden){if(!state.won&&!state.expired)save();}
 else if(!state.won&&!state.expired&&!rulesOpen){if(timer!==null)tick();else startTimer();render();}
});
window.addEventListener('pagehide',event=>{if(event.persisted){save();return;}if(rankStarting||state?.rankEligible&&!state.won)unrank('The game was closed during the round.');save();stop();});
window.addEventListener('pageshow',()=>{if(!root.hidden&&screen==='play'&&!rulesOpen&&timer!==null)tick();});
window.addEventListener('online',()=>{void retryDailyPending();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void retryDailyPending();});
globalThis.WordRescueApp=Object.freeze({open,menu,begin,back,readState:readState,dailyMenu,openDaily:()=>{home.hidden=true;root.hidden=false;dailyMenu();},home:homeScreen});
})();