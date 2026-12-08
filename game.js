/* Grid Club · Dot Trails v0.8.0 level progression · random play + ranked daily prototype */
(() => {
  'use strict';
  const core = GridCore;
  const statsUtil = GridStats;
  const levelCore = GridLevels;
  const LEVEL_STATE_KEY = 'gridclub-levels-progress-v1';
  const LEVEL_FALLBACK_KEY = 'gridclub-levels-progress-v1-safety-copy';
  let levelId=1, selectedStage=null, levelReward=null, timedOut=false;
  const $ = id => document.getElementById(id);
  const colours = ['#ff667a','#55c5ff','#ffd15b','#70e6a0','#bd91ff',
    '#ff9a55','#53e2e4','#f780d8','#a8d25c','#c7adff','#fcafc0','#b8ee85'];
  const labels = {5:'Beginner',7:'Medium',9:'Hard',11:'Expert'};
  const STATS_KEY = 'gridclub-stats-v1';
  const PROGRESS_KEY = 'gridclub-progress-v04a';
  const DIFFICULTY_KEY = 'gridclub-dottrails-size';
  const DOT_NUMBERS_KEY = 'gridclub-dottrails-show-numbers';
  const PROMPTS_KEY = 'gridclub-dottrails-prompt-seen-v1';
  const RANK_TRACE_PREFIX = 'gridclub-ranked-events-v1:';
  let rankedAttempt=null, rankEligible=false, rankEvents=[], incompleteDismissed=false;
  let rankClockQueue=Promise.resolve();
  let retryPromise=null, lastCommunity=null, lastCommunityDay='', rankedGateActive=false;
  let rankStartGeneration=0;
  function gateRanked(show, text){
    rankedGateActive=!!show;
    $('rankGate').hidden=!rankedGateActive;
    if(text)$('rankGate').textContent=text;
  }

  const canvas = $('board'), ctx = canvas.getContext('2d');
  const utcDay = () => new Date().toISOString().slice(0,10);
  const today = () => utcDay();
  const fmtSeconds = ms => {
    const n = Math.max(0, Math.floor(ms/1000));
    return `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
  };
  const groups = globalThis.GridClubWinMessages?.dotTrails || {
    general: ['You did it!','No flies on you.','You knew the score.','We have a winner!',
      'Nice one.','Consider it connected.','All tied up nicely.','You’ve cracked it.',
      'And that’s a wrap!','Not a square out of place.','Look at you go.',
      'Another one bites the dust.','A tidy bit of connecting.','That’s all connected, then.',
      'That grid didn’t see you coming!','You’re good. Very good.','Step back. We have a winner!',
      'Winning!','How did you get so good?','The results are in…'],
    quick: ['Ooft. Quick draw!','Motoring through!','No hanging about, then.',
      'Blink and you’ll miss it.','Someone’s in a hurry.','A new personal best!'],
    effort: ['That one put up a fight.','Persistence pays off.','Got there in the end!',
      'A few detours, but who’s counting?','Never in doubt. Probably.'],
    clean: ['Nice and tidy.','No hint needed.','Smooth operator.','A neat piece of work.']
  };
  let mode = 'free', size = 5, game = null, activePointerId = null;
  let dailyStartDay=today();
  let lastCell = null, side = 0, notified = false, hintPreview = null, hintUntil = 0;
  let storageAvailable = true, saveWarningShown = false, levelSaveFailed = false;
  // The visible pause overlay is ONLY for explicit user presses of Pause.
  // Backgrounding, switching games and Back quietly suspend progress instead.
  let explicitPause = false, backgroundSuspended = false;
  let promptSeen = {};
  let showDotNumbers = false;
  try { showDotNumbers = (globalThis.GridPlayerStorage||localStorage).getItem(DOT_NUMBERS_KEY) === 'true'; } catch (_) {}
  function updateDotNumbersButton() {
    const button = $('numberToggle');
    button.setAttribute('aria-pressed', String(showDotNumbers));
    button.setAttribute('aria-label', showDotNumbers ? 'Hide numbers on coloured dots' : 'Show numbers on coloured dots');
    button.title = showDotNumbers ? 'Hide numeric dot labels' : 'Increase accessibility by showing numbers on each matching pair';
    // The visible label is deliberately just '123'; aria-pressed and the title
    // give screen readers and desktop users the state and explanation.
  }

  function readJSON(key, fallback) {
    try { return JSON.parse((globalThis.GridPlayerStorage||localStorage).getItem(key) || 'null') || fallback; }
    catch (_) { return fallback; }
  }
  function writeJSON(key, value) {
    try {
      const encoded = JSON.stringify(value);
      (globalThis.GridPlayerStorage||localStorage).setItem(key, encoded);
      // Storage must actually accept and return the snapshot. A silent failure
      // must never be reported as a saved puzzle or earned wallet balance.
      if ((globalThis.GridPlayerStorage||localStorage).getItem(key) !== encoded) throw new Error('Storage did not confirm the write');
      storageAvailable = true;
      return true;
    } catch (_) { storageAvailable = false; return false; }
  }
  function readStats() {
    const data = readJSON(STATS_KEY, {});
    data.version = 2;
    data.wallet ||= {credits:0}; // reserved; no spendable credits in this release
    data.games ||= {};
    data.games.dotTrails ||= {completions:0,daily:{}};
    data.games.dotTrails.daily ||= {};
    data.games.dotTrails.results ||= [];
    data.games.dotTrails.pending ||= [];
    data.games.dotTrails.best ||= {};
    data.games.dotTrails.headlines ||= [];
    return data;
  }
  // Levels and credits are deliberately kept on the device in this beta.
  // A separate local safety copy helps with partial/corrupt writes; an
  // IndexedDB mirror covers some storage failures. Neither is cloud sync,
  // nor can either bridge separate Safari and Home Screen app containers.
  function showLevelSaveStatus(message, error=false) {
    if(levelSaveFailed&&!error)return;
    const node=$('levelSaveStatus');
    if(node){node.textContent=message;node.dataset.error=error?'true':'false';}
    if(error){
      levelSaveFailed=true;
      $('saveWarning').hidden=false;
      $('saveWarning').textContent='Your Levels progress could not be verified as saved. Keep this app open and export a backup.';
    }
  }
  function validLevelRecord(record){
    return !!record && record.version===1 && record.completed && typeof record.completed==='object' &&
      !Array.isArray(record.completed) && Array.isArray(record.ledger);
  }
  function loadLevelState(){
    let current=readJSON(LEVEL_STATE_KEY,null);
    if(!validLevelRecord(current)){
      const safe=readJSON(LEVEL_FALLBACK_KEY,null);
      if(validLevelRecord(safe)){
        current=safe;
        writeJSON(LEVEL_STATE_KEY,safe);
      }
    }
    return levelCore.normalize(current);
  }
  function openLevelMirror(){
    if(!globalThis.indexedDB)return Promise.resolve(null);
    return new Promise(resolve=>{
      try{
        const request=indexedDB.open(globalThis.GridPlayerStorage?.databaseName('gridclub-level-mirror-v1')||'gridclub-level-mirror-v1',1);
        request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('backups'))request.result.createObjectStore('backups');};
        request.onsuccess=()=>resolve(request.result);
        request.onerror=()=>resolve(null);
        request.onblocked=()=>resolve(null);
      }catch(_){resolve(null);}
    });
  }
  async function mirrorLevelState(value){
    const db=await openLevelMirror();if(!db)return;
    try{
      const tx=db.transaction('backups','readwrite');
      tx.objectStore('backups').put(value,'levels');
    }catch(_){}finally{db.close();}
  }
  async function recoverLevelMirror(){
    // Never overwrite an existing localStorage wallet with an older mirror.
    if(validLevelRecord(readJSON(LEVEL_STATE_KEY,null)) || validLevelRecord(readJSON(LEVEL_FALLBACK_KEY,null)))return;
    const db=await openLevelMirror();if(!db)return;
    const recovered=await new Promise(resolve=>{
      try{
        const req=db.transaction('backups','readonly').objectStore('backups').get('levels');
        req.onsuccess=()=>resolve(req.result);
        req.onerror=()=>resolve(null);
      }catch(_){resolve(null);}
    });db.close();
    if(!validLevelRecord(recovered))return;
    if(validLevelRecord(readJSON(LEVEL_STATE_KEY,null)))return;
    if(saveLevelState(recovered)){
      showLevelSaveStatus('Saved progress recovered from this device.');
      if(!$('levelsScreen').hidden)renderLevelBrowser();
    }
  }
  function saveLevelState(value){
    const ok=writeJSON(LEVEL_STATE_KEY,value);
    if(ok){
      levelSaveFailed=false;
      try{(globalThis.GridPlayerStorage||localStorage).setItem(LEVEL_FALLBACK_KEY,JSON.stringify(value));}catch(_){}
      void mirrorLevelState(value);
      showLevelSaveStatus('Progress and Club Credits saved on this device.');
    }else showLevelSaveStatus('Saving failed. Export a backup before leaving.',true);
    return ok;
  }
  const serverWallet=()=>!!globalThis.GridClubCredits?.serverMode();
  let creditPending=false;
  function walletBalance(){return serverWallet()?globalThis.GridClubCredits.balance():loadLevelState().credits;}
  async function payDot(cost,kind,ordinal){const g=game;if(creditPending||!g)return false;creditPending=true;const el=$('gameScreen'),paused=g.paused;el.inert=true;if(!paused)core.pause(g);try{return await globalThis.GridClubCredits.pay(cost,kind,g.attemptId,ordinal)&&game===g&&!globalThis.GridAccountBetaLocked;}finally{creditPending=false;el.inert=false;if(game===g&&!paused&&!document.hidden&&!g.finishedAt&&!timedOut)core.resume(g);}}
  function exportLevelBackup(){
    const progress=readProgress();
    const levelPuzzles=Object.fromEntries(Object.entries(progress).filter(([key])=>key.startsWith('level:')));
    return {format:'gridclub-levels-backup-v1',exportedAt:new Date().toISOString(),
      levelState:loadLevelState(),levelPuzzles};
  }
  function applyLevelBackup(backup){
    if(backup?.format!=='gridclub-levels-backup-v1'||!validLevelRecord(backup.levelState))return false;
    const puzzles=backup.levelPuzzles;
    if(!puzzles||typeof puzzles!=='object'||Array.isArray(puzzles)||
       Object.keys(puzzles).some(key=>!/^level:(?:[1-9]|[1-6][0-9]|7[0-5])$/.test(key)))return false;
    // Replacing a backup is explicitly confirmed by the player, and touches
    // Levels only: Daily and Random progress and statistics are not erased.
    const previous=loadLevelState(),all=readProgress();
    if(!saveLevelState(levelCore.normalize(backup.levelState)))return false;
    for(const key of Object.keys(all))if(key.startsWith('level:'))delete all[key];
    Object.assign(all,puzzles);
    if(!writeJSON(PROGRESS_KEY,all)){
      saveLevelState(previous);return false;
    }
    return true;
  }
  function progressSlot(forMode=mode, forSize=size, forId=levelId) {
    return forMode==='daily'?`daily:${today()}`:forMode==='practice'?`practice:${today()}`:forMode==='level'?`level:${forId}`:`free:${forSize}`;
  }
  function readProgress() { return readJSON(PROGRESS_KEY, {}); }
  function savedGame(forMode, forSize, forId=levelId) {
    const stored = readProgress()[progressSlot(forMode,forSize,forId)];
    if (!stored) return null;
    const restored = core.restore(stored);
    // A past day's puzzle should not be shown as today's challenge.
    if (!restored || (forMode === 'daily' && stored.savedDay !== today())) return null;
    if(forMode==='daily'){const spec=core.dailySpec(stored.savedDay);if(restored.level.size!==spec.size||restored.level.seed!==spec.seed)return null;restored.dailyDay=stored.savedDay;}
    if(forMode==='level'){
      restored.extraTimeMs=Number(stored.extraTimeMs||0);
      restored.extraTimeCount=Number(stored.extraTimeCount||0);
      // v0.9.8: previously untimed first puzzles are now time trials.
      // If the player has an unfinished saved board, preserve all their paths
      // and award the full new countdown on first return, rather than counting
      // time played under the old rules against them.
      const openingSeconds=levelCore.get(forId)?.limitSec;
      if(restored.level.limitMs==null && Number.isFinite(openingSeconds)){
        restored.level.limitMs=core.elapsed(restored)+openingSeconds*1000;
      }
    }
    return restored;
  }
  function persist() {
    if (!game) return false;
    const all = readProgress();
    if(mode==='practice')return true; // Daily practice never overwrites ranked progress.
    const snap = core.serialize(game);
    snap.savedDay = mode==='daily'?(game.dailyDay||dailyStartDay):today();snap.savedAt=Date.now();
    if(mode==='level'){snap.extraTimeMs=game.extraTimeMs||0;snap.extraTimeCount=game.extraTimeCount||0;snap.levelId=levelId;}

    all[mode==='daily'?`daily:${snap.savedDay}`:progressSlot()] = snap;
    // Keep the most recent days only; personal results remain in statistics.
    Object.keys(all).filter(k => k.startsWith('daily:') && k !== `daily:${today()}` && k!==`daily:${snap.savedDay}`)
      .forEach(k => delete all[k]);
    const ok = writeJSON(PROGRESS_KEY,all);
    if (!ok && !saveWarningShown) {
      saveWarningShown = true;
      $('saveWarning').hidden = false;
    }
    return ok;
  }
  function dailySolved() {
    return !!readStats().games.dotTrails.daily[today()];
  }
  function expireLocalSubmissions(){
    const stats=readStats(),item=stats.games.dotTrails;
    let dirty=false;
    for(const r of item.results){
      if(r.mode==='daily'&&r.date<today()&&!r.verified&&r.sync!=='expired'&&r.sync!=='review'){
        r.sync='expired';dirty=true;
      }
    }
    for(const r of Object.values(item.daily)){
      if(r&&r.date<today()&&!r.verified&&r.sync!=='expired'&&r.sync!=='review'){
        r.sync='expired';dirty=true;
      }
    }
    const pending=item.pending.filter(r=>r.mode==='daily'&&r.date>=today()&&!r.verified&&r.sync!=='review');
    if(pending.length!==item.pending.length){item.pending=pending;dirty=true;}
    if(dirty)writeJSON(STATS_KEY,stats);
  }
  function updateHome() {
    const solved=dailySolved();
    $('dailyStartText').textContent = (solved?'View today’s result':
      savedGame('daily',core.dailySpec(today()).size) ? 'Continue today’s puzzle' : 'Play today’s puzzle');
    $('dotMenuWallet').textContent=`◉ ${walletBalance()}`;
    $('freeStartText').textContent = 'Dot Trails';
    const progress=loadLevelState();
    const finished=Object.keys(progress.completed).filter(id=>progress.completed[id]).length;
    if($('levelsSubtitle'))$('levelsSubtitle').textContent=finished?`${finished} puzzles complete`:'Play game levels';
  }
  function saveDifficulty() { try { (globalThis.GridPlayerStorage||localStorage).setItem(DIFFICULTY_KEY,String(size)); } catch (_) {} }
  function loadDifficulty() {
    const n = Number(readJSON(DIFFICULTY_KEY,5));
    return core.SIZES.includes(n) ? n : 5;
  }
  function randomSeed() {
    if (globalThis.crypto?.getRandomValues) return crypto.getRandomValues(new Uint32Array(1))[0];
    return Math.floor(Math.random()*0x100000000);
  }
  function label() { return mode==='daily'?'Daily Challenge':mode==='practice'?'Daily practice':mode==='level'?`Level ${game?.level?.stage||levelCore.get(levelId)?.stage}`:labels[size]; }
  function dailyLevelSeed() { return core.dailySpec(dailyStartDay).seed; }
  function freshGame(kind=mode,n=size,id=levelId,date=dailyStartDay) {
    const fixed=kind==='level'?levelCore.get(id):null;
    const daily=kind==='daily'||kind==='practice';
    const plain=daily?core.daily(date):core.generate(n,fixed?fixed.seed:randomSeed(),{freePlay:kind==='free'});
    const curatedPath=Number.isInteger(fixed?.blockedPathIndex)?plain.solution[fixed.blockedPathIndex]:null;
    const blocked=fixed?.blocked?.length?core.withBlocked(plain,fixed.blocked):curatedPath?core.withBlocked(plain,curatedPath):plain;
    const puzzle=fixed?.extraPairs?core.withExtraPairs(blocked,fixed.extraPairs):blocked;
    if(fixed){puzzle.levelId=fixed.id;puzzle.stage=fixed.stage;puzzle.step=fixed.step;puzzle.limitMs=fixed.limitSec===null?null:fixed.limitSec*1000;}
    const g=core.create(puzzle);core.pause(g,g.startedAt);
    if(fixed){g.extraTimeMs=0;g.extraTimeCount=0;}
    if(kind==='daily'||kind==='practice')g.dailyDay=date;
    return g;
  }
  async function prepareDot(kind,n,id,date,seconds=0){return globalThis.GridPrepare.run({owner:'dot',game:'Dot Trails',size:n,timed:seconds?'Complete the grid in '+seconds+'s or less':'',timedTitle:'This level is timed',task:()=>freshGame(kind,n,id,date)});}
  function setGame(newGameObject) {
    globalThis.GridClubDailyJourney?.closeResult('dotTrails');globalThis.GridClubVault?.show('dotVaultReward',{earned:0});game = newGameObject;
    if(mode==='daily')dailyStartDay=game.dailyDay||today();
    // Re-entering a puzzle from Home is an explicit request to play, not to see
    // the Pause screen. Progress was saved when the player left.
    if (mode==='level'){
      game.extraTimeMs=game.extraTimeMs||0;game.extraTimeCount=game.extraTimeCount||0;
    }
    timedOut=mode==='level' && !game.finishedAt && remainingLevelMs()!==null && remainingLevelMs()<=0;
    // A restored expired countdown must stop while the player chooses a boost
    // or retry. Otherwise time would keep running behind the timeout dialog.
    if(timedOut && !game.paused)core.pause(game);
    if (game.paused && !game.finishedAt && !timedOut) core.resume(game);
    explicitPause = false; backgroundSuspended = false;
    notified = false; activePointerId = null;lastCell = null;hintPreview=null;hintUntil=0;
    incompleteDismissed=false;
    promptSeen=readJSON(PROMPTS_KEY,{});
    $('playPrompt').hidden=true;
    rankedAttempt=null;rankEligible=false;rankEvents=[];
    gateRanked(false);
    if(mode==='daily'){
      const savedTrace=readJSON(RANK_TRACE_PREFIX+dailyStartDay,null);
      if(savedTrace?.attemptId===game.attemptId&&Array.isArray(savedTrace.events)){
        rankEvents=savedTrace.events;
        rankedAttempt=savedTrace.serverAttemptId||null;
        rankEligible=!!(rankedAttempt&&savedTrace.eligible!==false);
      }
    }
    $('win').classList.remove('show','levelUp');
    $('levelUpCelebration').hidden=true;
    $('timeUpLayer').hidden=!timedOut;
    if(timedOut)refreshTimeUpBoost();
    levelReward=null;
    $('incomplete').hidden = true; $('hintStatus').hidden = true;
    $('modeTitle').textContent = mode === 'daily'||mode==='practice' ? `${mode==='practice'?'Daily practice':'Daily challenge'} · ${dailyStartDay}` : mode==='level'?`Level ${game.level.stage} · Puzzle ${game.level.step}/5`:`${label()} · ${size}×${size}`;
    $('boardTitle').textContent = mode === 'daily'||mode==='practice' ? 'Daily Dot Trails' : mode==='level'?`Dot Trails · ${labels[size]}`:`Dot Trails · ${label()}`;
    $('next').textContent = mode === 'daily'||mode==='practice' ? 'Daily Challenge →' : mode==='level' && levelId===75 ? 'See your Levels →' : mode==='level' ? `Continue Level ${game.level.stage+(game.level.step===5?1:0)} →` : 'Next puzzle';
    $('returnWinHome').hidden = mode !== 'daily'&&mode!=='practice';
    $('winToLevels').hidden = mode!=='level';
    $('winToLevels').textContent='Return to Levels overview';
    $('win').dataset.stage = mode==='level'?String(game.level.stage):'';
    // A new game must not retain the prior result screen's daily navigation.
    $('dotDailyNextWin').hidden=true;
    $('dotDailyTomorrowWin').hidden=true;
    $('winDifficultyActions').hidden = mode !== 'free';
    $('winToRandom').hidden = mode !== 'free';
    $('winEasier').disabled = size === 5;
    $('winHarder').disabled = size === 11;
    $('rankingBox').hidden=true;
    $('new').hidden = mode !== 'free';
    $('extraTime').hidden=mode!=='level'||game.level.limitMs===null;
    $('hintCost').hidden=mode!=='level';
    $('levelProgressLine').hidden=mode!=='level';
    $('timeLabel').textContent=mode==='level'&&game.level.limitMs!==null?'◷ Left':'◷ Time';
    $('levelReward').hidden=true;
    syncPauseLayer();
    render();
    persist();
    requestAnimationFrame(resize);
    if(mode==='daily' && !game.finishedAt) { if(navigator.onLine&&window.GridRanked?.configured)gateRanked(true);startRankedAttempt(); }
    else if(mode==='daily' && game.finishedAt) {refreshLeaderboard(readStats().games.dotTrails.daily[today()]);retryPendingDaily();}
  }
  function showPage(page) {
    $('home').hidden = page !== 'home';
    $('difficultyScreen').hidden = page !== 'choose';
    const picker=$('randomScreen');picker.hidden=page!=='random';if(page!=='random'){globalThis.GridJustPlayAccess.leave('dotTrails');}
    $('gameScreen').hidden = page !== 'game';
    $('statsScreen').hidden = page !== 'stats';
    $('dotDailyScreen').hidden = page !== 'daily';
    $('levelsScreen').hidden = page !== 'levels';
    $('dotDailyCompleteLayer').hidden=true;
    // Leaving a result permanently closes its overlay. Stats never navigates back to it.
    if (page !== 'game') {
      globalThis.GridClubDailyJourney?.closeResult('dotTrails');globalThis.GridClubVault?.show('dotVaultReward',{earned:0});$('win').classList.remove('show','levelUp');
      $('timeUpLayer').hidden=true;
      explicitPause = false; backgroundSuspended = false;rankStartGeneration++;gateRanked(false);
    }
    syncPauseLayer();
  }
  function lastFreeSize(){const preferred=loadDifficulty(),all=readProgress(),sizes=[preferred,...core.SIZES.filter(n=>n!==preferred)];return sizes.filter(n=>{const g=savedGame('free',n);return g&&!g.finishedAt;}).sort((a,b)=>(all[progressSlot('free',b)]?.savedAt||0)-(all[progressSlot('free',a)]?.savedAt||0))[0]||null;}
  function updateDifficultyMenu() {
    const last=lastFreeSize();$('dotContinueLast').hidden=!last;$('dotContinueLast').textContent='Continue last game ›';
    document.querySelectorAll('[data-size]').forEach(button => {
      const n = Number(button.dataset.size);
      const saved = savedGame('free',n);
      const unfinished = !!(saved && !saved.finishedAt &&
        (Object.keys(saved.paths).length > 0 || core.elapsed(saved) > 3000));
      button.querySelector('.levelAction').textContent = 'Start ›';
    });
  }
  function showRandomScreen(){
    if(!$('gameScreen').hidden && !game?.finishedAt)suspendSilently();
    updateDifficultyMenu();
    showPage('random');$('dotSelectWallet').textContent=`◉ ${walletBalance()}`;void globalThis.GridJustPlayAccess.open('dotTrails');window.scrollTo(0,0);
  }
  function showStatsScreen(){
    // Moving on from a completed result is final; the results panel is not reopened.
    if(!$('gameScreen').hidden && !game?.finishedAt)suspendSilently();
    showPage('stats');
    renderStatsPage();
    void globalThis.GridClubDailyJourney.statsBoard('dotTrails');
    retryPendingDaily();
  }
  function statBox(label,value){
    const box=document.createElement('div');box.className='overviewItem';
    const l=document.createElement('small');l.textContent=label;
    const v=document.createElement('strong');v.textContent=value;
    box.append(l,v);return box;
  }
  function renderStatsPage(){
    const reports=statsUtil.summarize(readStats().games.dotTrails.results);
    const progression=loadLevelState();
    const levelsComplete=Object.keys(progression.completed).filter(id=>progression.completed[id]).length;
    const stagesComplete=Array.from({length:15},(_,i)=>i+1).filter(stage=>levelCore.stageItems(stage).every(item=>progression.completed[item.id])).length;
    const overview=$('statsOverview');overview.replaceChildren(
      statBox('Total puzzles',String(reports.total)),
      statBox('Daily completions',String(reports.daily.count)),
      statBox('Levels',`${levelsComplete}/75`),
      statBox('Stages',`${stagesComplete}/15`)
    );
    const levels=$('difficultyStats');levels.replaceChildren();
    const globalGroups=[],globalCells=[];
    // Comparable columns make the timing differences across grid sizes clear.
    // All values come from the existing local stats summary; no data migration.
    const table=document.createElement('table');table.className='difficultyTable';
    const head=document.createElement('thead'),headRow=document.createElement('tr');
    for(const heading of ['Difficulty','Solved','Average','Best','vs Global']){
      const th=document.createElement('th');th.scope='col';th.textContent=heading;
      headRow.append(th);
    }
    head.append(headRow);table.append(head);
    const body=document.createElement('tbody');
    for(const x of reports.levels){
      const row=document.createElement('tr'),nameCell=document.createElement('td');
      const name=document.createElement('strong');name.className='difficultyName';name.textContent=x.name;
      const detail=document.createElement('small');detail.className='difficultyDetail';
      detail.textContent=x.count?x.averageMoves+' avg moves':'';
      nameCell.append(name,detail);row.append(nameCell);
      const values=[x.count,x.averageMs,x.bestMs];
      for(let i=0;i<values.length;i++){
        const cell=document.createElement('td');
        const present=i===0||x.count>0;
        cell.textContent=present?(i===0?String(values[i]):statsUtil.fmt(values[i])):'—';
        if(i>0)cell.className=present?'difficultyTime':'difficultyEmpty';
        row.append(cell);
      }
      const compareCell=document.createElement('td');compareCell.textContent='—';row.append(compareCell);globalCells.push(compareCell);
      const samples=globalThis.GridPerformance?.samples('dot:')||[];globalGroups.push({samples:samples.filter(s=>s.bucket==='dot:free:'+x.size||s.bucket.startsWith('dot:level:'+x.size+':'))});
      body.append(row);
    }
    table.append(body);levels.append(table);
    globalThis.GridPerformance?.compare(globalGroups).then(values=>values.forEach((v,i)=>globalThis.GridPerformance.show(globalCells[i],v,'s')));
    const daily=$('dailyStats');daily.replaceChildren(
      statBox('Daily average',reports.daily.count?statsUtil.fmt(reports.daily.averageMs):'—'),
      statBox('Daily best',reports.daily.count?statsUtil.fmt(reports.daily.bestMs):'—')
    );
  }
  // A single Daily Challenge view owns the play/practice action and online
  // community results. Stats remains entirely personal, even offline.
  function renderDailyPage(){
    const result=dailyRecord(),finished=!!result,day=today();
    $('dotDailyDay').textContent=day;
    const play=$('dotDailyPlay'),note=$('dotDailyResultNote');
    play.textContent=finished?"Practise today's puzzle":
      savedGame('daily',core.dailySpec(today()).size)?"Continue today's puzzle":"Play today's puzzle";
    if(result){
      const time=fmtSeconds(result.serverElapsedMs||result.elapsedMs);
      const state=result.verified?(result.assisted?'Verified · assisted, not ranked':'Verified'):
        result.sync==='review'?'Awaiting fair-play review':result.sync==='expired'?'Ranked attempt expired':
        'Saved locally · verification pending';
      note.textContent=`Your first result: ${time} · ${result.moves} moves · ${state}`;
    }else note.textContent='';
    note.hidden=!result;
    const confirmation=$('dotDailyConfirmation');confirmation.hidden=!result;confirmation.textContent=result?(result.verified?(result.assisted?'Result saved. Hints used; not ranked.':'Your result is on the leaderboard'):result.sync==='review'?'Result awaiting fair-play review.':result.sync==='expired'?'Result saved. Ranked attempt expired.':'Result saved. Leaderboard verification pending.'):'';
    globalThis.GridClubDailyJourney.update('dotTrails',finished,'dotDailyNext','dotDailyDone','dotDailyHome');
    renderDailyLeaderboard();
  }
  function renderDailyLeaderboard(){
    const box=$('dotDailyEntries'),summary=$('dotDailyRank');box.replaceChildren();
    const mine=dailyRecord(),stats=lastCommunityDay===today()?lastCommunity:null;
    const total=Math.max(0,Number(stats?.unassisted?.count??stats?.total??0));
    const eligible=!!mine?.verified&&!mine.assisted&&mine.date===today();
    const faster=Number(stats?.unassisted?.fasterCount);
    const rank=eligible&&Number.isFinite(faster)&&faster>=0?Math.floor(faster)+1:null;
    const average=Number(stats?.unassisted?.averageMs);
    const summaryParts=[];
    if(Number.isFinite(average)&&average>0&&total>0)summaryParts.push('Average time: '+fmtSeconds(average));
    if(stats)summaryParts.push('Players: '+total);
    // Personal rank is displayed on the player row.
    summary.textContent=stats?summaryParts.join('\n'):
      (navigator.onLine?(window.GridRanked?.configured?'Loading today’s verified results…':'Online rankings not configured'):'Offline · showing your saved result');
    // The Dot Trails backend currently returns verified community statistics.
    // If it later returns a ranked entry list, this renderer supports it without
    // inventing names or positions for players when none were supplied.
    const rows=Array.isArray(stats?.leaderboard)?stats.leaderboard:
      Array.isArray(stats?.entries)?stats.entries:[];
    if(rows.length){
      for(const row of rows.slice(0,10)){
        const position=Number(row.rank||row.position),elapsed=Number(row.elapsedMs||row.timeMs);
        if(!Number.isInteger(position)||position<1||!Number.isFinite(elapsed)||elapsed<0)continue;
        const entry=document.createElement('div');entry.className='dotDailyEntry';
        const label=document.createElement('span');
        label.textContent=`${position}. ${typeof row.name==='string'&&row.name.trim()?row.name.slice(0,32):'Player'}`;
        const value=document.createElement('strong');value.textContent=fmtSeconds(elapsed);
        if(row.isYou===true){entry.dataset.you='true';label.textContent=`${position}. ${row.name||stats?.yourName||'Player'} (You)`;}
        entry.append(label,value);box.append(entry);
      }
    }
    if(eligible&&!box.querySelector('[data-you="true"]')){
      const entry=document.createElement('div');entry.className='dotDailyEntry';entry.dataset.you='true';
      const label=document.createElement('span');label.textContent=`${rank?rank+'. ':'✓ '}${stats?.yourName||'Player'} (You)`;
      const time=document.createElement('strong');time.textContent=fmtSeconds(mine.serverElapsedMs||mine.elapsedMs);
      entry.append(label,time);box.append(entry);
    }
    if(!stats){
      const p=document.createElement('p');p.className='dotDailyAggregate';
      p.textContent=navigator.onLine?(window.GridRanked?.configured?'Checking the leaderboard…':'Online leaderboard is not configured yet.'):'Connect to see verified community results.';
      box.append(p);return;
    }
    if(!total){
      const p=document.createElement('p');p.className='dotDailyAggregate';
      p.textContent='No verified, unassisted results yet today.';
      box.append(p);return;
    }
    if(!rows.length&&!eligible){
      const p=document.createElement('p');p.className='dotDailyAggregate';
      p.textContent='Individual player rankings are not supplied by the current Dot Trails service.';
      box.append(p);
    }
    if(mine?.assisted){
      const p=document.createElement('p');p.className='dotDailyAggregate';
      p.textContent='Your assisted attempt is saved in Your stats but does not enter the leaderboard.';
      box.append(p);
    }
  }
  function showDailyScreen(){
    if(!$('gameScreen').hidden&&!game?.finishedAt)suspendSilently();
    showPage('daily');renderDailyPage();
    void retryPendingDaily();
    void refreshLeaderboard();
  }
  function showLevelBrowser(stage){
    if(!$('gameScreen').hidden && !game?.finishedAt)suspendSilently();
    selectedStage=Number.isInteger(stage)?stage:null;
    showPage('levels');
    renderLevelBrowser();
  }
  function renderLevelBrowser(){
    const progress=loadLevelState();
    $('levelsWallet').textContent=`◉ ${walletBalance()}`;
    if(!saveWarningShown)showLevelSaveStatus('Progress saved on this device.');
    const list=$('stageList'),detail=$('stageDetail');
    const hasStage=!!selectedStage;
    list.hidden=hasStage;detail.hidden=!hasStage;
    if(!hasStage){
      globalThis.GridClubDailyJourney.levelGrid('stageList','dot',Array.from({length:15},(_,i)=>{const stage=i+1,items=levelCore.stageItems(stage);return {done:items.every(x=>progress.completed[x.id]),enabled:levelCore.unlocked(progress,items[0].id),open:()=>showLevelBrowser(stage)};}));
    }else{
      globalThis.GridClubDailyJourney.levelGrid('stageList','dot',[],false);
      const items=levelCore.stageItems(selectedStage),first=items[0];
      detail.dataset.stage=String(selectedStage);
      $('stageHeading').textContent=`Level ${selectedStage}`;
      $('stageSubheading').textContent='All five puzzles timed · Puzzle 1 has a generous countdown'+(items.some(item=>item.blocked?.length)?' · ■ Blocked squares':'');
      const list=$('stagePuzzles');list.replaceChildren();
      for(const item of items){
        const btn=document.createElement('button');btn.type='button';btn.className='stagePuzzle';
        const unlocked=levelCore.unlocked(progress,item.id),done=!!progress.completed[item.id];btn.disabled=!unlocked;btn.dataset.stage=String(item.stage);
        const left=document.createElement('span'),title=document.createElement('strong'),desc=document.createElement('small');
        title.textContent=`Puzzle ${item.step} · #${item.id}`;
        desc.textContent=(done&&progress.best[item.id]?`Best ${fmtSeconds(progress.best[item.id].elapsedMs)} · ${progress.best[item.id].moves} moves`:(item.limitSec===null?'Untimed':`Countdown ${fmtSeconds(item.limitSec*1000)}`))+(item.blocked?.length?' · ■ Blocked':'');
        left.append(title,desc);
        const tag=document.createElement('span');tag.className='tag';tag.textContent=done?'✓ Replay':unlocked?'Start →':'🔒';
        btn.append(left,tag);btn.onclick=()=>startLevel(item.id);list.append(btn);
      }
    }
  }
  async function startLevel(id){
    const target=levelCore.get(id);if(!target||!levelCore.unlocked(loadLevelState(),id)||globalThis.GridPrepare.busy())return;
    if(!$('gameScreen').hidden&&!game?.finishedAt)suspendSilently();
    const saved=savedGame('level',target.size,target.id);
    const result=saved&&!saved.finishedAt?{value:saved}:await prepareDot('level',target.size,target.id,today(),target.limitSec);
    if(!result)return;mode='level';levelId=target.id;size=target.size;explicitPause=false;backgroundSuspended=false;showPage('game');setGame(result.value);
  }
  function remainingLevelMs(){
    if(mode!=='level'||!game||game.level.limitMs===null||game.level.limitMs===undefined)return null;
    return game.level.limitMs+(game.extraTimeMs||0)-core.elapsed(game);
  }
  function refreshTimeUpBoost(){
    const balance=walletBalance(),used=Math.min(2,game?.extraTimeCount||0);
    const seconds=(2-used)*15,cost=used===0?15:10;
    const canBoost=mode==='level'&&game&&!game.finishedAt&&seconds>0&&balance>=cost;
    const button=$('timeUpBoost'),note=$('timeUpBoostNote');
    button.textContent=seconds?`Continue +${seconds} seconds · ${cost} ◉`:'No extensions remaining';
    button.disabled=!canBoost;
    button.setAttribute('aria-disabled',String(!canBoost));
    if(!seconds)note.textContent='You have already used your full 30 seconds of extra time.';
    else if(balance<cost)note.textContent=`Not enough Club Credits (${balance}/${cost}) · Retry is free`;
    else note.textContent=`Balance: ${balance} ◉ · Resume the same attempt`;
    note.dataset.available=String(canBoost);
  }
  function triggerTimeout(){
    if(timedOut||!game||game.finishedAt)return;
    timedOut=true;
    if(activePointerId!==null)release();
    if(!game.paused)core.pause(game);
    hidePlayPrompt();$('timeUpLayer').hidden=false;
    refreshTimeUpBoost();
    persist();
  }
  async function buyExtraTime(){
    if(creditPending||mode!=='level'||!game||game.finishedAt||game.level.limitMs===null)return false;
    // If time has actually expired between animation frames, charge the
    // rescue price, not the cheaper in-play extension price.
    if(!timedOut&&remainingLevelMs()<=0)triggerTimeout();
    const used=game.extraTimeCount||0;
    const rescue=timedOut;
    const seconds=rescue?(2-used)*15:15;
    const cost=rescue?(used===0?15:10):5;
    const kind=rescue?'extra-time-rescue':'extra-time';
    const p=loadLevelState();
    if(used>=2||walletBalance()<cost){
      if(rescue)refreshTimeUpBoost();
      else{$('hintStatus').hidden=false;$('hintStatus').textContent=used>=2?'Both time extensions have been used.':`You need ${cost} Club Credits for +15 seconds.`;}
      return false;
    }
    if(!(serverWallet()?await payDot(cost,kind,used):levelCore.spend(p,cost,kind,game.attemptId))){
      if(rescue)refreshTimeUpBoost();
      else{$('hintStatus').hidden=false;$('hintStatus').textContent='Could not spend Club Credits for this extension.';}
      return false;
    }
    if(!serverWallet()&&!saveLevelState(p))return false;
    game.extraTimeMs=(game.extraTimeMs||0)+seconds*1000;
    game.extraTimeCount=rescue?2:used+1;
    timedOut=false;$('timeUpLayer').hidden=true;
    if(game.paused)core.resume(game);
    persist();render();return true;
  }
  async function retryLevel(){
    if(mode!=='level'||globalThis.GridPrepare.busy())return;
    const target=levelCore.get(levelId),result=await prepareDot('level',size,levelId,today(),target?.limitSec);
    if(!result)return;
    if(!game?.finishedAt){const p=loadLevelState();if(levelCore.forfeitFirstAttempt(p,levelId))saveLevelState(p);}
    timedOut=false;$('timeUpLayer').hidden=true;setGame(result.value);
  }
  function showDifficultyScreen() {
    if(!$('randomScreen').hidden)globalThis.GridPrepare?.cancel('dot');
    if (!$('gameScreen').hidden) suspendSilently();
    updateHome();
    showPage('choose');
    updateDifficultyMenu();
  }
  function showDailyCompleteDialog(){
    // The saved Daily is a local achievement, regardless of online verification.
    if(!dailySolved())return;
    if($('difficultyScreen').hidden)showDifficultyScreen();
    const result=dailyRecord();
    const journey=globalThis.GridClubDailyJourney;
    const next=journey?.nextGame('dotTrails');
    $('dotDailyCompleteInfo').textContent=result?
      `${fmtSeconds(result.elapsedMs)} · ${result.moves} moves · ${result.verified&&!result.assisted?'Your result is on the leaderboard':'Saved on this device'}`:
      'Today’s puzzle is already complete on this device.';
    $('dotDailyCompleteRemaining').textContent=journey?.remainingLabel()||'';
    $('dotDailyCompleteRemaining').hidden=!journey||!next;
    journey.update('dotTrails',true,'dotDailyCompleteNext','dotDailyCompleteTomorrow','dotDailyCompleteHome');
    $('dotDailyCompleteLayer').hidden=false;
    $('dotDailyCompleteStats').focus({preventScroll:true});
  }
  function dismissDailyCompleteDialog(){
    $('dotDailyCompleteLayer').hidden=true;
    $('dailyStart').focus({preventScroll:true});
  }
  async function start(nextMode, chosenSize, forceNew=false) {
    if(globalThis.GridPrepare.busy())return;if(nextMode==='daily'&&dailySolved()){showDailyScreen();return;}
    if(!$('gameScreen').hidden&&!game?.finishedAt)suspendSilently();
    const date=today(),n=nextMode==='daily'||nextMode==='practice'?core.dailySpec(date).size:core.SIZES.includes(chosenSize)?chosenSize:loadDifficulty();
    const saved=nextMode==='practice'||forceNew?null:savedGame(nextMode,n);
    if(nextMode==='free'&&(!saved||saved.finishedAt)){if(globalThis.GridJustPlayAccess.enabled()&&!await globalThis.GridJustPlayAccess.authorize('dotTrails',n,{}))return;}
    const result=saved&&!saved.finishedAt?{value:saved}:await prepareDot(nextMode,n,levelId,date);
    if(!result){if($('home').hidden)showDifficultyScreen();return;}
    mode=nextMode;size=n;if(mode==='daily'||mode==='practice')dailyStartDay=date;if(mode==='free')saveDifficulty();
    explicitPause=false;backgroundSuspended=false;showPage('game');setGame(result.value);
  }
  async function newGame(requested=size) {
    if(mode!=='free'||globalThis.GridPrepare.busy())return;
    const n=core.SIZES.includes(requested)?requested:size;if(globalThis.GridJustPlayAccess.enabled()&&!await globalThis.GridJustPlayAccess.authorize('dotTrails',n,{}))return;if(game&&!game.finishedAt)suspendSilently();const result=await prepareDot('free',n,levelId,today());if(!result){if(!$('gameScreen').hidden&&game?.paused&&!game.finishedAt)core.resume(game);return;}size=n;saveDifficulty();setGame(result.value);
  }
  function resize() {
    if ($('gameScreen').hidden || !game) return;
    side = Math.round(canvas.getBoundingClientRect().width);
    if (!side) return;
    const dpr = Math.min(window.devicePixelRatio || 1,3);
    canvas.width = Math.floor(side*dpr);canvas.height = Math.floor(side*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);draw();
  }
  function roundedRect(x,y,w,h,r,color) {
    ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
  }
  function draw() {
    if (!game || !side) return;
    ctx.clearRect(0,0,side,side);
    roundedRect(0,0,side,side,16,'#0e1424');
    const cell = side/size;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
      const inset=cell*.035;
      const p={x,y};
      if(core.isBlocked(game.level,p)) {
        roundedRect(x*cell+inset,y*cell+inset,cell-2*inset,cell-2*inset,Math.max(2,cell*.12),'#101826');
        ctx.save();ctx.strokeStyle='#43516a';ctx.lineWidth=Math.max(1,cell*.035);
        ctx.globalAlpha=.65;
        const cx=(x+.5)*cell,cy=(y+.5)*cell,r=cell*.15;
        ctx.beginPath();ctx.moveTo(cx-r,cy-r);ctx.lineTo(cx+r,cy+r);
        ctx.moveTo(cx+r,cy-r);ctx.lineTo(cx-r,cy+r);ctx.stroke();ctx.restore();
      } else {
        roundedRect(x*cell+inset,y*cell+inset,cell-2*inset,cell-2*inset,Math.max(2,cell*.12),'#253147');
      }
    }
    for(const [id,path] of Object.entries(game.paths)) {
      if(!path?.length)continue;
      ctx.beginPath();path.forEach((p,i)=>i?ctx.lineTo((p.x+.5)*cell,(p.y+.5)*cell):ctx.moveTo((p.x+.5)*cell,(p.y+.5)*cell));
      ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=cell*.30;
      ctx.strokeStyle=colours[Number(id)%colours.length];ctx.globalAlpha=.92;ctx.stroke();ctx.globalAlpha=1;
      if(path.length>1 && !core.connected(game,Number(id))) {
        const tip=path[path.length-1];ctx.beginPath();ctx.arc((tip.x+.5)*cell,(tip.y+.5)*cell,cell*.14,0,Math.PI*2);
        ctx.fillStyle='#ffffff';ctx.fill();
      }
    }
    if(hintPreview && hintUntil > Date.now() && !game.paused && !game.finishedAt) {
      ctx.save();ctx.beginPath();
      hintPreview.cells.forEach((p,i)=>i?ctx.lineTo((p.x+.5)*cell,(p.y+.5)*cell):ctx.moveTo((p.x+.5)*cell,(p.y+.5)*cell));
      ctx.strokeStyle='#ffffff';ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=Math.max(3,cell*.13);
      ctx.setLineDash([cell*.19,cell*.14]);ctx.stroke();ctx.restore();
    }
    for(const pair of game.level.pairs)for(const p of [pair.a,pair.b]) {
      const x=(p.x+.5)*cell,y=(p.y+.5)*cell,r=cell*.29;
      ctx.beginPath();ctx.arc(x,y,r*1.31,0,Math.PI*2);
      ctx.fillStyle=colours[pair.id%colours.length];ctx.globalAlpha=.2;ctx.fill();ctx.globalAlpha=1;
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
      ctx.fillStyle=colours[pair.id%colours.length];ctx.fill();
      ctx.beginPath();ctx.arc(x-r*.1,y-r*.16,r*.2,0,Math.PI*2);ctx.fillStyle='#ffffff55';ctx.fill();
      // Optional accessibility feature: numeric labels on all pairs, off by default.
      if(showDotNumbers) {
        ctx.fillStyle='#101624';ctx.font=`800 ${Math.max(9,cell*.31)}px system-ui`;
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(pair.id+1),x,y+1);
      }
    }
  }
  function pickHeadline(info, stats) {
    const recent = stats.games.dotTrails.headlines || [];
    let candidates = groups.general.slice();
    if (info.newBest && info.hadBest) candidates = candidates.concat(groups.quick,groups.quick);
    if (game.resets > 0) candidates = candidates.concat(groups.effort);
    if (game.hints===0 && game.resets===0) candidates = candidates.concat(groups.clean);
    const fresh = candidates.filter(s => !recent.includes(s));
    const pool = fresh.length ? fresh : candidates;
    const line = pool[Math.floor(Math.random()*pool.length)];
    stats.games.dotTrails.headlines = [...recent.slice(-5),line];
    return line;
  }
  function recordCompletion() {
    const stats = readStats(), item = stats.games.dotTrails;
    if(mode==='practice')return {attemptId:game.attemptId,mode:'practice',date:dailyStartDay,
      elapsedMs:Math.round(core.elapsed(game)),moves:game.moves,hints:game.hints,assisted:true,
      headline:'Practice complete!',verified:false,sync:'practice'};
    const existing = item.results.find(r=>r.attemptId===game.attemptId);
    if(existing) return existing;
    levelReward=null;
    if(mode==='level'){
      const p=loadLevelState();
      levelReward=levelCore.record(p,levelId,Math.round(core.elapsed(game)),game.moves,game.hints,serverWallet());
      if(!saveLevelState(p))levelReward={accepted:false,earned:0,stageBonus:0,saveFailed:true};
    }
    const k = mode==='daily' ? 'daily' : String(size);
    const elapsedMs = Math.round(core.elapsed(game));
    const previousBest = item.best[k];
    const info = {newBest:previousBest===undefined||elapsedMs<previousBest,hadBest:previousBest!==undefined};
    if(info.newBest) item.best[k] = elapsedMs;
    const date = mode==='daily'?(game.dailyDay||dailyStartDay):today();
    const result = {
      attemptId:game.attemptId, game:'dotTrails', mode, date, size,
      puzzleId:mode==='level'?`dottrails-level-${levelId}`:`dottrails-v04a-${size}-${game.level.seed}-${mode==='daily'?date:'free'}`,
      levelId:mode==='level'?levelId:null,
      elapsedMs, moves:game.moves, hints:game.hints, resets:game.resets,
      assisted:game.hints>0||(mode==='level'&&(game.extraTimeCount||0)>0), verified:false, sync:mode==='daily'?'pending':'local',
      firstDaily:mode!=='daily'||!item.daily[date],
      finishedAt:new Date(game.finishedAt).toISOString()
    };
    result.headline=pickHeadline(info,stats);
    item.results.push(result);item.results=item.results.slice(-250);
    if(mode==='daily'){item.pending.push(result);item.pending=item.pending.slice(-250);}
    item.completions=(item.completions||0)+1;
    item.byDifficulty ||= {};
    item.byDifficulty[k]=(item.byDifficulty[k]||0)+1;
    item.lastResult=result;
    if(mode==='daily'&&!item.daily[date])item.daily[date]=result;
    const ok=writeJSON(STATS_KEY,stats);
    if(!ok)result.saveFailed=true;
    if(ok&&!result.assisted&&(mode==='free'||mode==='level'))globalThis.GridPerformance?.record(result.attemptId,'dot:'+mode+':'+size+(mode==='level'?':'+levelId:''),elapsedMs);
    // Local completion earns one award per game per UTC day, even if the
    // leaderboard connection is unavailable. No credits for practice replays.
    if(ok&&mode==='daily'&&result.firstDaily&&!serverWallet()&&!globalThis.GridClubCredits?.weeklyMode?.(date)){
      const award=globalThis.GridClubCredits?.award('club:dot:daily:'+date,10,'daily-dot-trails');
      result.dailyCredits=award?.awarded||0;
      result.dailyCreditSaveFailed=!!award?.saveFailed;
    }
    return result;
  }
  function saveRankTrace(){
    if(mode==='daily'&&game)writeJSON(RANK_TRACE_PREFIX+dailyStartDay,{
      attemptId:game.attemptId,serverAttemptId:rankedAttempt,
      eligible:rankEligible,events:rankEvents
    });
  }
  function logRank(action,p){
    if(mode!=='daily'||!game)return;
    if(rankEvents.length>=7000){rankEligible=false;saveRankTrace();return;}
    rankEvents.push(p?{action,x:p.x,y:p.y}:{action});
    saveRankTrace();
  }
  async function startRankedAttempt(){
    if(!window.GridRanked?.configured||!navigator.onLine||!game||game.finishedAt||dailyStartDay!==today()){gateRanked(false);return;}
    const localAttemptId=game.attemptId, generation=++rankStartGeneration;
    gateRanked(true,'Preparing game…');if(!game.paused)core.pause(game);
    try{
      const prepared=await globalThis.GridPrepare.run({owner:'dot',game:'Dot Trails',size:game.level.size,task:()=>{let timeout;return Promise.race([GridRanked.call('start',{day:dailyStartDay}),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Connection timeout')),10000);})]).catch(()=>null).finally(()=>clearTimeout(timeout));}});const reply=prepared?.value;if(!reply)throw Error('Ranked connection unavailable');
      if(generation!==rankStartGeneration||mode!=='daily'||!game||game.attemptId!==localAttemptId||game.finishedAt)return;
      const hadServerAttempt=rankedAttempt===reply.attemptId && rankEligible,hadPriorAttempt=!!rankedAttempt;
      rankedAttempt=reply.attemptId;
      rankEligible=reply.state!=='completed' && (hadServerAttempt || (!hadPriorAttempt&&rankEvents.length===0&&core.filled(game)===0&&game.moves===0));
      saveRankTrace();
      if(reply.state==='paused'&&rankEligible)await GridRanked.call('resume',{attemptId:rankedAttempt});
    }catch(e){rankEligible=false;saveRankTrace();console.warn('Ranked session unavailable',e);}
    finally{
      if(generation===rankStartGeneration){gateRanked(false);if(!document.hidden&&!explicitPause&&!$('gameScreen').hidden&&game?.paused&&!game.finishedAt)core.resume(game);else if(document.hidden)backgroundSuspended=true;persist();render();}
    }
  }
  function rankedClock(action){
    if(!rankEligible||!rankedAttempt||!navigator.onLine)return rankClockQueue;
    const attemptId=rankedAttempt;
    rankClockQueue=rankClockQueue.then(()=>GridRanked.call(action,{attemptId}))
      .catch(e=>{rankEligible=false;saveRankTrace();console.warn('Ranked clock sync failed',e);});
    return rankClockQueue;
  }
  function freezeRankedOnCompletion(){
    if(!rankEligible||!rankedAttempt||!navigator.onLine)return;
    const attemptId=rankedAttempt;
    // A failed network request at the finish must not erase an otherwise
    // valid queued completion. Retry on return while the same day is active.
    rankClockQueue=rankClockQueue.then(()=>GridRanked.call('pause',{attemptId}))
      .catch(e=>console.warn('Ranked finish freeze could not reach server; retry will be attempted',e));
  }
  function dailyRecord(){return readStats().games.dotTrails.daily[today()]||null;}
  function renderWinCommunity(result){
    const box=$('rankingBox');box.hidden=true;box.replaceChildren();
    return; // Rankings and community results belong on the Daily Challenge page.
    const total=Number(lastCommunity?.total||0);
    const head=document.createElement('strong');head.textContent=total===1?'Today\'s verified results · 1 player':`Today\'s verified results · ${total} players`;
    box.append(head);
    if(!total){box.append(document.createTextNode('No verified community results yet. Be among the first!'));return;}
    if(result?.verified&&result.date===today()&&total===1){
      box.append(document.createTextNode('You are the first verified player today! Community comparisons will appear as more players finish.'));
      return;
    }
    for(const [name,group,assisted] of [['Unassisted',lastCommunity.unassisted,false],['Assisted',lastCommunity.assisted,true]]){
      const line=document.createElement('div');
      const r=statsUtil.communityLines(group,assisted);
      line.textContent=`${name}: ${r.summary}`;
      box.append(line);
      if(result?.verified&&result.assisted===assisted&&r.detail){const extra=document.createElement('div');extra.textContent=r.detail;box.append(extra);}
    }
  }
  async function refreshLeaderboard(result){
    if(!window.GridRanked?.configured||!navigator.onLine)return;
    try{
      const day=today(),stats=await GridRanked.call('stats',{day});
      if(day!==today())return;
      lastCommunity=stats;lastCommunityDay=day;
      if(mode==='daily'&&!$('gameScreen').hidden)renderWinCommunity(result||dailyRecord());
      if(!$('dotDailyScreen').hidden)renderDailyPage();
    }catch(e){console.warn('Community stats unavailable',e);if(!$('dotDailyScreen').hidden){$('dotDailyEntries').textContent='Leaderboard currently unavailable. Your personal result remains saved.';}}
  }
  function saveVerifiedResult(result,reply){
    const stats=readStats(),item=stats.games.dotTrails;
    const matching=r=>r&&r.attemptId===result.attemptId&&r.date===result.date;
    for(const r of item.results)if(matching(r))Object.assign(r,{verified:!!reply.verified,
      sync:reply.verified?'verified':'review',serverElapsedMs:reply.elapsedMs,serverMoves:reply.moves});
    for(const r of Object.values(item.daily))if(matching(r))Object.assign(r,{verified:!!reply.verified,
      sync:reply.verified?'verified':'review',serverElapsedMs:reply.elapsedMs,serverMoves:reply.moves});
    if(matching(item.lastResult))Object.assign(item.lastResult,{verified:!!reply.verified,
      sync:reply.verified?'verified':'review',serverElapsedMs:reply.elapsedMs,serverMoves:reply.moves});
    item.pending=item.pending.filter(r=>!matching(r));
    writeJSON(STATS_KEY,stats);
    Object.assign(result,{verified:!!reply.verified,sync:reply.verified?'verified':'review',
      serverElapsedMs:reply.elapsedMs,serverMoves:reply.moves});
    if(mode==='daily'&&!$('gameScreen').hidden&&game?.attemptId===result.attemptId){
      $('resultStatus').hidden=false;
      $('resultStatus').textContent=reply.verified?(result.assisted?'Your result is saved, but using hints excludes it from the leaderboard.':'Your result is on the leaderboard'):'Your result is saved and awaiting a fair-play review.';
      $('winMessage').textContent=`Daily Challenge complete · ${fmtSeconds(reply.elapsedMs)} time · ${reply.moves} moves`;
    }
  }
  // Invoked from Home on load, page return and reconnect. A locally solved
  // puzzle can be retried today without showing or replaying its board.
  function retryPendingDaily(){
    if(retryPromise)return retryPromise;
    const result=dailyRecord();
    if(!result||result.mode!=='daily'||result.date!==today()||result.verified||result.sync==='review'||result.sync==='expired')return Promise.resolve();
    if(!navigator.onLine||!window.GridRanked?.configured)return Promise.resolve();
    const trace=readJSON(RANK_TRACE_PREFIX+today(),null);
    if(!trace||trace.attemptId!==result.attemptId||!Array.isArray(trace.events)||!trace.events.length||trace.eligible===false){
      return Promise.resolve();
    }
    retryPromise=(async()=>{
      try{
        await rankClockQueue;
        const s=await GridRanked.call('status',{day:today()});
        const a=s.attempt;
        if(!a){if(mode==='daily'&&!$('gameScreen').hidden)$('resultStatus').textContent='Achievement saved locally, but no ranked attempt was started.';return;}
        if(trace.serverAttemptId&&a.attemptId!==trace.serverAttemptId)return;
        let reply;
        if(a.state==='completed')reply={verified:!!a.verified,elapsedMs:a.elapsedMs,moves:a.moves};
        else if(a.state==='active'||a.state==='paused'){
          reply=await GridRanked.call('submit',{attemptId:a.attemptId,day:today(),events:trace.events});
        }else return;
        saveVerifiedResult(result,reply);
        void refreshLeaderboard(result);
        return reply;
      }catch(e){
        console.warn('Pending daily submission will retry while challenge remains active:',e);
        if(mode==='daily'&&!$('gameScreen').hidden&&game?.finishedAt){
          $('resultStatus').textContent=`Achievement saved locally. Verification pending: ${String(e?.message||e).slice(0,125)}`;
        }
      }finally{retryPromise=null;}
    })();
    return retryPromise;
  }
  async function submitRankedResult(result){
    if(mode!=='daily'||!result)return;
    const status=$('resultStatus');
    if(result.date!==today()){status.textContent='This Daily Challenge has ended. Your achievement is saved locally, but the leaderboard is closed.';return;}
    if(result.verified){status.textContent=result.assisted?'Your result is saved, but using hints excludes it from the leaderboard.':'Your result is on the leaderboard';await refreshLeaderboard(result);return;}
    if(result.sync==='review'){status.textContent='This result is awaiting a fair-play review.';await refreshLeaderboard(result);return;}
    if(!navigator.onLine){status.textContent="You're offline, but your achievement is saved. We'll try to submit it when you're online, if today's challenge is still active.";return;}
    if(!window.GridRanked?.configured){status.textContent='Achievement saved on this device. Community rankings will appear once the backend is connected.';return;}
    if(!rankEligible||!rankedAttempt){
      status.textContent='Achievement saved on this device. This attempt was paused or did not have a verified online timer.';
      await refreshLeaderboard(result);return;
    }
    status.textContent='Achievement saved. Submitting your result…';
    await retryPendingDaily();
  }
  function showWin(result,pending=null) {
    const sharedDaily=mode==='daily'&&result.date===today()&&dailySolved();
    const title=$('winTitle');
    title.textContent=result.headline||'Nice one.';
    // Replay the entrance animation for each new completion.
    title.classList.remove('victoryAnimate');
    void title.offsetWidth;
    title.classList.add('victoryAnimate');
    $('winMessage').textContent=`${sharedDaily?'Daily Challenge complete':label()} · ${fmtSeconds(result.elapsedMs)} · ${result.moves} moves`;
    $('rankingBox').hidden = mode !== 'daily';
    $('dotDailyCreditReward').hidden=mode!=='daily'||(!result.dailyCredits&&!result.dailyCreditSaveFailed);
    $('dotDailyCreditReward').textContent=result.dailyCreditSaveFailed?
      'Your credit reward could not be saved.':
      result.dailyCredits?`+${result.dailyCredits} Club Credits · Balance ${walletBalance()} ◉`:'';
    const newLevelUp=mode==='level'&&game.level.step===5&&!!levelReward?.first&&!levelReward?.saveFailed;
    const celebration=$('levelUpCelebration'),finalLevelUp=newLevelUp&&levelId===75;
    celebration.hidden=!newLevelUp;
    if(newLevelUp)$('win').classList.add('levelUp');else $('win').classList.remove('levelUp');
    if(finalLevelUp)$('win').classList.add('finale');else $('win').classList.remove('finale');
    if(newLevelUp){
      const n=game.level.stage;
      const stageGlyphs=['◉','◆','✦','✹','✳','❖','✧','✺','✶','✵','✸','✷','✴','✱','♛'];
      celebration.dataset.stage=String(n);
      celebration.dataset.motion=String((n-1)%5+1);
      if(celebration.style?.setProperty)celebration.style.setProperty('--stage-hue',`${(n-1)*23}deg`);
      $('levelUpMedal').textContent=stageGlyphs[n-1]||'★';
      $('levelUpHeading').textContent=finalLevelUp?(globalThis.GridClubWinMessages?.dotTrailsSpecial?.grandFinale||'Grand finale!'):'Level Up!';
      if(finalLevelUp)title.textContent=globalThis.GridClubWinMessages?.dotTrailsSpecial?.mastered||'Dot Trails mastered!';
      $('levelUpMessage').textContent=finalLevelUp?'All 75 puzzles complete':`Level ${n} complete`;
      $('next').textContent=finalLevelUp?'View all levels →':'Level up →';
    }
    $('levelReward').hidden=mode!=='level';
    $('levelRewardBalance').hidden=true;
    if(mode==='level'){
      const message=$('levelRewardMessage');
      const balance=$('levelRewardBalance');
      if(levelReward?.saveFailed){
        message.textContent='Your level reward could not be saved. Keep this app open and export a backup of any existing progress.';
      }else{
        if(!levelReward?.first){
          message.textContent='Previously completed';
        }else if(levelReward.earned){
          message.textContent=`+${levelReward.earned} credits earned${levelReward.stageBonus&&!newLevelUp?` · +${levelReward.stageBonus} level bonus`:''}`;
        }else{
          message.textContent='';$('levelReward').hidden=true;
        }
        balance.hidden=true;
      }
    }
    // Credits have already been written to the shared ledger. The vault is
    // an optional visual transfer, never a condition for receiving rewards.
    const vaultEarned=mode==='level'?Math.max(0,Number(levelReward?.earned||0)+Number(levelReward?.stageBonus||0)):
      mode==='daily'?Math.max(0,Number(result.dailyCredits||0)):0;
    const vaultError=mode==='level'?!!levelReward?.saveFailed:!!result.dailyCreditSaveFailed;
    globalThis.GridClubVault?.show('dotVaultReward',{
      earned:vaultError||sharedDaily?0:vaultEarned,balance:walletBalance(),wallet:'gameWallet',getBalance:walletBalance,
      primary:mode==='level'&&newLevelUp?'next':null,nextLabel:finalLevelUp?'View all levels →':'Level Up ›'
    });
    if(vaultEarned>0&&!vaultError){
      $('levelReward').hidden=true;
      $('dotDailyCreditReward').hidden=true;
    }
    $('winDifficultyActions').hidden = mode !== 'free';
    $('winToRandom').hidden = mode !== 'free';
    $('winEasier').disabled = size === 5;
    $('winHarder').disabled = size === 11;
    const failed=!storageAvailable||result.saveFailed;
    $('resultStatsLink').hidden=mode==='practice'||(failed&&mode!=='daily')||mode==='level';
    $('resultStatsLink').firstChild.textContent=mode==='daily'?'View daily leaderboard ':'Result added to your stats ';
    const status=$('resultStatus');
    status.hidden=false;
    if(failed){
      status.textContent='Your browser could not save this result. Please keep this page open.';
    }else if(mode==='daily'){
      status.textContent=result.verified?'Your result is on the leaderboard':navigator.onLine?'Submitting your result…':"You're offline, but your achievement is saved. We'll try to submit it while today's challenge is active.";
    }else if(mode==='practice'){
      status.textContent='Practice only. Your ranked Daily Challenge result is unchanged.';
    }else{
      status.textContent='';
      status.hidden=true;
    }
    // The daily CTA belongs to the result screen, after the completion has
    // actually been saved. Never reference a result while setting up a board.
    const dailyComplete=mode==='daily'&&result.date===today()&&dailySolved();
    const journey=globalThis.GridClubDailyJourney;
    const nextDaily=dailyComplete?journey?.nextGame('dotTrails'):null;
    $('dotDailyRemainingWin').hidden=!dailyComplete||!nextDaily;
    $('dotDailyRemainingWin').textContent=dailyComplete?journey?.remainingLabel()||'':'';
    journey.update('dotTrails',dailyComplete,'dotDailyNextWin','dotDailyTomorrowWin','returnWinHome');
    if(sharedDaily){
      $('win').classList.remove('show');
      journey.showResult('dotTrails',{day:result.date,detailSource:'winMessage',statusSource:'resultStatus',pending,earned:vaultError?0:vaultEarned,balance:walletBalance(),wallet:'gameWallet',getBalance:walletBalance,onBoard:()=>{showDailyScreen();requestAnimationFrame(()=>$('dotDailyEntries').scrollIntoView({block:'center'}));}});
    }else $('win').classList.add('show');
    if(mode==='daily'&&!pending)void submitRankedResult(result);
  }
  function refreshPlayPrompt(){
    const el=$('playPrompt');
    if(!game||game.finishedAt||game.paused||$('gameScreen').hidden||explicitPause){el.hidden=true;return;}
    // Hints should be gentle, optional reminders, never modal or repeated.
    const elapsedSeconds=Math.floor(core.elapsed(game)/1000);
    const key=game.attemptId;
    const dailyFive=mode==='daily'&&elapsedSeconds>=300&&!promptSeen[key+':5'];
    const hintThree=(mode==='daily'||size>=9)&&elapsedSeconds>=180&&!game.hints&&!promptSeen[key+':3'];
    if(!dailyFive&&!hintThree){ if(!el.dataset.kind)el.hidden=true;return; }
    const kind=dailyFive?'5':'3';
    if(el.dataset.kind===kind&&!el.hidden)return;
    promptSeen[key+':'+kind]=true;
    writeJSON(PROMPTS_KEY,promptSeen);
    el.dataset.kind=kind;el.hidden=false;
    $('playPromptMessage').textContent=kind==='5'?'Fancy a change? Try Just Play instead.':'You can use a hint, you know.';
    $('playPromptAction').hidden=kind!=='5';
  }
  function hidePlayPrompt(){ $('playPrompt').hidden=true;$('playPrompt').dataset.kind=''; }
  function render() {
    if(!game)return;
    const matched=game.level.pairs.filter(p=>core.connected(game,p.id)).length;
    const occupied=core.filled(game),total=core.playableCells(game.level);
    if(matched!==game.level.pairs.length || occupied===total)incompleteDismissed=false;
    $('pairs').textContent=`${matched}/${game.level.pairs.length}`;
    $('moves').textContent=String(game.moves);
    $('cells').textContent=`${occupied}/${total} squares`; 
    $('progress').style.width=`${occupied/total*100}%`;
    const remaining=remainingLevelMs();
    $('time').textContent=remaining===null?fmtSeconds(core.elapsed(game)):fmtSeconds(Math.max(0,remaining));
    // Only timed Levels flash, from 00:14 down to 00:01. No flashing for
    // elapsed-time play, completed boards, or the pause/timeout overlay.
    $('time').dataset.critical=String(remaining!==null&&remaining>0&&Math.floor(remaining/1000)<15&&!timedOut&&!game.finishedAt);
    if(!game.finishedAt)$('gameWallet').textContent=`◉ ${walletBalance()}`;
    if(mode==='level'){
      $('levelStepInfo').textContent=`Level ${game.level.stage} · Puzzle ${game.level.step}/5`;
      $('extraTime').disabled=remaining===null||(game.extraTimeCount||0)>=2||walletBalance()<10;
      $('hint').disabled=walletBalance()<5;
      if(!game.finishedAt&&remaining!==null&&remaining<=0&&!game.paused)triggerTimeout();
    }else{$('hint').disabled=false;}
    $('pauseButton').disabled=!!game.finishedAt || (game.paused && !explicitPause);
    $('incomplete').hidden=incompleteDismissed||!!game.finishedAt||matched!==game.level.pairs.length||occupied===total;
    if(hintPreview && Date.now()>hintUntil){hintPreview=null;$('hintStatus').hidden=true;}
    if(game.finishedAt&&!notified){
      notified=true;
      if(mode==='daily'&&rankEligible&&rankedAttempt)freezeRankedOnCompletion();
      const result=recordCompletion();
      if(serverWallet()&&mode==='daily'){
        const completed=game;creditPending=true;
        const pending=(async()=>{try{const submitted=await retryPendingDaily();const record=dailyRecord();if(!record?.verified)return {reward:0,pending:record?.sync==='pending'&&rankEligible};Object.assign(result,{verified:true,sync:record.sync,serverElapsedMs:record.serverElapsedMs,serverMoves:record.serverMoves});const reply=submitted?.walletReward??await globalThis.GridClubCredits.verifiedDaily('dot',result.date);result.dailyCredits=globalThis.GridClubCredits?.weeklyMode?.(result.date)?0:reply.reward||0;result.dailyCreditSaveFailed=!!reply.pending;const stats=readStats(),item=stats.games.dotTrails;for(const x of [...item.results,...Object.values(item.daily),item.lastResult])if(x?.attemptId===result.attemptId){x.dailyCredits=result.dailyCredits;x.dailyCreditSaveFailed=result.dailyCreditSaveFailed;}writeJSON(STATS_KEY,stats);return reply;}finally{creditPending=false;if(game===completed&&mode==='daily'&&!globalThis.GridAccountBetaLocked){updateHome();persist();}}})();
        showWin(result,pending);
      }else if(serverWallet()&&mode==='level'){
        const completed=game,id=levelId;creditPending=true;$('gameScreen').inert=true;void(async()=>{try{const reply=await globalThis.GridClubCredits.verifyStage('dot',id,{paths:completed.paths});if(game!==completed)return;if(levelReward){levelReward.stageBonus=reply.already?0:reply.reward||0;levelReward.saveFailed ||= !!reply.pending;}}finally{creditPending=false;$('gameScreen').inert=false;if(game===completed&&mode==='level'&&!globalThis.GridAccountBetaLocked){showWin(result);updateHome();persist();}}})();
      }else showWin(result);
      if(navigator.vibrate)navigator.vibrate([30,40,50]);
      updateHome();persist();
    }
    draw();
    refreshPlayPrompt();
  }
  function update() {persist();render();}
  function clearHint() {hintPreview=null;hintUntil=0;$('hintStatus').hidden=true;}
  function syncPauseLayer() {
    // A single source of truth for the overlay prevents stale pause screens
    // surviving Back, difficulty changes and Home-to-Daily navigation.
    $('pauseLayer').hidden = !(explicitPause && !($('gameScreen').hidden) && game && !game.finishedAt);
  }
  function pauseGame() {
    if (!game || game.finishedAt || $('gameScreen').hidden) return;
    if (activePointerId !== null) release();
    clearHint();hidePlayPrompt();
    if (!game.paused) core.pause(game);
    explicitPause = true;
    backgroundSuspended = false;
    syncPauseLayer();
    persist(); render();
    if(mode==='daily'){rankEligible=false;saveRankTrace();}
  }
  function resumeGame() {
    // Continue is only for the explicit Pause screen, never navigation.
    if (!game || game.finishedAt || $('gameScreen').hidden) {
      explicitPause = false; syncPauseLayer(); return;
    }
    explicitPause = false;
    backgroundSuspended = false;
    if (game.paused) core.resume(game);
    syncPauseLayer();persist();render();
    if(mode==='daily')rankedClock('resume');
    requestAnimationFrame(resize);
  }
  function suspendSilently() {
    if (!game) return;
    if (activePointerId !== null) release();
    clearHint();
    if (!game.finishedAt && !game.paused) core.pause(game);
    persist();
    if(mode==='daily' && !game.finishedAt){rankEligible=false;saveRankTrace();}
  }
  function returnHome() {
    globalThis.GridPrepare?.cancel('dot');
    if (!$('gameScreen').hidden) suspendSilently();
    showPage('home');
    updateHome();
  }
  function exitPuzzle() {
    // Back from ranked Daily or non-ranked practice returns to the Daily page.
    if (mode === 'daily'||mode==='practice') showDailyScreen();
    else if(mode==='level')showLevelBrowser(game?.level?.stage||selectedStage);
    else showDifficultyScreen();
  }
  function onBackground() {
    // NEVER call pauseGame here: switching apps must not open a dialog.
    if ($('gameScreen').hidden || !game || game.finishedAt) return;
    if (activePointerId !== null) release();
    clearHint();
    // Ordinary backgrounding is not a pause. The wall-clock timer stays running.
    persist();
  }
  function onForeground() {
    if ($('gameScreen').hidden || !game) { syncPauseLayer(); return; }
    if (backgroundSuspended && !explicitPause && !game.finishedAt && !timedOut&&!rankedGateActive&&!globalThis.GridPrepare.busy()) {
      backgroundSuspended = false;
      if (game.paused) core.resume(game);
      persist(); render(); requestAnimationFrame(resize);
      if(mode==='daily')rankedClock('resume');
    }
    if(!game.finishedAt&&!game.paused)render();
    syncPauseLayer();
  }
  function pointerCell(event) {
    const rect=canvas.getBoundingClientRect();
    const x=Math.floor((event.clientX-rect.left)/rect.width*size);
    const y=Math.floor((event.clientY-rect.top)/rect.height*size);
    return x>=0&&y>=0&&x<size&&y<size?{x,y}:null;
  }
  function advance(from,to) {
    const dx=to.x-from.x,dy=to.y-from.y,steps=Math.max(Math.abs(dx),Math.abs(dy))*5;
    let last=from;
    for(let i=1;i<=steps;i++) {
      const p={x:Math.round(from.x+dx*i/steps),y:Math.round(from.y+dy*i/steps)};
      if(core.eq(last,p))continue;
      if(core.adjacent(last,p) && core.move(game,p))logRank('move',p);
      else {
        const via={x:p.x,y:last.y};
        if(core.adjacent(last,via) && core.move(game,via))logRank('move',via);
        if(core.adjacent(via,p) && core.move(game,p))logRank('move',p);
      }
      last=p;
    }
  }
  // On iOS, a quick tap-and-hold can open the Safari text magnifier *before*
  // pointerdown. Cancelling the canvas touch default stops that browser gesture.
  // This is canvas-only, so page scrolling, buttons and swipe-back stay native.
  canvas.addEventListener('touchstart',event=>{
    if(event.touches?.[0]?.clientX<=28)return; // reserve left-edge Back
    if(event.cancelable)event.preventDefault();
  },{passive:false});
  canvas.addEventListener('pointerdown',event=>{
    if(event.pointerType==='touch'&&event.clientX<=28)return;
    event.preventDefault();
    if(mode==='level'&&remainingLevelMs()!==null&&remainingLevelMs()<=0){triggerTimeout();return;}
    if(!game||game.finishedAt||game.paused||rankedGateActive)return;
    if(activePointerId!==null){
      // Safari may never deliver pointerup if a call/notification interrupts.
      // Finish the abandoned gesture before accepting the new touch.
      release(null);
    }
    const p=pointerCell(event);
    incompleteDismissed=true; $('incomplete').hidden=true;
    if(!p||!core.begin(game,p))return;
    if(mode==='daily' && !rankedAttempt)rankEligible=false;
    logRank('begin',p);
    clearHint();event.preventDefault();activePointerId=event.pointerId;lastCell=p;
    try{canvas.setPointerCapture(event.pointerId);}catch(_){}
    render();
  });
  canvas.addEventListener('pointermove',event=>{
    if(mode==='level'&&remainingLevelMs()!==null&&remainingLevelMs()<=0){triggerTimeout();return;}
    if(activePointerId===event.pointerId)event.preventDefault();
    if(activePointerId!==event.pointerId||!game||!lastCell)return;
    const p=pointerCell(event);
    if(p&&!core.eq(p,lastCell)){advance(lastCell,p);lastCell=p;render();}
  });
  function release(event) {
    if(activePointerId===null||(event&&event.pointerId!==activePointerId))return;
    const p=event&&pointerCell(event);
    if(p&&lastCell&&!core.eq(p,lastCell))advance(lastCell,p);
    activePointerId=null;lastCell=null;
    const late=mode==='level'&&remainingLevelMs()!==null&&remainingLevelMs()<=0;
    core.end(game);
    if(late&&game.finishedAt){game.finishedAt=null;game.clockStartedAt=Date.now();}
    logRank('end');update();
    if(late&&!timedOut)triggerTimeout();
  }
  canvas.addEventListener('pointerup',release);
  canvas.addEventListener('pointercancel',()=>release(null));
  canvas.addEventListener('lostpointercapture',()=>release(null));
  // Release even if Safari/Chrome loses pointer capture or the gesture ends
  // outside the canvas. A new touch can then always refocus the board.
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',()=>release(null));
  window.addEventListener('blur',()=>{if(activePointerId!==null)release();});
  for(const ev of ['contextmenu','selectstart','dragstart']){
    canvas.addEventListener(ev,e=>e.preventDefault());
  }
  // Guard against Safari selecting nearby game captions or controls if a
  // long press escapes the canvas. Do not interfere with other app screens.
  document.addEventListener('selectstart',event=>{
    if(event.target?.closest?.('#gameScreen'))event.preventDefault();
  },true);
  document.addEventListener('contextmenu',event=>{
    if(event.target?.closest?.('#gameScreen'))event.preventDefault();
  },true);
  document.addEventListener('selectionchange',()=>{
    if($('gameScreen').hidden)return;
    const selection=window.getSelection?.();
    if(!selection?.rangeCount||selection.isCollapsed)return;
    const element=node=>node?.nodeType===1?node:node?.parentElement;
    const screen=$('gameScreen');
    if(screen.contains?.(element(selection.anchorNode)) ||
       screen.contains?.(element(selection.focusNode)))selection.removeAllRanges();
  });
  $('dailyStart').onclick=showDailyScreen;
  $('dotDailyBack').onclick=showDifficultyScreen;
  $('dotStatsToday').onclick=()=>globalThis.GridClubDailyJourney.statsBoard('dotTrails');
  $('dotDailyPlay').onclick=()=>start(dailySolved()?'practice':'daily');
  $('dotDailyRefresh').onclick=()=>{renderDailyPage();void refreshLeaderboard();};
  $('dotDailyCompleteStats').onclick=showStatsScreen;
  $('dotDailyCompleteNext').onclick=()=>globalThis.GridClubDailyJourney?.visitNext('dotTrails');
  $('dotDailyCompleteFree').onclick=showRandomScreen;
  $('dotDailyCompleteClose').onclick=dismissDailyCompleteDialog;
  $('dotDailyNextWin').onclick=$('dotDailyNext').onclick=()=>globalThis.GridClubDailyJourney?.visitNext('dotTrails');
  $('dotDailyHome').onclick=$('dotDailyCompleteHome').onclick=returnHome;
  $('levelsStart').onclick=()=>showLevelBrowser();
  $('randomStart').onclick=showRandomScreen;$('dotContinueLast').onclick=()=>{const n=lastFreeSize();if(n)start('free',n);};$('dotBoardEntry').onclick=()=>{showStatsScreen();$('dotStatsDailyBoard').scrollIntoView?.({block:'center'});};$('randomScreen').addEventListener('cancel',e=>{e.preventDefault();showDifficultyScreen();});
  $('randomBack').onclick=showDifficultyScreen;
  $('levelsBack').onclick=()=>selectedStage===null?showDifficultyScreen():showLevelBrowser();
  $('stageBack').onclick=()=>showLevelBrowser();
  $('exportLevels').onclick=async()=>{
    const backup=JSON.stringify(exportLevelBackup(),null,2);
    const name='GridClub-Levels-backup-'+today()+'.json';
    try{
      const file=new File([backup],name,{type:'application/json'});
      if(navigator.canShare?.({files:[file]})&&navigator.share){
        await navigator.share({title:'Grid Club Levels backup',files:[file]});
      }else{
        const url=URL.createObjectURL(file),a=document.createElement('a');
        a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(url),15000);
      }
      showLevelSaveStatus('Levels backup exported. Keep it somewhere safe.');
    }catch(e){
      if(e?.name!=='AbortError')showLevelSaveStatus('Could not export backup. Please try in Safari.',true);
    }
  };
  $('importLevels').onclick=()=>{$('importLevelsFile').click();};
  $('importLevelsFile').addEventListener('change',async event=>{
    const file=event.target.files?.[0];if(!file)return;
    event.target.value='';
    if(file.size>1024*1024){showLevelSaveStatus('Backup file is too large.',true);return;}
    try{
      const backup=JSON.parse(await file.text());
      if(!validLevelRecord(backup?.levelState)||backup?.format!=='gridclub-levels-backup-v1')throw new Error('Unexpected backup format');
      if(!confirm('Restore this Levels backup? This will replace this device’s existing Levels progress and credits. Daily and Random results will not be changed.'))return;
      if(!applyLevelBackup(backup))throw new Error('Could not save restored progress');
      renderLevelBrowser();
      showLevelSaveStatus('Levels backup restored successfully.');
    }catch(e){showLevelSaveStatus('That backup could not be restored. Existing data has been left unchanged.',true);}
  });
  $('winToLevels').onclick=()=>showLevelBrowser();
  $('timeUpRetry').onclick=retryLevel;
  $('timeUpBoost').onclick=buyExtraTime;
  $('timeUpBack').onclick=()=>showLevelBrowser(game?.level?.stage||selectedStage);
  $('extraTime').onclick=buyExtraTime;
  $('viewStats').onclick=showStatsScreen;
  $('statsBack').onclick=showDifficultyScreen;
  $('freeStart').onclick=showDifficultyScreen;
  $('chooseBack').onclick=returnHome;
  $('back').onclick=exitPuzzle;
  $('pauseButton').onclick=pauseGame;
  $('resumeButton').onclick=resumeGame;
  $('pauseBack').onclick=returnHome;
  $('numberToggle').onclick=()=>{
    showDotNumbers=!showDotNumbers;
    try { (globalThis.GridPlayerStorage||localStorage).setItem(DOT_NUMBERS_KEY,String(showDotNumbers)); } catch (_) {}
    updateDotNumbersButton();
    if (side) draw(); else requestAnimationFrame(resize);
  };
  updateDotNumbersButton();
  $('playPromptDismiss').onclick=hidePlayPrompt;
  $('playPromptAction').onclick=()=>{hidePlayPrompt();showRandomScreen();};
  $('help').onclick=()=>alert('Connect matching dots. Fill every playable square without crossing paths. ■ squares are blocked. Lift your finger and resume a path later, or tap a dot to clear it. 123 shows matching numbers.'+(mode==='level'?' In timed levels, Retry forfeits the puzzle’s first-attempt credits.':''));
  $('undo').onclick=()=>{if(game?.paused)return;clearHint();if(game?.undo.length){core.undo(game);logRank('undo');}update();};
  $('hint').onclick=async()=>{
    if(creditPending||!game||game.paused||game.finishedAt)return;
    clearHint();
    const suggested=core.hint(game);
    $('hintStatus').hidden=false;
    if(!suggested){$('hintStatus').textContent='No hint fits your existing lines. Try adjusting a connection first.';return;}
    if(mode==='level'){
      const p=loadLevelState();
      if(!(serverWallet()?await payDot(5,'hint',game.hints):levelCore.spend(p,5,'hint',game.attemptId))){game.hints--; $('hintStatus').textContent='Not enough credits (5 ◉ needed)';return;}
      if(!serverWallet()&&!saveLevelState(p)){game.hints--;return;}
    }
    logRank('hint');hintPreview=suggested;hintUntil=Date.now()+9000;
    $('hintStatus').textContent=suggested.reroute ? 'All pairs are connected, but some squares are empty. This highlighted route suggests a connection to rethink; you may need to adjust neighbouring paths.' : 'A short section of one possible solution is highlighted for 9 seconds. Your lines were not changed.';
    update();
  };
  $('reset').onclick=()=>{if(!game||game.paused)return;clearHint();core.reset(game);logRank('reset');update();};
  $('new').onclick=()=>{if(game && !game.finishedAt && core.filled(game)>0 && !confirm('Start a fresh puzzle? Your current unfinished puzzle will be replaced.'))return;newGame();};
  $('next').onclick=()=>mode==='daily'||mode==='practice'?showDailyScreen():mode==='level'?(levelId<75?startLevel(levelId+1):showLevelBrowser()):newGame();
  $('resultStatsLink').onclick=()=>mode==='daily'?showDailyScreen():showStatsScreen();
  // Easier/Harder choose adjacent difficulties and preserve any unfinished
  // puzzle already saved at the destination size.
  $('winToRandom').onclick=showDifficultyScreen;
  $('winEasier').onclick=()=>{ if(mode==='free' && size>5) start('free',size-2); };
  $('winHarder').onclick=()=>{ if(mode==='free' && size<11) start('free',size+2); };
  $('returnWinHome').onclick=returnHome;
  document.querySelectorAll('[data-size]').forEach(button=>button.onclick=()=>{const n=Number(button.dataset.size),saved=savedGame('free',n);if(saved&&!saved.finishedAt&&(Object.keys(saved.paths).length||core.elapsed(saved)>3000)&&!confirm('Replace your unfinished '+labels[n]+' puzzle?'))return;start('free',n,true);});
  $('share').onclick=async()=>{
    const text=`🧩 Griddi · Dot Trails\n${mode==='daily'?`Daily challenge ${today()}`:mode==='level'?`Level ${game.level.stage} puzzle ${game.level.step}`:`${label()} (${size}×${size})`} solved in ${game.moves} moves and ${fmtSeconds(core.elapsed(game))}${game.hints?' · Assisted':''}.`;
    try {if(navigator.share)await navigator.share({text});else if(navigator.clipboard){await navigator.clipboard.writeText(text);alert('Result copied!');}else prompt('Copy your result:',text);}catch(_){}
  };
  // Consistent left-edge swipe navigation on every Dot Trails screen.
  // Swipe recognition runs in capture phase so buttons and cards do not
  // absorb the gesture. A narrow 28px board-edge strip is reserved for Back;
  // normal touches elsewhere on the canvas still draw paths.
  function gestureBack(){
    if(!$('dotDailyCompleteLayer').hidden){dismissDailyCompleteDialog();return;}
    if(!$('pauseLayer').hidden||!$('timeUpLayer').hidden)return;
    if(!$('gameScreen').hidden){exitPuzzle();return;}
    if(!$('statsScreen').hidden){showDifficultyScreen();return;}
    if(!$('dotDailyScreen').hidden){showDifficultyScreen();return;}
    if(!$('randomScreen').hidden){showDifficultyScreen();return;}
    if(!$('levelsScreen').hidden){
      if(selectedStage===null)showDifficultyScreen();else showLevelBrowser();
      return;
    }
    if(!$('difficultyScreen').hidden)returnHome();
  }
  document.addEventListener('griddi-daily-rollover',()=>{expireLocalSubmissions();updateHome();if(!$('dotDailyScreen').hidden){renderDailyPage();void refreshLeaderboard();}});
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) onBackground(); else onForeground();
  });
  window.addEventListener('pagehide',onBackground);
  window.addEventListener('pageshow',()=>{onForeground();expireLocalSubmissions();retryPendingDaily();});
  window.addEventListener('focus', () => { if (!document.hidden){onForeground();retryPendingDaily();} });
  window.addEventListener('resize',resize);
  window.addEventListener('offline',()=>{$('connectivity').textContent='Offline mode · progress saved locally';$('connectivity').hidden=false;});
  window.addEventListener('online',()=>{$('connectivity').hidden=true;retryPendingDaily();refreshLeaderboard();});
  if(!navigator.onLine){$('connectivity').textContent='Offline mode · progress saved locally';$('connectivity').hidden=false;}
  void recoverLevelMirror();
  try{void navigator.storage?.persist?.().catch(()=>{});}catch(_){}
  expireLocalSubmissions();
  updateHome();
  retryPendingDaily();
  setInterval(()=>{
    if(game&&!$('gameScreen').hidden){render();if(!game.paused&&!game.finishedAt)persist();}
    if(!document.hidden && !($('statsScreen').hidden))renderStatsPage();
  },1000);
  globalThis.GridDotTrailsApp={openDaily:showDailyScreen,home:returnHome,back:gestureBack};
})();
