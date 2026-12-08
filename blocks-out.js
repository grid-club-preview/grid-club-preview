/* Blocks Out Just Play, multi-stage Levels, and ranked Daily Challenge. */
(function(root,doc){'use strict';
const E=root.BlocksOutEngine,$=id=>doc.getElementById(id),screen=$('blocksOutScreen'),home=$('home');
if(!E||!screen)return;
const credits=root.GridClubCredits,serverWallet=()=>!!credits?.serverMode();let creditPending=false,campaignTrace=[],paidHints=0;
const KEY='griddi-blocks-out-prototype-v8',OLD_KEY='griddi-blocks-out-prototype-v7',modes=Object.keys(E.dimensions),CAMPAIGN_KEY='griddi-blocks-levels-v1';
const LEVELS=Object.freeze([{"reward":0,"stages":[{"mode":"beginner","id":"bo-cc8f797c16e3ee3c","minimum":5},{"mode":"beginner","id":"bo-c60bba62dcc75df2","minimum":10},{"mode":"beginner","id":"bo-69331dffebcd9693","minimum":6}]},{"reward":2,"stages":[{"mode":"beginner","id":"bo-abbc1dce0afa3fde","minimum":6},{"mode":"easy","id":"bo-fe649660b29dcb18","minimum":10},{"mode":"easy","id":"bo-416e489f88b2d3eb","minimum":11}]},{"reward":2,"stages":[{"mode":"easy","id":"bo-2cddd22b321686d3","minimum":16},{"mode":"easy","id":"bo-051086517cf684c5","minimum":12},{"mode":"easy","id":"bo-d789a4b02a2fa28c","minimum":16}]},{"reward":2,"stages":[{"mode":"easy","id":"bo-82717c49eda28571","minimum":17},{"mode":"medium","id":"bo-e3c084801452408c","minimum":20},{"mode":"medium","id":"bo-d59d314846831ae4","minimum":21}]},{"reward":2,"stages":[{"mode":"medium","id":"bo-a1b96b7c1298890c","minimum":22},{"mode":"medium","id":"bo-43dc1c45f24c1961","minimum":20},{"mode":"medium","id":"bo-f6b82891fd8c6cd9","minimum":22},{"mode":"medium","id":"bo-e432f03350f61c9b","minimum":21}]},{"reward":5,"stages":[{"mode":"medium","id":"bo-f6073f4a6c7e4a02","minimum":22},{"mode":"medium","id":"bo-dcb113ab8ae32033","minimum":25},{"mode":"medium","id":"bo-cf526e8bd324a17f","minimum":26},{"mode":"hard","id":"bo-3cd48a1691cd1d12","minimum":31},{"mode":"hard","id":"bo-2142db12b6a5d3a6","minimum":31}]},{"reward":5,"stages":[{"mode":"hard","id":"bo-0be76f261a777222","minimum":32},{"mode":"hard","id":"bo-5444e3950ed1de0d","minimum":32},{"mode":"hard","id":"bo-c4c8d1a8b14977a4","minimum":33},{"mode":"hard","id":"bo-221d5bd30af3ff93","minimum":31},{"mode":"hard","id":"bo-b101b052636a143e","minimum":35}]},{"reward":5,"stages":[{"mode":"hard","id":"bo-0520f11be8feae1b","minimum":33},{"mode":"hard","id":"bo-fac1b4871e0c080b","minimum":37},{"mode":"hard","id":"bo-19186164e1579b0c","minimum":36},{"mode":"hard","id":"bo-915c4486535c5656","minimum":38},{"mode":"expert","id":"bo-067dd0198c168f65","minimum":41},{"mode":"expert","id":"bo-3c392badcd85c5e5","minimum":40}]},{"reward":10,"stages":[{"mode":"expert","id":"bo-9c53a0071a62b4f7","minimum":43},{"mode":"expert","id":"bo-607cf28f1c3d57a3","minimum":41},{"mode":"expert","id":"bo-a6939b8596227409","minimum":44},{"mode":"expert","id":"bo-7ed6558dbc4638e1","minimum":43},{"mode":"expert","id":"bo-9884c5c7187bcfcb","minimum":44}]},{"reward":10,"stages":[{"mode":"expert","id":"bo-210587581f3fef88","minimum":50},{"mode":"expert","id":"bo-3ccce8088eee0920","minimum":44},{"mode":"expert","id":"bo-cc9b7b4a53e72d36","minimum":53},{"mode":"expert","id":"bo-825b183739de95b7","minimum":48},{"mode":"expert","id":"bo-a3236b57e448eefb","minimum":53},{"mode":"fiendish","id":"bo-3e3c1c7b4771d02f","minimum":58}]},{"reward":15,"stages":[{"mode":"fiendish","id":"bo-2a24b6562638ec1e","minimum":61},{"mode":"fiendish","id":"bo-d5bf20c985a0d859","minimum":72}]},{"reward":15,"stages":[{"mode":"fiendish","id":"bo-20c2d173bcc35213","minimum":74},{"mode":"fiendish","id":"bo-de35c27774ed5143","minimum":85},{"mode":"fiendish","id":"bo-06754b6637aec4fa","minimum":91}]}]);
let playKind='free',levelNumber=null,levelVaultRun=null,dailyRun=null,dailyPractice=false,campaign={version:1,records:{}};
const store=()=>root.GridPlayerStorage||localStorage;
const daily=root.BlocksOutDaily?.create({E,D:root.BlocksOutDailyRules,config:root.BlocksOutDailyConfig,storage:store(),ranked:root.GridRanked,credits:root.GridClubCredits});
try{const data=JSON.parse(store().getItem(CAMPAIGN_KEY)||'null');if(data?.version===1&&data.records&&typeof data.records==='object')campaign=data;}catch(_){}
const receiptId=n=>'club:blocks-level-v1:'+n;
const stageIndex=r=>Number.isInteger(r?.stage)?r.stage:0;
const levelHintLimit=n=>n<=2?2:n<=4?1:0;
const freeHintLimit=mode=>['beginner','easy'].includes(mode)?2:1;
function remainingHints(record,limit){const previous=Number.isInteger(record?.hintAllowance)?Math.max(0,Math.min(2,record.hintAllowance)):2;const left=Number.isInteger(record?.freeHints)?Math.max(0,Math.min(previous,record.freeHints)):previous;return Math.max(0,Math.min(limit,limit-(previous-left)));}
function hintLabel(){const detail=$('boHintDetail');detail.textContent=freeHints?freeHints+' free':'5 ◉';detail.classList.toggle('boHintPaid',!freeHints);$('boHint').setAttribute('aria-label',freeHints?'Hint, '+freeHints+' free remaining':'Hint, 5 Club Credits');}
function levelAllowed(n){return Number.isInteger(n)&&n>=1&&n<=LEVELS.length&&(n===1||!!campaign.records[n-1]?.collected);}
function saveCampaign(){try{const json=JSON.stringify(campaign);store().setItem(CAMPAIGN_KEY,json);return store().getItem(CAMPAIGN_KEY)===json;}catch(_){return false;}}

let freeHints=2,hintRunId='',p=null,s=null,moves=0,history=[],elapsed=0,started=null,timer=null,view='menu',drag=null,selected=null,serial=0,preparing=false,previous={},active=false,unlocked=0,unlockMessage='',mastered=false,masteryCelebration=false,puzzleRecords={};
const legacyIds={"beginner":[{"id":"bo-4fac3a0738387097","family":"bf-17e47d45ed91b695"},{"id":"bo-c60bba62dcc75df2","family":"bf-c48d93a2d52c3ff2"},{"id":"bo-bebc2c34bf63c0a8","family":"bf-f7b9bb2873819448"},{"id":"bo-546ab459f64c19b5","family":"bf-82a1a0de95c1f27a"}],"easy":[{"id":"bo-65fd91e477cfdd38","family":"bf-0588d6e7a11775fb"},{"id":"bo-86ad5419bb068a1d","family":"bf-de7ded29931601e9"}],"medium":[{"id":"bo-2e7ae9f2d1f2d166","family":"bf-f0c6deddf6e38401"},{"id":"bo-1a3ef27e92dabada","family":"bf-078251118f3934c1"},{"id":"bo-e2b1ec978ffe9e37","family":"bf-96998deaef14351e"},{"id":"bo-41119d30e61f7f7c","family":"bf-739859d3ea6bb237"},{"id":"bo-953528ddc4a11c65","family":"bf-bf532d09cc097095"},{"id":"bo-c95ee12fd7dfa42f","family":"bf-bf532d09cc097095"},{"id":"bo-c7259c7912f852e1","family":"bf-ccea512a3d97119a"},{"id":"bo-5fd7ac98fc77ad4c","family":"bf-c2f5fff0249cc344"},{"id":"bo-aad10c9412c99348","family":"bf-d9c408c537abaa29"},{"id":"bo-e06e7cba0f62c452","family":"bf-5232d79c5d78e854"},{"id":"bo-9afa8941ebf4439d","family":"bf-d9c408c537abaa29"},{"id":"bo-67d753046c73e108","family":"bf-9822e2373f14d23b"},{"id":"bo-db70336f79fb7de3","family":"bf-ac83b45a59d4b93a"}],"hard":[{"id":"bo-65a5f9a31efc603f","family":"bf-d529e92de7560159"},{"id":"bo-7810de962ac4d566","family":"bf-d529e92de7560159"},{"id":"bo-a885b6a4f7018054","family":"bf-d529e92de7560159"},{"id":"bo-c3a4137e211dd382","family":"bf-d529e92de7560159"},{"id":"bo-f5e73218e61e50bc","family":"bf-d529e92de7560159"},{"id":"bo-b8b20113750139db","family":"bf-d74cfb5eccaaf09a"},{"id":"bo-b710f475f9718935","family":"bf-2e64e343527544d3"},{"id":"bo-2c6bbcee2552e1ea","family":"bf-d74cfb5eccaaf09a"},{"id":"bo-50b8624c1ab2c6e8","family":"bf-0ae98483bee36a6f"},{"id":"bo-2547a71ae31ceff2","family":"bf-27e939bdb26f56c5"}],"expert":[{"id":"bo-119631a761aa1cbb","family":"bf-d529e92de7560159"},{"id":"bo-7a9e2022fad2bb7e","family":"bf-d529e92de7560159"},{"id":"bo-2ee969a5065a4fa1","family":"bf-d529e92de7560159"},{"id":"bo-e0328811e3d7a2fd","family":"bf-d529e92de7560159"},{"id":"bo-d9711e8f74533b73","family":"bf-d529e92de7560159"},{"id":"bo-2c43c1b66cdf4642","family":"bf-d74cfb5eccaaf09a"},{"id":"bo-62ee0db2c30eb4c2","family":"bf-2e64e343527544d3"},{"id":"bo-382202ecf15e02e8","family":"bf-d74cfb5eccaaf09a"}],"fiendish":[{"id":"bo-067dd0198c168f65","family":"bf-d529e92de7560159"},{"id":"bo-37c05a393996bedd","family":"bf-d529e92de7560159"},{"id":"bo-7977ab307cd31364","family":"bf-d529e92de7560159"},{"id":"bo-bf49894c9bbc2bbc","family":"bf-d529e92de7560159"},{"id":"bo-da2ec972a399f8b6","family":"bf-d529e92de7560159"},{"id":"bo-32cda72eb61baeb2","family":"bf-2bac56e41a233450"},{"id":"bo-402902c5cce08631","family":"bf-f9b2ca65000f3e45"},{"id":"bo-fd4dc425a06e541d","family":"bf-2bac56e41a233450"},{"id":"bo-ee31019fde1a49b3","family":"bf-0c5bde0299949832"},{"id":"bo-de09dbd51503cc61","family":"bf-3d3281c07f964a08"},{"id":"bo-624384d0c001672c","family":"bf-624ebf8ff9054b4b"},{"id":"bo-fd8c0b509bf53090","family":"bf-0c5bde0299949832"}]};
const label=m=>m[0].toUpperCase()+m.slice(1),colors={mint:'#83dfd0',gold:'#edc37d',lilac:'#b69ae7'};
const fmt=ms=>{const v=Math.floor(ms/1000);return String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0');};
const time=()=>playKind==='daily'&&dailyRun?dailyRun.completed&&!dailyPractice?dailyRun.elapsed:Math.max(0,Date.now()-dailyRun.startedAt):elapsed+(started===null?0:Math.max(0,Date.now()-started));
function clock(){$('boTime').textContent=fmt(time());}
function stop(){if(started!==null){elapsed=time();started=null;}if(timer!==null){clearInterval(timer);timer=null;}clock();}
function run(){if(view!=='play'||!p||E.won(s)||doc.hidden||started!==null)return;started=Date.now();timer=setInterval(clock,250);}
function save(){if(playKind==='daily'){if(!dailyRun)return false;Object.assign(dailyRun,{state:E.copy(s),history,moves,elapsed:time()});return daily.save(dailyRun,dailyPractice);}if(playKind==='level'){const r=campaign.records[levelNumber]||{};if(p)Object.assign(r,{boardId:p.id,state:s,history,moves,elapsed:time(),freeHints,hintAllowance:levelHintLimit(levelNumber),hintRunId,campaignTrace,paidHints});campaign.records[levelNumber]=r;return saveCampaign();}try{(globalThis.GridPlayerStorage||localStorage).setItem(KEY,JSON.stringify({p:p?{mode:p.mode,id:p.id,orientation:p.orientation,variant:p.variant}:null,s,moves,history,elapsed:time(),previous,unlocked,unlockMessage,mastered,masteryCelebration,puzzleRecords,freeHints,hintAllowance:p?freeHintLimit(p.mode):2,hintRunId,paidHints}));}catch(_){}}
function load(){try{
 const fresh=(globalThis.GridPlayerStorage||localStorage).getItem(KEY),x=JSON.parse(fresh||(globalThis.GridPlayerStorage||localStorage).getItem(OLD_KEY)||'null');if(!x)return;
 previous=x.previous||{};unlocked=Math.max(0,Math.min(modes.length-1,Number.isInteger(x.unlocked)?x.unlocked:0));unlockMessage=typeof x.unlockMessage==='string'?x.unlockMessage:'';mastered=!!x.mastered;masteryCelebration=!!x.masteryCelebration;puzzleRecords=x.puzzleRecords&&typeof x.puzzleRecords==='object'?x.puzzleRecords:{};
 if(!fresh){for(const [mode,v] of Object.entries(previous)){const list=legacyIds[mode];if(list&&Number.isInteger(v)){const p=list[v%list.length];if(p&&!puzzleRecords[p.id])E.recordPuzzle(puzzleRecords,p,false);}}}
 if(!x.p||!modes.includes(x.p.mode))return;
 const mode=x.p.mode,list=E.bank[mode],oldList=legacyIds[mode],old=oldList?.[x.p.variant%oldList.length],id=fresh?x.p.id:old?.id,orientation=fresh?x.p.orientation:Math.floor(x.p.variant/oldList.length);
 if(!fresh&&old&&Array.isArray(x.s)&&E.won(x.s))E.recordPuzzle(puzzleRecords,old,true);
 const i=list.findIndex(b=>E.puzzleId(b)===id);if(i<0){unlockMessage='';masteryCelebration=false;return;}
 const board=E.generate(mode,i+list.length*Math.max(0,Math.min(7,Number(orientation)||0)));
 if(modes.indexOf(mode)>unlocked||!Array.isArray(x.s)||x.s.length!==board.blocks.length||!E.valid(board,x.s))return;
 p=board;s=x.s;paidHints=Number(x.paidHints)||0;freeHints=remainingHints(x,freeHintLimit(mode));hintRunId=typeof x.hintRunId==='string'&&x.hintRunId?x.hintRunId:'bo-'+(root.crypto?.randomUUID?.()||Date.now());moves=Math.max(0,Number(x.moves)||0);history=Array.isArray(x.history)?x.history:[];elapsed=Math.max(0,Number(x.elapsed)||0);
}catch(_){}}
function wallet(){$('boWallet').textContent='◉ '+(root.GridClubCredits?.balance?.()||0);}
function refreshPicker(){for(const b of $('boPicker').querySelectorAll('[data-mode]')){const i=modes.indexOf(b.dataset.mode),locked=i>unlocked;b.disabled=locked;b.setAttribute('aria-disabled',String(locked));b.textContent=label(b.dataset.mode)+(locked?' · 🔒':' ›');}}
function route(v){view=v;$('boPicker').hidden=v!=='select';if(v!=='select'){globalThis.GridJustPlayAccess.leave('blocksOut');}$('boMenu').hidden=v!=='menu';$('boLevels').hidden=v!=='levels';$('boDaily').hidden=v!=='daily';$('boStats').hidden=v!=='stats';$('boPlay').hidden=v!=='play';$('boContinue').hidden=playKind!=='free'||!p||E.won(s);wallet();refreshPicker();}
function resetFree(){if(playKind==='free')return;save();root.GridClubVault?.show('boLevelVault',{earned:0});playKind='free';levelNumber=null;levelVaultRun=null;dailyRun=null;dailyPractice=false;p=null;s=null;history=[];moves=0;elapsed=0;started=null;selected=null;freeHints=2;hintRunId='';unlockMessage='';masteryCelebration=false;load();}
function levelGrid(){clearDrag();stop();save();resetFree();route('levels');root.GridClubDailyJourney.levelGrid('boLevelGrid','blocks',LEVELS.map((_,i)=>{const n=i+1,r=campaign.records[n];return {done:!!r?.complete&&!!r?.collected,enabled:levelAllowed(n),open:()=>startCampaignLevel(n)};}));}
function menu(){if(playKind==='daily'){dailyMenu();return;}if(playKind==='level'){levelGrid();return;}clearDrag();stop();save();route('menu');}
async function startCampaignLevel(n,requestedStage=null){
 if(preparing||!levelAllowed(n))return;
 const spec=LEVELS[n-1],oldRecord=campaign.records[n]||{};
 if(requestedStage!==null&&(playKind!=='level'||levelNumber!==n||!p||!E.won(s)||requestedStage!==stageIndex(oldRecord)+1||requestedStage>=spec.stages.length||oldRecord.legacyComplete))return;
 clearDrag();stop();save();
 let r=campaign.records[n]||{},stage=stageIndex(r);
 const migrating=r.layout!==2,limit=levelHintLimit(n);
 let reset=false;
 if(migrating){
   // Preserve the number of already passed stages by ordinal. A replaced active board restarts.
   stage=Math.max(0,Math.min(spec.stages.length-1,stage));
   if(r.complete&&!r.collected){r.legacyComplete=true;stage=spec.stages.length-1;}
   else if(r.complete&&r.collected){r.replaying=false;}
 }

 if(requestedStage!==null){stage=requestedStage;reset=true;}
 else if(r.complete&&r.collected&&!r.replaying){stage=0;reset=true;r.legacyComplete=false;r.replaying=true;}
 if(stage<0||stage>=spec.stages.length)return;
 if(serverWallet()&&!reset&&!r.complete&&r.moves&&!Array.isArray(r.campaignTrace)&&!E.won(r.state||[])){if(!confirm('This unfinished stage predates server verification. Restart this stage? Completed stages and Club Credits are preserved.'))return;try{store().setItem('griddi-legacy-blocks-stage-'+n+'-'+stage,JSON.stringify(r));}catch(_){}reset=true;}
 const target=spec.stages[stage];let mode=target.mode,id=target.id;
 // A pending legacy reward already represents a completed level. Retain its actual winning board if available.
 if(r.legacyComplete&&!r.collected&&r.boardId){const oldMode=modes.find(m=>E.bank[m].some(b=>E.puzzleId(b)===r.boardId));if(oldMode){mode=oldMode;id=r.boardId;}}
 const bank=E.bank[mode],idx=bank.findIndex(x=>E.puzzleId(x)===id);if(idx<0)return;
 const token=++serial;preparing=true;let result;
 try{const task=()=>E.generate(mode,idx);result=root.GridPrepare?await root.GridPrepare.run({owner:'blocks-out',game:'Blocks Out',size:Math.max(E.width(bank[idx]),E.height(bank[idx])),task}):{value:task()};}finally{if(token===serial)preparing=false;}
 if(!result||token!==serial)return;
 root.GridClubVault?.show('boLevelVault',{earned:0});
 playKind='level';levelNumber=n;levelVaultRun=null;p=result.value;
 if(reset||r.boardId!==p.id||!Array.isArray(r.state)||!E.valid(p,r.state)){
   r={...r,state:r.legacyComplete&&!r.collected?E.copy(p.blocks).map(b=>b&&(b.target||b.special)?null:b):E.copy(p.blocks),moves:0,history:[],elapsed:0,freeHints:limit,hintAllowance:limit,campaignTrace:[],paidHints:0,serverProof:null,serverReward:0,hintRunId:'bo-level-'+(root.crypto?.randomUUID?.()||Date.now()),boardId:p.id};
 }
 r.stage=stage;r.layout=2;campaign.records[n]=r;campaignTrace=Array.isArray(r.campaignTrace)?r.campaignTrace:[];paidHints=Number(r.paidHints)||0;
 s=E.copy(r.state);moves=Math.max(0,Number(r.moves)||0);history=Array.isArray(r.history)?r.history:[];elapsed=Math.max(0,Number(r.elapsed)||0);freeHints=remainingHints(r,limit);hintRunId=r.hintRunId||'bo-level-'+(root.crypto?.randomUUID?.()||Date.now());selected=null;route('play');render();run();save();
}
async function campaignWon(){
 if(creditPending)return;
 const n=levelNumber,r=campaign.records[n],spec=LEVELS[n-1],stage=stageIndex(r),last=!!r.legacyComplete||stage===spec.stages.length-1;
 const next=$('boResultNext');$('boResultLevelUp').hidden=true;$('boUnlock').hidden=true;$('boResultHeading').textContent='Blocks Out!';$('boResultMenu').onclick=levelGrid;next.hidden=false;
 if(last){r.complete=true;r.replaying=false;}
 if(!save()){next.disabled=true;$('boUnlock').hidden=false;$('boUnlock').textContent='Progress could not be saved.';return;}
 if(serverWallet()&&!r.legacyComplete&&r.serverProof!==stage){creditPending=true;screen.inert=true;next.disabled=true;try{const reply=await credits.verifyStage('blocks',n+':'+(stage+1),{events:campaignTrace});if(playKind!=='level'||levelNumber!==n||root.GridAccountBetaLocked)return;r.serverProof=stage;r.serverReward=reply.already?0:reply.reward||0;r.serverPending=!!reply.pending;saveCampaign();}finally{creditPending=false;screen.inert=false;}}
 if(!last){
   root.GridClubVault?.show('boLevelVault',{earned:0});next.disabled=false;
   $('boResultText').textContent='Level '+n+' Stage '+(stage+1)+' complete · '+moves+' moves · '+fmt(time());
   next.textContent='Next Stage ›';next.onclick=()=>void startCampaignLevel(n,stage+1);return;
 }
 const first=!r.collected;if(first&&levelVaultRun===hintRunId)return;
 $('boResultText').textContent='Level '+n+' complete';
 next.textContent=n===LEVELS.length?'View all levels ›':'Level Up ›';next.disabled=first;
 next.onclick=()=>{if(!campaign.records[n]?.collected)return;levelGrid();if(n<LEVELS.length)void startCampaignLevel(n+1);};
 if(!first){root.GridClubVault?.show('boLevelVault',{earned:0});next.disabled=false;return;}
 if(!serverWallet()&&spec.reward===0){r.collected=true;saveCampaign();next.disabled=false;root.GridClubVault?.show('boLevelVault',{earned:0});return;}
 const id=receiptId(n),award=serverWallet()?null:credits?.award(id,spec.reward,'blocks-level-up'),earned=serverWallet()?r.serverReward||0:award?.awarded||credits?.rewardReceipt?.(id)||0;
 if(serverWallet()&&!earned){r.collected=true;saveCampaign();next.disabled=false;root.GridClubVault?.show('boLevelVault',{earned:0});if(r.serverPending){$('boUnlock').hidden=false;$('boUnlock').textContent='Credit verification pending.';}return;}
 if(!earned){$('boUnlock').hidden=false;$('boUnlock').textContent='Reward could not be saved. Return to Levels to retry.';return;}
 levelVaultRun=hintRunId;next.disabled=false;root.GridClubVault?.show('boLevelVault',{earned,balance:root.GridClubCredits.balance(),getBalance:root.GridClubCredits.balance,wallet:'boWallet',primary:next,canCollect:()=>playKind==='level'&&levelNumber===n,onCollected:()=>{r.collected=true;saveCampaign();wallet();}});
}

function openDaily(){if(!daily?.ready)return;home.hidden=true;screen.hidden=false;active=true;dailyMenu();root.scrollTo(0,0);}
const utc=()=>new Date().toISOString().slice(0,10);
function leaveHome(){clearDrag();stop();save();root.GridClubDailyJourney?.closeResult('blocksOut');resetFree();route('menu');active=false;screen.hidden=true;home.hidden=false;}
function dailyMenu(){if(!daily?.ready)return;clearDrag();stop();save();root.GridClubDailyJourney?.closeResult('blocksOut');resetFree();route('daily');const board=daily.puzzle(),r=daily.get();if(r?.completed&&credits?.weeklyMode?.(r.day)&&!r.collected)daily.collect(r);$('boDailyDifficulty').textContent='Today’s difficulty: '+label(board.mode);$('boDailyPlay').textContent=r?.completed?(r.collected?'Practise today’s puzzle':'Collect Credits'):r?'Continue today’s puzzle':'Play today’s puzzle';$('boDailyNote').hidden=!r?.completed;$('boDailyNote').textContent=r?.completed?r.moves+' moves · '+fmt(r.elapsed)+(r.verified?' · Verified':' · Personal result'):'';$('boDailyNotice').textContent='';root.GridClubDailyJourney.update('blocksOut',!!r?.completed&&!!r.collected,'boDailyNext','boDailyDone','boDailyHome');if(r?.completed&&!r.verified&&r.attemptId)void daily.submit(r).then(()=>{if(view==='daily'&&r.day===utc())$('boDailyNote').textContent=r.moves+' moves · '+fmt(r.elapsed)+(r.verified?' · Verified':' · Personal result');}).catch(()=>{});}
function statsMenu(){clearDrag();stop();save();resetFree();route('stats');$('boStatsSummary').textContent=Object.values(puzzleRecords).filter(r=>r.completed).length+' Just Play puzzles completed';$('boStatsDailySection').hidden=!daily?.ready;if(daily?.ready)void root.GridClubDailyJourney.statsBoard('blocksOut');}
async function startDaily(){if(!daily?.ready||preparing)return;const token=++serial;preparing=true;try{const a=await daily.start();if(token!==serial||view!=='daily')return;playKind='daily';dailyRun=a.r;dailyPractice=a.practice;p=a.p;s=E.copy(a.r.state);history=Array.isArray(a.r.history)?a.r.history:[];moves=a.r.moves||0;elapsed=a.r.elapsed||0;selected=null;freeHints=0;route('play');render();run();save();}catch(e){$('boDailyNotice').textContent=e.message||'Daily Challenge unavailable.';}finally{if(token===serial)preparing=false;}}
async function dailyWon(){if(creditPending)return;const r=dailyRun;const notice=$('boDailyRankStatus');$('boResult').hidden=true;if(root.GridClubDailyJourney.resultOpen('blocksOut'))return;save();let result;try{result=daily.finish(r,p,dailyPractice);}catch(e){$('boResult').hidden=false;$('boResultHeading').textContent='Blocks Out!';$('boResultText').textContent=e.message;$('boResultNext').hidden=true;$('boResultLevelUp').hidden=true;$('boResultMenu').onclick=dailyMenu;return;}
 const pending=serverWallet()&&!dailyPractice&&!r.collected?(async()=>{creditPending=true;try{if(!r.verified&&r.attemptId)await daily.submit(r);notice.textContent=r.verified?'Your result is on the leaderboard':'Result saved. Leaderboard submission pending.';if(r.verified){const reply=r.walletReward??await credits.verifiedDaily('blocks',r.day);return reply;}return {reward:0,pending:!!r.attemptId};}catch(_){return {reward:0,pending:true};}finally{creditPending=false;}})():null;
 notice.textContent=dailyPractice?'Practice complete. Your first result is unchanged.':r.verified?'Your result is on the leaderboard':r.attemptId&&r.day===utc()?'Submitting your result…':'Personal result only.';
 root.GridClubDailyJourney.showResult('blocksOut',{day:r.day,detail:'Daily Challenge complete · '+moves+' moves · '+fmt(r.elapsed),statusSource:'boDailyRankStatus',pending,earned:result.earned,balance:root.GridClubCredits.balance(),wallet:'boWallet',getBalance:root.GridClubCredits.balance,onBoard:statsMenu,onCollected:()=>{if(!dailyPractice)daily.collect(r);wallet();}});
 if(!pending&&!dailyPractice&&!r.verified&&r.attemptId)void daily.submit(r).then(()=>{notice.textContent=r.verified?'Your result is on the leaderboard':'Personal result only.';}).catch(()=>{notice.textContent='Result saved. Leaderboard submission pending.';});
}
function open(){home.hidden=true;screen.hidden=false;active=true;menu();root.scrollTo(0,0);}
function back(){if(preparing){serial++;preparing=false;root.GridPrepare?.cancel('blocks-out');menu();return;}if(view==='play'){menu();return;}if(['levels','daily','stats','select'].includes(view)){resetFree();route('menu');return;}active=false;screen.hidden=true;home.hidden=false;root.scrollTo(0,0);}
function newVariant(mode){return E.choosePuzzle(mode,puzzleRecords);}
async function begin(mode){if(preparing||!modes.includes(mode)||modes.indexOf(mode)>unlocked)return;if(globalThis.GridJustPlayAccess.enabled()&&!await globalThis.GridJustPlayAccess.authorize('blocksOut',mode,{}))return;clearDrag();stop();const token=++serial;preparing=true;const v=newVariant(mode);const task=()=>E.generate(mode,v);let result;try{result=root.GridPrepare?await root.GridPrepare.run({owner:'blocks-out',game:'Blocks Out',size:Math.max(E.width(E.bank[mode][v%E.bank[mode].length]),E.height(E.bank[mode][v%E.bank[mode].length])),task}):{value:task()};}finally{if(token===serial)preparing=false;}if(!result||token!==serial)return;p=result.value;paidHints=0;freeHints=freeHintLimit(mode);hintRunId='bo-'+(root.crypto?.randomUUID?.()||Date.now());previous[mode]=v;E.recordPuzzle(puzzleRecords,p);s=E.copy(p.blocks);moves=0;history=[];elapsed=0;selected=null;unlockMessage='';masteryCelebration=false;route('play');render();run();save();}
function restart(){if(!p||(E.won(s)&&playKind!=='free'))return;clearDrag();stop();s=E.copy(p.blocks);history=[];if(playKind==='daily'){dailyRun.events.push({type:'restart'});}else{if(playKind==='level')campaignTrace=[{type:'restart'}];moves=0;elapsed=0;}selected=null;unlockMessage='';masteryCelebration=false;render();run();save();}
function resume(){if(!p||E.won(s))return;route('play');render();showPendingMotor();run();}
const symbols={lock:'🔒',key:'🔑',ice:'🧊',heat:'🔥',magnet:'🧲',motor:'⚙️',battery:'🔋'},direction={'1,0':'→','-1,0':'←','0,1':'↓','0,-1':'↑'};
const describe=(b,i)=> (b.special?b.special+' block':b.target?((b.color||'mint')+' block'):'grey obstacle')+' at row '+(b.y+1)+', column '+(b.x+1)+(b.m==='h'?', horizontal only':b.m==='v'?', vertical only':(b.m==='fixed'||b.m==='pivot')?', fixed':'');
function render(){
 if(!p)return;const board=$('boBoard'),W=E.width(p),H=E.height(p),ux=100/W,uy=100/H;board.style.setProperty('--bo-w',W);board.style.setProperty('--bo-h',H);board.parentElement.style.setProperty('--bo-fit','calc((100dvh - 300px) * '+(W/H)+')');board.style.aspectRatio=W+' / '+H;board.replaceChildren();
 for(let i=0;i<W*H;i++){const x=i%W,y=Math.floor(i/W),wall=(p.walls||[]).some(q=>q[0]===x&&q[1]===y),c=doc.createElement('span');c.className='boCell'+(wall?' boWall':'');c.style.left=x*ux+'%';c.style.top=y*uy+'%';if(wall){c.textContent='×';c.setAttribute('aria-label','Permanent wall');}board.append(c);}
 for(const e of p.exits){const g=doc.createElement('span');g.className='boExit boExit-'+e.side;g.setAttribute('aria-label',e.color?label(e.color)+' exit':'Exit');if(e.color)g.style.background=colors[e.color]||'#a8b9c8';const u=e.side==='left'||e.side==='right'?uy:ux;g.style.setProperty('--bo-start',e.start*u+'%');g.style.setProperty('--bo-width',e.width*u+'%');g.textContent={left:'‹',right:'›',top:'⌃',bottom:'⌄'}[e.side];board.append(g);}
 s.forEach((b,i)=>{if(!b)return;const block=doc.createElement('button'),w=1+Math.max(...b.c.map(c=>c[0])),h=1+Math.max(...b.c.map(c=>c[1]));block.type='button';block.className='boPiece boShape'+(!b.target||b.special?' boObstacle':'')+(b.m==='fixed'||b.m==='pivot'?' boFixed':'')+(i===selected?' boSelected':'');block.dataset.i=i;block.style.left=b.x*ux+'%';block.style.top=b.y*uy+'%';block.style.width=w*ux+'%';block.style.height=h*uy+'%';block.style.setProperty('--bo-color',b.target&&!b.special?(colors[b.color]||colors.mint):'#687b91');block.setAttribute('aria-label',describe(b,i));block.setAttribute('aria-pressed',String(i===selected));
const has=(x,y)=>b.c.some(c=>c[0]===x&&c[1]===y);
for(const [x,y] of b.c){const tile=doc.createElement('span');tile.className='boShapeCell';tile.style.left=x/w*100+'%';tile.style.top=y/h*100+'%';tile.style.width=100/w+'%';tile.style.height=100/h+'%';const l=!has(x-1,y),r=!has(x+1,y),t=!has(x,y-1),d=!has(x,y+1);tile.style.borderLeftWidth=l?'2px':'0';tile.style.borderRightWidth=r?'2px':'0';tile.style.borderTopWidth=t?'2px':'0';tile.style.borderBottomWidth=d?'2px':'0';tile.style.borderRadius=[l&&t,r&&t,r&&d,l&&d].map(on=>on?'7px':'0').join(' ');block.append(tile);}
const mark=doc.createElement('span');mark.className='boSymbol';const [cx,cy]=b.pivot||b.c[Math.floor((b.c.length-1)/2)];mark.style.left=(cx+.5)/w*100+'%';mark.style.top=(cy+.5)/h*100+'%';mark.textContent=b.powered?'⚙':b.special==='magnet'?'🧲':symbols[b.special]||({h:'↔',v:'↕',fixed:'▣',pivot:'↻'}[b.m]||'');block.append(mark);
if(b.special&&new Set(p.blocks.filter(q=>q.special).map(q=>q.pair)).size>1){const tag=doc.createElement('span');tag.className='boPairTag';tag.textContent=b.pair;tag.style.left=(cx+.5)/w*100+'%';tag.style.top=(cy+.5)/h*100+'%';block.append(tag);}
if(b.special==='motor'){const turn=doc.createElement('span');turn.className='boMotorTurn';turn.style.left=(cx+.5)/w*100+'%';turn.style.top=(cy+.5)/h*100+'%';turn.textContent=b.turn===-1?'↺':'↻';block.append(turn);}
if(b.special==='magnet'){const [dx,dy]=b.face,[x,y]=b.port;const edge=doc.createElement('span');edge.className='boMagEdge';edge.style.left=(x+.5+dx*.35)/w*100+'%';edge.style.top=(y+.5+dy*.35)/h*100+'%';edge.textContent=direction[b.face.join(',')];block.append(edge);}
if(b.special&&['h','v'].includes(b.m)){const axis=doc.createElement('span');axis.className='boAxis';axis.textContent=b.m==='h'?'↔':'↕';block.append(axis);}
board.append(block);});
 const {out,total,left}=E.progress(s,history),won=E.won(s);$('boRecover').hidden=true;
 $('boDifficulty').textContent=playKind==='level'?'Level '+levelNumber+' Stage '+(stageIndex(campaign.records[levelNumber])+1):label(p.mode);$('boNew').hidden=playKind!=='free';$('boHint').hidden=playKind==='daily';$('boOut').textContent=out+'/'+total;$('boMoves').textContent=moves;$('boUndo').disabled=!history.length||won;$('boHint').disabled=won;hintLabel();$('boMessage').textContent=!won?(s.some(b=>b?.special)?'Resolve grey special pieces before they can exit.':(p.exits.some(e=>e.color)?'Slide blocks through exits of the matching colour.':'Slide mint blocks through any exit they fit.')):'Blocks Out!';$('boResult').hidden=!won;
 if(won&&playKind==='daily'){stop();dailyWon();clock();return;}if(won&&playKind==='level'){stop();campaignWon();clock();return;}if(won){$('boResultNext').hidden=false;$('boResultNext').textContent='New puzzle ›';$('boResultNext').disabled=false;$('boResultNext').onclick=()=>begin(p.mode);$('boResultMenu').onclick=menu;stop();if(!puzzleRecords[p.id]?.completed)E.recordPuzzle(puzzleRecords,p,true);if(p.mode==='fiendish'&&!mastered){mastered=true;masteryCelebration=true;} $('boResultHeading').textContent='Blocks Out!';const next=E.unlockedAfter(unlocked,p.mode);if(next>unlocked){unlocked=next;unlockMessage=root.GridClubWinMessages?.difficultyUnlock?.[modes[next]]||label(modes[next])+' difficulty unlocked!';} $('boResultText').textContent=moves+' moves · '+fmt(time())+(masteryCelebration?' · Blocks Out mastered!':'');$('boUnlock').hidden=!unlockMessage;$('boUnlock').textContent=unlockMessage;$('boResultLevelUp').hidden=!unlockMessage||modes.indexOf(p.mode)>=modes.length-1;refreshPicker();}
 clock();
}
function clearDrag(){if(drag){const d=drag;drag=null;if(d.el){d.el.style.transform='';d.el.style.zIndex='';}if(board.hasPointerCapture?.(d.id))board.releasePointerCapture(d.id);}}
function clearHint(){board.querySelector('.boHintOverlay')?.remove();for(const el of board.querySelectorAll('.boMotorArea'))el.remove();$('boRecover').hidden=true;for(const el of board.querySelectorAll('.boHintPiece'))el.classList.remove('boHintPiece');}
function select(i){selected=i;for(const el of $('boBoard').querySelectorAll('.boPiece')){const on=Number(el.dataset.i)===i;el.classList.toggle('boSelected',on);el.setAttribute('aria-pressed',String(on));}}
function commit(a){if(!a||E.won(s))return;clearHint();const before=s,pending=s.filter(b=>b?.special).length;history.push(E.copy(s));s=E.apply(s,a,p);moves++;if(playKind==='daily')dailyRun.events.push({type:'slide',i:a.i,dx:a.dx,dy:a.dy,k:a.k,out:!!a.out});if(playKind==='level')campaignTrace.push({type:'slide',i:a.i,dx:a.dx,dy:a.dy,k:a.k,out:!!a.out});selected=null;render();const powered=s.findIndex((b,i)=>b?.powered&&!before[i]?.powered);if(powered>=0){const b=s[powered],el=board.querySelector('[data-i="'+powered+'"]');if(el&&el.animate&&!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches){const ww=1+Math.max(...b.c.map(q=>q[0])),hh=1+Math.max(...b.c.map(q=>q[1]));el.style.transformOrigin=((b.pivot[0]+.5)/ww*100)+'% '+((b.pivot[1]+.5)/hh*100)+'%';el.animate([{transform:'rotate('+(-90*(b.turn||1))+'deg)'},{transform:'rotate(0deg)'}],{duration:260,easing:'ease-out'});}if(!E.won(s))$('boMessage').textContent='Motor activated!';}else if(!E.won(s)&&s.filter(b=>b?.special).length<pending){$('boMessage').textContent='Pair resolved! The piece is now removable.';$('boBoard').classList.remove('boActivated');void $('boBoard').offsetWidth;$('boBoard').classList.add('boActivated');}if(!E.won(s))showPendingMotor();save();}
const board=$('boBoard');
board.addEventListener('pointerdown',ev=>{const el=ev.target.closest('.boPiece');if(!el||!p||E.won(s)||drag||!ev.isPrimary||ev.button!==0)return;const i=Number(el.dataset.i),b=s[i];clearHint();select(i);if(b.special==='motor'){showMotorArea(i);return;}if(b.m==='fixed'||b.m==='pivot'){$('boMessage').textContent=b.special==='lock'?'Bring the key next to this block.':b.special==='ice'?'Bring the heat block next to the ice.':'This obstacle cannot move.';return;}ev.preventDefault();const unit=board.clientWidth/E.width(p);drag={i,el,id:ev.pointerId,x:ev.clientX/unit,y:ev.clientY/unit,axis:null,a:null,sign:0,unit};el.style.zIndex='5';board.setPointerCapture(ev.pointerId);});
function update(ev,finish=false){
 if(!drag||drag.id!==ev.pointerId)return;
 const d=drag,x=ev.clientX/d.unit,y=ev.clientY/d.unit;
 // At most a handful of segments can be generated by one pointer event.
 for(let k=0;k<8&&drag===d;k++){
  const plan=E.dragPlan(p,s,d,x,y,finish);
  if(plan.commit){
   const a=plan.commit,old=s[d.i],pending=s.filter(b=>b?.special).length;
   if(d.el){d.el.style.transform='';d.el.style.zIndex='';}
   commit(a);
   // Pair activation can change the grabbed shape or its identity. End this gesture
   // so the player can see the transformation and choose the next movement.
   if(plan.end||!s[d.i]||a.out||E.won(s)||s[d.i].c!==old.c||s.filter(b=>b?.special).length!==pending){clearDrag();return;}
   d.x+=a.dx*a.k;d.y+=a.dy*a.k;d.axis=plan.nextAxis||null;d.a=null;d.sign=0;
   d.el=board.querySelector('[data-i="'+d.i+'"]');if(!d.el){clearDrag();return;}select(d.i);d.el.style.zIndex='5';continue;
  }
  if(plan.end){clearDrag();return;}
  const v=plan.preview;if(d.el)d.el.style.transform=v?'translate('+(v.x*d.unit)+'px,'+(v.y*d.unit)+'px)':'';
  if(finish)clearDrag();
  return;
 }
 if(finish)clearDrag();
}
board.addEventListener('pointermove',ev=>{const points=typeof ev.getCoalescedEvents==='function'?ev.getCoalescedEvents():[];for(const point of points)update(point);update(ev);});
board.addEventListener('pointerup',ev=>{update(ev,true);clearDrag();});
board.addEventListener('pointercancel',clearDrag);board.addEventListener('lostpointercapture',clearDrag);
board.addEventListener('keydown',ev=>{const el=ev.target.closest('.boPiece');if(!el||!p||E.won(s))return;const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[ev.key];if(!d)return;ev.preventDefault();const i=Number(el.dataset.i),a=E.actions(p,s,i,...d)[0];if(a){commit(a);board.querySelector('[data-i="'+i+'"]')?.focus();}});
$('boUndo').onclick=()=>{if(!history.length||E.won(s))return;clearDrag();s=history.pop();moves++;if(playKind==='daily')dailyRun.events.push({type:'undo'});if(playKind==='level')campaignTrace.push({type:'undo'});selected=null;render();save();};

function showMotorArea(i){
 const m=s[i];if(!m||m.special!=='motor')return;
 const bi=s.findIndex(b=>b?.special==='battery'&&b.pair===m.pair&&E.motorContact(m,b));
 const r=E.rotationArea(p,s,i,m.turn||1,bi);if(!r)return;
 for(const [x,y] of r.required){if(x<0||x>=E.width(p)||y<0||y>=E.height(p))continue;const el=doc.createElement('span');el.className='boMotorArea'+(r.blocked.some(q=>q[0]===x&&q[1]===y)?' boMotorBlocked':'');el.style.left=x/E.width(p)*100+'%';el.style.top=y/E.height(p)*100+'%';el.style.width=100/E.width(p)+'%';el.style.height=100/E.height(p)+'%';board.append(el);}
 $('boMessage').textContent=r.blocked.length?'Rotation blocked! Clear the highlighted squares.':'Bring the battery to the motor.';
}
function showPendingMotor(){for(let i=0;i<s.length;i++){const m=s[i];if(m?.special==='motor'&&s.some(b=>b?.special==='battery'&&b.pair===m.pair&&E.motorContact(m,b))){showMotorArea(i);break;}}}
function lastJoin(){const count=v=>v.filter(b=>b?.special==='magnet').length;for(let i=history.length-1;i>=0;i--)if(count(history[i])>count(history[i+1]||s))return i;return -1;}
$('boRecover').onclick=()=>{if(playKind==='daily')return;const i=lastJoin();if(i<0)return;clearDrag();if(playKind==='level')for(let j=i;j<history.length;j++)campaignTrace.push({type:'undo'});moves+=history.length-i;s=E.copy(history[i]);history=history.slice(0,i);selected=null;render();$('boMessage').textContent='Back to before the magnetic connection.';save();};

function showHint(move){
 clearHint();selected=null;for(const el of board.querySelectorAll('.boSelected')){el.classList.remove('boSelected');el.setAttribute('aria-pressed','false');}
 const block=board.querySelector('[data-i="'+move.i+'"]'),b=s[move.i];if(!block||!b)return;block.classList.add('boHintPiece');
 const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),sizeX=E.width(p)*100,sizeY=E.height(p)*100;
 svg.setAttribute('viewBox','0 0 '+sizeX+' '+sizeY);svg.setAttribute('class','boHintOverlay');svg.setAttribute('aria-hidden','true');
 const add=(tag,attrs)=>{const el=doc.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));svg.append(el);return el;};
 const dx=move.dx,dy=move.dy;let distance=move.k;
 if(!move.out)for(const [x,y] of E.cells(b)){add('rect',{x:(x+dx*distance)*100+5,y:(y+dy*distance)*100+5,width:90,height:90,rx:8,fill:'#f2cb7c','fill-opacity':.08,stroke:'#f2cb7c','stroke-width':3,'stroke-dasharray':'9 6'});}
 const cells=E.cells(b),lead=cells.reduce((best,q)=>(q[0]*dx+q[1]*dy>best[0]*dx+best[1]*dy)?q:best,cells[0]);const x=(lead[0]+.5)*100,y=(lead[1]+.5)*100;
 let endX=x+dx*distance*100,endY=y+dy*distance*100;
 if(move.out){if(dx>0)endX=sizeX+20;if(dx<0)endX=-20;if(dy>0)endY=sizeY+20;if(dy<0)endY=-20;}
 const d='M'+x+' '+y+' L'+endX+' '+endY,head='M'+(endX-dx*22-dy*13)+' '+(endY-dy*22+dx*13)+' L'+endX+' '+endY+' L'+(endX-dx*22+dy*13)+' '+(endY-dy*22-dx*13);
 for(const [stroke,width] of [['#142135',12],['#f2cb7c',6]]){add('path',{d,stroke,'stroke-width':width,fill:'none','stroke-linecap':'round'});add('path',{d:head,stroke,'stroke-width':width,fill:'none','stroke-linecap':'round','stroke-linejoin':'round'});}
 board.append(svg);$('boMessage').textContent='Suggested move';
}
$('boHint').onclick=async()=>{if(creditPending||playKind==='daily'||!p||E.won(s))return;clearDrag();clearHint();const result=E.search(p,s,E.width(p)>5||E.height(p)>5?60000:40000);if(!result.path){$('boMessage').textContent=result.exhausted?'No solution from here. Try Undo.':'No hint found. Try Undo.';if(result.exhausted&&lastJoin()>=0)$('boRecover').hidden=false;return;}if(result.path.length){if(!freeHints){let ok;if(serverWallet()){const id=hintRunId;creditPending=true;screen.inert=true;stop();try{ok=await credits.pay(5,'hint',id,paidHints)&&id===hintRunId&&!root.GridAccountBetaLocked;}finally{creditPending=false;screen.inert=false;run();}}else ok=credits?.spend?.(5,'hint',hintRunId);if(!ok){$('boMessage').textContent='Unable to spend 5 Club Credits.';return;}paidHints++;}else freeHints--;showHint(result.path[0]);hintLabel();wallet();save();}};
$('boEntry').onclick=open;$('boLevelsEntry').onclick=levelGrid;$('boDailyEntry').hidden=!daily?.ready;$('boDailyEntry').onclick=openDaily;$('boDailyPlay').onclick=startDaily;$('boDailyNext').onclick=()=>root.GridClubDailyJourney.visitNext('blocksOut');$('boDailyHome').onclick=leaveHome;$('boStatsEntry').onclick=statsMenu;$('boStatsToday').onclick=()=>root.GridClubDailyJourney.statsBoard('blocksOut');const dailyIcon=$('boEntry').querySelector('.tileIcon')?.cloneNode(true);if(dailyIcon)$('boDailyIcon').append(dailyIcon);$('boBack').onclick=back;$('boStart').onclick=()=>{if(!preparing){route('select');void globalThis.GridJustPlayAccess.open('blocksOut');root.scrollTo(0,0);}};$('boContinue').onclick=resume;
for(const b of $('boPicker').querySelectorAll('[data-mode]'))b.onclick=()=>begin(b.dataset.mode);
$('boRestart').onclick=restart;$('boNew').onclick=()=>begin(p.mode);$('boResultNext').onclick=()=>begin(p.mode);$('boResultLevelUp').onclick=()=>begin(modes[modes.indexOf(p.mode)+1]);$('boResultMenu').onclick=menu;
doc.addEventListener('visibilitychange',()=>{if(!active||view!=='play')return;if(doc.hidden){clearDrag();save();}else{run();clock();}});root.addEventListener('pagehide',()=>{if(active){clearDrag();stop();save();}});
doc.addEventListener('griddi-daily-rollover',()=>{if(active&&view==='daily')dailyMenu();});root.addEventListener('offline',()=>{if(playKind==='daily'&&dailyRun&&!dailyRun.completed&&!dailyPractice){dailyRun.attemptId=null;save();}});root.addEventListener('online',()=>{const r=daily?.get();if(r?.completed&&!r.verified&&r.attemptId)void daily.submit(r).catch(()=>{});});
load();root.BlocksOutApp=Object.freeze({back,home:leaveHome,openDaily,dailyReady:!!daily?.ready});
})(globalThis,document);