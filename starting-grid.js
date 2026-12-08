/* Starting Grid: rendering, input and prototype entry adapter. */
(async function app(root,doc){
  'use strict';
  const Catalog=root.StartingGridEngine,server=root.GridArcadeWalletSession,C=server||root.GridClubCredits.prototypeArcade;
  const T=server||root.GridClubCredits.arcadeTime,learn=root.location.hash==='#learn';
  const MIN_TIME=60000,makeOwner=()=>root.crypto.randomUUID?root.crypto.randomUUID():Array.from(root.crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5');
  let owner=null,leaseEnding=null;
  const minimumNotice='You need at least 1 minute of Arcade Time to start a new game.';
  const leaseUnavailable='Arcade Time is available, but the connection is not ready. Please try again.';
  function releaseGame(){const id=owner;owner=null;if(!learn&&id){const task=Promise.resolve(T.stop(id)).catch(()=>false);leaseEnding=task;void task.then(()=>{if(leaseEnding===task){leaseEnding=null;if(!doc.hidden&&!root.GridAccountBetaLocked&&!active())quote();}});}}
  let E=Catalog.createRaceFor('beginner','club'), trackId='beginner', carId='club', buying=false;
  const key=(t,c,rules=Catalog.rulesFor(c,t))=>'griddi-starting-grid-best-'+rules+(t==='beginner'&&c==='club'?'':':'+t+':'+c);
  const raceKey=(t,c,rules=Catalog.rulesFor(c,t))=>key(t,c,rules)+':race:'+Catalog.raceLaps[t];
  const $=id=>doc.getElementById(id), canvas=$('track'), surface=$('trackSurface'), ctx=canvas.getContext('2d');
  if(!ctx){$('status').textContent='Your browser cannot draw this game.';return;}
  let best=null,s=null,mode='menu',raf=0,previous=0,acc=0,countdown=0,starting=false,flagUntil=0,qualification='',lastRace=null;
  let lapBest=null,lapReference=null,lapReferenceIndex=-1,garageSignature='';
  const held=new Map();let abandonHold=null;let playMode='solo',panel='home',savedSelection=null,garageReturn=null;

  const H=root.GridHead2Head, hClient=root.GridAccountBetaClient;
  let hReady=false,hLoading=false,hChoice={mode:'random'},hAttempt=null,hRecorder=null,hGhostEngine=null,hPending=false,hEpoch=0,hHistory=[],hHistoryEpoch=0,hConfirmed=false,hSelectionLabel='';
  const hConfig=()=>({circuit:trackId,car:carId,rules:E.RULES,crossCar:true});
  async function hApi(action,args={}){
    if(!server||!H||!hClient||root.GridAccountBetaLocked)throw Error('Sign in to play Head2Head.');
    const {data:{session},error:sessionError}=await hClient.auth.getSession();
    const who=root.GridAccountPinnedPlayer;
    if(sessionError||!session||session.user.id!==who||session.user.is_anonymous)throw Error('Sign in to play Head2Head.');
    let timer;
    const controller=new AbortController();
    const {data,error}=await Promise.race([hClient.functions.invoke('starting-grid-head2head',{body:{action,expectedPlayer:who,...args},signal:controller.signal}),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('Head2Head connection timed out.'));},8000);})]).finally(()=>clearTimeout(timer));
    if(root.GridAccountBetaLocked||who!==root.GridAccountPinnedPlayer)throw Error('Account changed.');
    if(error){let reason;try{reason=(await error.context?.json())?.error;}catch(_){}throw Error(reason||'Head2Head temporarily unavailable.');}
    if(!data?.ok)throw Error(data?.error||'Head2Head temporarily unavailable.');
    return data.data;
  }
  function hText(id,text){$(id).textContent=text;}
  function hSelectionPaint(){
    $('h2hRandom').setAttribute('aria-pressed',String(hConfirmed&&hChoice.mode==='random'));
    for(const b of $('h2hFriends').querySelectorAll('button[data-opponent]'))b.setAttribute('aria-pressed',String(hConfirmed&&hChoice.mode==='friend'&&hChoice.opponent===b.dataset.opponent));
    const showOpponent=playMode==='head';
    $('raceNowOpponent').hidden=!showOpponent;
    hText('raceNowOpponent',showOpponent?(hConfirmed?hSelectionLabel:'Select opponent'):'');
    $('raceNow').classList.toggle('h2h-two-line',showOpponent);
    const button=$('raceNow');button.classList.toggle('h2h-ready',playMode==='head'&&hConfirmed&&!button.disabled);
  }
  function hChoose(choice,label){hChoice=choice;hConfirmed=true;hSelectionLabel=label;const b=$('raceNow');b.classList.remove('h2h-ready');void b.offsetWidth;quote();}
  function hHistoryPaint(){
    const list=$('h2hHistory');list.replaceChildren();
    const wins=hHistory.filter(x=>x.score_ms<x.opponent_score_ms).length,losses=hHistory.filter(x=>x.score_ms>x.opponent_score_ms).length;
    hText('h2hSummary',hHistory.length?wins+' wins · '+losses+' losses · '+(hHistory.length-wins-losses)+' ties (latest '+hHistory.length+')':'No Head2Head races yet.');
    hText('h2hStatsLabel','Head2Head stats'+(hHistory.length?' · '+hHistory.length+' races':''));
    for(const r of hHistory){
      const row=doc.createElement('div'),circuit=doc.createElement('p'),spec=doc.createElement('dl'),b=doc.createElement('button');
      row.className='h2hResult';circuit.className='h2hResultCircuit';spec.className='carSpecs h2hResultSpecs';
      circuit.textContent=Catalog.circuits.find(t=>t.id===r.circuit)?.name||r.circuit;
      const delta=r.score_ms-r.opponent_score_ms,outcome=delta<0?'Won':delta>0?'Lost':'Tied';
      const ownCar=Catalog.cars.find(c=>c.id===r.car)?.name||r.car,otherId=r.opponent_car||r.car,otherCar=Catalog.cars.find(c=>c.id===otherId)?.name||otherId;
      const cell=(name,value,extra='',className='')=>{
        const tile=doc.createElement('div'),label=doc.createElement('dt'),detail=doc.createElement('dd');
        tile.className='h2hResultCell '+className;label.textContent=name;detail.textContent=value;tile.append(label,detail);
        if(extra){const sub=doc.createElement('small');sub.textContent=extra;tile.append(sub);}
        spec.append(tile);return tile;
      };
      cell('Result',outcome,'','h2hOutcome h2h'+outcome);
      cell('Opponent',r.username,fmt(r.opponent_score_ms));
      cell('Time',fmt(r.score_ms),(delta<0?'−':delta>0?'+':'')+fmt(Math.abs(delta)), 'h2hTime h2h'+outcome);
      cell('Car',ownCar,otherId!==r.car?'Opponent: '+otherCar:'Both players');
      b.type='button';b.textContent='Race again ›';b.disabled=!unlocked(r.circuit)||!C.ownsCar(r.car)||!Catalog.compatibleRules(r.car,r.circuit).includes(r.rules);
      b.onclick=()=>hSelectRematch(r);row.append(circuit,spec,b);list.append(row);
    }
  }
  function hSelectRematch(r){
    if(busy()||hPending)return;
    if(!unlocked(r.circuit)||!C.ownsCar(r.car)||!Catalog.compatibleRules(r.car,r.circuit).includes(r.rules))return;
    trackId=r.circuit;carId=r.car;syncSelection();hPaintSelection();hChoose({mode:'rematch',rematch:r.id},r.username);void hLoadFriends();
  }
  function hPaintSelection(){
    const tr=$('h2hCircuit'),ca=$('h2hCar');tr.replaceChildren();ca.replaceChildren();
    for(const t of Catalog.circuits)option(tr,t.id,t.name,!unlocked(t.id));
    for(const c of Catalog.cars)if(C.ownsCar(c.id))option(ca,c.id,c.name);
    tr.value=trackId;ca.value=carId;
  }
  async function hLoadFriends(){
    const epoch=++hEpoch, list=$('h2hFriends');list.replaceChildren();
    if(!hReady)return;
    hLoading=true;quote();hText('h2hStatus','Finding eligible friends…');
    try{
      const friends=await hApi('friends',hConfig());if(epoch!==hEpoch)return;
      for(const f of friends){
        const b=doc.createElement('button');b.type='button';b.disabled=!f.eligible;
        b.dataset.opponent=f.player_id;
        const name=doc.createElement('span');name.className='h2hFriendName';name.textContent=f.username;b.append(name);
        if(!f.eligible){const note=doc.createElement('span');note.className='h2hFriendStatus';note.textContent='Needs to complete this circuit first.';b.append(note);}
        b.onclick=()=>{if(f.eligible)hChoose({mode:'friend',opponent:f.player_id,opponentCar:f.car},f.username);};
        list.append(b);
      }
      if(hChoice.mode==='friend'&&!friends.some(f=>f.player_id===hChoice.opponent&&f.eligible))hReset();
      hText('h2hStatus',friends.length?'':'No friends yet. Add friends in My Griddi.');
    }catch(err){if(epoch===hEpoch)hText('h2hStatus',err.message);}
    finally{if(epoch===hEpoch){hLoading=false;quote();}}
  }
  async function hOpen(){
    hPaintSelection();hLoading=true;quote();hText('h2hStatus','Loading Head2Head…');
    try{await hRefreshHistory();hReady=true;hLoading=false;await hLoadFriends();}
    catch(err){hReady=false;hText('h2hStatus',err.message);}
    finally{hLoading=false;quote();}
  }
  async function hRefreshHistory(){
    const epoch=++hHistoryEpoch;
    try{const rows=await hApi('history');if(epoch!==hHistoryEpoch)return;hHistory=rows;hHistoryPaint();}
    catch(err){if(epoch===hHistoryEpoch){hText('h2hSummary',hHistory.length?'Showing saved history. Refresh failed: '+err.message:'Unable to load Head2Head stats: '+err.message);}throw err;}
  }
  async function hWarm(){try{await hRefreshHistory();hReady=true;}catch(_){hReady=false;}}
  function hReset(){hChoice={mode:'random'};hConfirmed=false;hSelectionLabel='';hSelectionPaint();}
  function hOnChange(){if(busy())return;trackId=$('h2hCircuit').value;carId=$('h2hCar').value;syncSelection();hReset();void hLoadFriends();quote();}
  function hSave(attempt,record){
    if(!attempt||!record)return;
    hPending=true;quote();const last=lastRace,config=hConfig(),commands=record.commands();
    if(attempt.opponent_id){hText('h2hFinish','Verifying Head2Head result…');$('h2hFinish').hidden=false;}
    void hApi('finish',{...config,id:attempt.id,commands}).then(r=>{
      if(lastRace!==last)return;
      if(attempt.opponent_id){
        const outcome=r.score_ms<r.opponent_score_ms?'You won!':r.score_ms>r.opponent_score_ms?'You lost':'It’s a tie!';
        const difference=Math.abs(r.score_ms-r.opponent_score_ms);
        hText('raceFinishTitle',outcome);
        const ownCar=Catalog.cars.find(c=>c.id===config.car)?.name||config.car,otherId=attempt.opponent_car||attempt.ghost?.race?.carId||config.car,otherCar=Catalog.cars.find(c=>c.id===otherId)?.name||otherId;
        hText('h2hFinish','You ('+ownCar+') '+fmt(r.score_ms)+' · '+attempt.username+' ('+otherCar+') '+fmt(r.opponent_score_ms)+(difference?' · '+fmt(difference)+(r.score_ms<r.opponent_score_ms?' ahead':' behind'):'') );
        last.head2head={id:r.id,outcome,username:attempt.username,score:r.score_ms,opponentScore:r.opponent_score_ms,car:config.car,opponentCar:otherId};
        hText('raceAgain','Race again ›');
        hChoose({mode:'rematch',rematch:r.id},attempt.username);
      }
      void hRefreshHistory().catch(()=>{});
    }).catch(err=>{if(lastRace===last){hText('h2hFinish','Online race not saved: '+err.message);$('h2hFinish').hidden=false;}})
    .finally(()=>{releaseGame();hPending=false;quote();});
  }

  const selectionKey='griddi-starting-grid-selection-v1';
  const storage=()=>root.GridPlayerStorage||localStorage;
  const circuitChoices=()=>learn?Catalog.circuits.filter(t=>t.id==='beginner'):Catalog.circuits;
  const carChoices=()=>learn?Catalog.cars.filter(c=>c.id==='club'):panel==='garage'?Catalog.cars:Catalog.cars.filter(c=>C.ownsCar(c.id));
  const busy=()=>starting||buying||active()||mode==='postrace';
  function message(text){if(panel==='home')$('status').textContent=text;else $('setupStatus').textContent=text;}
  const active=()=>mode==='race'||mode==='countdown'||mode==='finish';
  function renderPlayMode(){
    const racing=active()||mode==='postrace',solo=playMode==='solo',friends=playMode==='friends',head=playMode==='head';
    $('sgBottomDock').hidden=racing;$('sgBottomDock').inert=racing;
    $('playModes').hidden=racing||learn;$('playModes').inert=racing||learn;
    doc.body.classList.toggle('sg-head2head',head&&!learn);
    doc.body.classList.toggle('sg-learn',learn);
    doc.body.classList.toggle('sg-garage-home',solo&&!learn);
    doc.documentElement?.classList.toggle('sg-learn',learn);
    $('sgHomeLogo').hidden=learn;$('homeGarage').hidden=learn;$('myStats').hidden=learn;$('normalHowToPlay').hidden=learn;$('practiceInstructions').hidden=!learn;
    const practiceResults=learn&&mode==='result'&&!!lastRace?.completed;
    doc.body.classList.toggle('sg-practice-results',practiceResults);
    $('practiceRaceNow').hidden=!practiceResults||racing;
    $('raceNowLabel').textContent=learn?(practiceResults?'Practise again':'Practise Now'):'Race Now';
    $('raceNowFlag').hidden=practiceResults;
    $('raceAgain').textContent=learn?'Practise again':lastRace?.abandoned?'Restart race 🏁':lastRace?.head2head?'Race again ›':'Play same race again ›';
    $('viewResults').textContent=lastRace?.abandoned?'Back to Starting Grid ›':'View results ›';
    $('abandonRace').hidden=!(mode==='race'||mode==='countdown');
    $('justPlayMode').setAttribute('aria-pressed',String(solo));$('headToHeadMode').setAttribute('aria-pressed',String(head));$('friendsMode').setAttribute('aria-pressed',String(friends));
    $('menu').hidden=racing||!solo;$('menu').inert=racing||!solo;
    $('friendsScreen').hidden=racing||!friends;$('friendsScreen').inert=racing||!friends;
    $('headToHeadScreen').hidden=racing||!head;$('headToHeadScreen').inert=racing||!head;
    $('status').hidden=!racing&&!solo;
  }
  function setPlayMode(next){if(learn||panel!=='home'||busy()||hPending)return;playMode=next;renderPlayMode();quote();if(next==='head'){if(!lastRace?.head2head||!hConfirmed||hChoice.mode!=='rematch')hReset();void hOpen();}}
  function setRaceUI(on){
    if(on&&doc.activeElement&&typeof doc.activeElement.blur==='function')doc.activeElement.blur();
    if(on)root.getSelection?.()?.removeAllRanges();
    doc.body.classList.toggle('sg-racing',on);
    doc.body.classList.toggle('sg-setup',!on);
    $('raceBests').hidden=!on;
    if(!on){cancelAbandon();flagUntil=0;showSignal(null);$('raceMiniMap').hidden=true;}
    $('raceHeader').hidden=on;
    renderPlayMode();
    $('controls').hidden=!on;
  }
  function showSignal(phase){
    const layer=$('startSignal'),number=$('signalNumber'),flag=$('startFlag');
    layer.hidden=phase===null;
    layer.classList.toggle('opaque',false);
    const wave=phase==='go'||phase==='finish';
    layer.classList.toggle('flag-phase',wave);
    layer.classList.toggle('go-phase',phase==='go');
    layer.classList.toggle('finish-phase',phase==='finish');
    number.hidden=typeof phase!=='number';
    number.textContent=typeof phase==='number'?String(phase):'';
    flag.hidden=!wave;const text=$('flagText');text.hidden=!wave;text.textContent=phase==='go'?'GO':phase==='finish'?'FINISH':'';
  }
  // Prevent WebKit long-press selection/callouts, scrolling, accidental navigation
  // and activation of anything except the two steering controls while racing.
  for(const type of ['contextmenu','selectstart','dragstart','touchmove']){
    doc.addEventListener(type,ev=>{if(active()&&ev.cancelable)ev.preventDefault();},{capture:true,passive:false});
  }
  doc.addEventListener('click',ev=>{if(active()&&!ev.target.closest?.('#brake,#accelerate')){ev.preventDefault();ev.stopImmediatePropagation();}},true);
  doc.addEventListener('gesturestart',ev=>{if(active()&&ev.cancelable)ev.preventDefault();},{capture:true,passive:false});
  function readBest(t=trackId,c=carId){let best=null;for(const rules of Catalog.compatibleRules(c,t))try{const b=JSON.parse((globalThis.GridPlayerStorage||localStorage).getItem(key(t,c,rules))||'null');if(Catalog.createFor(t,c,1,rules).validBest(b)&&(!best||b.score<best.score))best=b;}catch(_){}return best;}
  function readRace(t=trackId,c=carId){
    const e=Catalog.createRaceFor(t,c);
    let best=null;for(const rules of Catalog.compatibleRules(c,t))try{const b=JSON.parse((globalThis.GridPlayerStorage||localStorage).getItem(raceKey(t,c,rules))||'null');if(Catalog.createRaceFor(t,c,rules).validRace(b)&&(!best||b.score<best.score))best=b;}catch(_){}
    if(e.laps===1){const b=readBest(t,c);if(b&&(!best||b.score<best.score))return {rules:b.rules,circuitId:t,carId:c,laps:1,raw:b.raw,bumps:b.bumps,score:b.score,splits:[{raw:b.raw,bumps:b.bumps,score:b.score}]};}
    return best;
  }
  function unlocked(t){return learn?t==='beginner':qualifiedCircuit(t);}
  const qualificationMigrationKey='griddi-starting-grid-qualifying-v2';
  const oldTargets=[20000,26000,29000,46000,55000,49000,47000,53000,48000];
  function meetsTarget(circuit,target=circuit.qualify){return target!=null&&Catalog.cars.some(c=>{const b=readBest(circuit.id,c.id);return b&&b.score<=target;});}
  function existingUnlocks(){
    try{
      const raw=storage().getItem(qualificationMigrationKey);
      if(raw!==null){const n=JSON.parse(raw);return Number.isInteger(n)&&n>=0&&n<Catalog.circuits.length?n:0;}
    }catch(_){}
    let n=0;
    while(n<oldTargets.length&&meetsTarget(Catalog.circuits[n],oldTargets[n]))n++;
    try{storage().setItem(qualificationMigrationKey,JSON.stringify(n));}catch(_){}
    return n;
  }
  const grandfathered=existingUnlocks();
  function qualifiedCircuit(t){const i=Catalog.circuits.findIndex(x=>x.id===t);if(i<0)return false;for(let j=grandfathered;j<i;j++){if(!meetsTarget(Catalog.circuits[j]))return false;}return true;}
  function option(select,value,label,disabled=false){const o=doc.createElement('option');o.value=value;o.textContent=label;o.disabled=disabled;select.append(o);}
  function loadSelection(){if(learn)return;try{const v=JSON.parse(storage().getItem(selectionKey)||'null');if(v&&unlocked(v.track)&&Catalog.cars.some(c=>c.id===v.car&&C.ownsCar(c.id))){trackId=v.track;carId=v.car;E=Catalog.createRaceFor(trackId,carId);}}catch(_){}}
  function saveSelection(){if(learn)return;try{storage().setItem(selectionKey,JSON.stringify({track:trackId,car:carId}));}catch(_){}}
  function syncSelection(){E=Catalog.createRaceFor(trackId,carId);best=readBest();}
  function refreshPanel(){
    const garage=panel==='garage',circuit=panel==='circuit';
    $('setupAdvance').hidden=garage||panel==='home';$('chooseCar').hidden=!circuit;$('start').hidden=panel!=='car';
    $('setupTitle').textContent=garage?'Garage':circuit?'Choose circuit':'Choose car';
    $('circuitPanel').hidden=!circuit;$('carPanel').hidden=circuit||panel==='home';$('raceCarDetails').hidden=garage||panel!=='car';
    $('setupBack').hidden=panel==='home'||circuit||(garage&&!garageReturn);
    $('setupClose').disabled=$('setupBack').disabled=busy();
    $('garageOwned').hidden=!garage||!C.ownsCar(carId);
  }
  function openPanel(next,requestedCar=null){
    if(busy()||playMode!=='solo'||learn)return;
    if(panel==='home'){savedSelection={track:trackId,car:carId};garageReturn=null;}
    if(next==='garage'&&panel==='car'){garageReturn={track:trackId,car:carId};}
    if(next==='garage'&&Catalog.cars.some(c=>c.id===requestedCar))carId=requestedCar;
    panel=next;syncSelection();$('setupStatus').textContent='';refreshPanel();quote();
    const dialog=$('setupDialog');if(!dialog.open)dialog.showModal();
    $('setupTitle').focus?.({preventScroll:true});
    dialog.scrollTop=0;$('setupScroll').scrollTop=0;
  }
  function closePanel(commit=false){
    if(panel==='home')return;
    if(!commit&&savedSelection){trackId=savedSelection.track;carId=savedSelection.car;syncSelection();}
    panel='home';savedSelection=null;garageReturn=null;$('setupStatus').textContent='';
    if($('setupDialog').open)$('setupDialog').close();refreshPanel();
  }
  function backPanel(){if(busy())return;if(panel==='car'){openPanel('circuit');return;}if(panel==='garage'&&garageReturn){trackId=garageReturn.track;carId=garageReturn.car;garageReturn=null;openPanel('car');return;}closePanel();quote();}
  function refreshCatalog(){
    for(const [kind,items,id] of [['circuit',circuitChoices(),trackId],['car',carChoices(),carId]]){
      const i=items.findIndex(x=>x.id===id),blocked=busy();
      $(kind+'Name').textContent=(items[i]||Catalog.cars.find(c=>c.id===id)).name;
      $(kind+'Prev').disabled=blocked||i<=0;$(kind+'Next').disabled=blocked||i<0||i===items.length-1;
      const dots=$(kind+'Dots');dots.replaceChildren();
      for(let j=0;j<items.length;j++){const dot=doc.createElement('span');dot.classList.toggle('selected',i===j);dots.append(dot);}
    }
    const i=Catalog.circuits.findIndex(x=>x.id===trackId),prior=Catalog.circuits[i-1];
    const qualified=unlocked(trackId);
    $('circuitAvailability').hidden=qualified;
    $('circuitAvailability').textContent=qualified?'':'🔒 Qualify on '+prior.name.replace(/ Circuit$/i,'')+' · '+fmt(prior.qualify);
    $('circuitLaps').textContent=String(E.laps);
    $('qualifyingRow').hidden=E.circuit.qualify==null;
    $('circuitQualifying').textContent=E.circuit.qualify==null?'':fmt(E.circuit.qualify);
    $('carInfo').textContent=E.vehicle.description;
    $('carSpeed').textContent=E.gears[E.maxGear-1];
    $('carGears').textContent=E.maxGear;
    $('carSteering').textContent=E.vehicle.turn.toFixed(2);
    const owned=C.ownsCar(carId);
    $('buyCar').hidden=panel!=='garage'||owned;$('buyCar').disabled=busy()||C.quote('starting-grid').balance<E.vehicle.price;
    $('garageOwned').hidden=panel!=='garage'||!owned;
    $('chooseCar').disabled=busy()||!qualified;
    const lapBests=Catalog.cars.map(c=>readBest(trackId,c.id)).filter(Boolean),raceBests=Catalog.cars.map(c=>readRace(trackId,c.id)).filter(Boolean);
    const targetMet=E.circuit.qualify!=null&&lapBests.some(b=>b.score<=E.circuit.qualify);
    $('qualifyingRow').classList.toggle('targetMet',targetMet);
    $('qualifyingRow').setAttribute('aria-label',E.circuit.qualify==null?'Qualifying lap time':`Qualifying lap time ${fmt(E.circuit.qualify)}${targetMet?' — achieved':' — not yet achieved'}`);
    $('circuitBest').textContent=lapBests.length?fmt(Math.min(...lapBests.map(b=>b.score))):'Not set';
    $('circuitRace').textContent=raceBests.length?fmt(Math.min(...raceBests.map(b=>b.score))):'Not set';
    $('buyCar').textContent='Unlock · ◉ '+E.vehicle.price;
    $('selection').textContent=E.circuit.name+' · '+E.vehicle.name;
    drawPreview();drawCarPreview();
    renderBoard();
  }
  let scene=null,sceneId=null,bridgeDeck=null;
  function buildScene(){
    if(scene&&sceneId===E.circuit.id)return scene;
    const c=doc.createElement('canvas');const resolution=Math.min(2,1800/Math.max(E.W,E.H));c.width=Math.ceil(E.W*resolution);c.height=Math.ceil(E.H*resolution);
    const p=c.getContext('2d');p.setTransform(c.width/E.W,0,0,c.height/E.H,0,0);
    const id=E.circuit.id,W=E.W,H=E.H;
    const colors={beginner:['#315d40','#446e48'],coastal:['#568449','#6a9854'],'river-run':['#477a4e','#598b5c'],'desert-ride':['#b78a53','#c99d61'],alpine:['#53675b','#687b65'],'city-streets':['#606b75','#74818a'],'grand-prix':['#367348','#468553'],harbour:['#476a70','#6e9196'],'loop-under':['#626d51','#7d8965'],volcano:['#42363b','#69504b']};
    const [ground,accent]=colors[id];
    const circle=(x,y,r,color)=>{p.fillStyle=color;p.beginPath();p.arc(x,y,r,0,Math.PI*2);p.fill();};
    const line=(pts,color,width)=>{p.beginPath();pts.forEach((v,i)=>i?p.lineTo(v[0],v[1]):p.moveTo(v[0],v[1]));p.strokeStyle=color;p.lineWidth=width;p.lineCap='round';p.lineJoin='round';p.stroke();};
    const box=(x,y,w,h,color)=>{p.fillStyle=color;p.fillRect(x,y,w,h);};
    let seed=12345+id.length*735;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    box(0,0,W,H,ground);
    // Low-contrast texture stays subordinate to the race surface.
    for(let i=0;i<180;i++){const x=random()*W,y=random()*H;circle(x,y,1+random()*3,accent);}
    if(id==='coastal'){
      // East-facing beach and sea; sand meets the edge of the circuit.
      for(const [offset,color] of [[-31,'#e5ce95'],[-8,'#b0d6bd'],[0,'#4fadc5']]){
        p.fillStyle=color;p.beginPath();p.moveTo(W,0);for(let y=0;y<=H;y+=6)p.lineTo(W-48+offset+8*Math.sin(y/56),y);p.lineTo(W,H);p.closePath();p.fill();
      }
      for(let y=18;y<H;y+=39)line([[W-25,y],[W-11,y+2]],'#b9e5e9',1.8);
      for(let y=135;y<H-70;y+=95){const x=W-65+6*Math.sin(y/56);circle(x,y,5,'#d96e52');line([[x-5,y],[x+5,y]],'#f1e4cb',1);}
    }
    if(id==='river-run'){
      const river=[];for(let x=-20;x<=W+20;x+=6)river.push([x,325+9*Math.sin((x-95)*Math.PI/140)]);
      line(river,'#99b697',76);line(river,'#366c83',63);line(river,'#63aaba',49);
      for(let x=10;x<W;x+=32)line([[x,325+9*Math.sin((x-95)*Math.PI/140)-11],[x+12,325+9*Math.sin((x+12-95)*Math.PI/140)-11]],'#a6d4d5',1.5);
    }
    if(id==='desert-ride'){
      for(let j=0;j<11;j++){const y=35+j*57;line([[0,y],[W*.23,y+15],[W*.46,y-6]],'#d5b47d',3);}
    }
    if(id==='alpine'){
      for(let i=0;i<12;i++){const x=i%2?W-26:26,y=32+i*(H-60)/12;p.fillStyle='#9aa49e';p.beginPath();p.moveTo(x-22,y+29);p.lineTo(x+4,y-29);p.lineTo(x+23,y+29);p.closePath();p.fill();p.fillStyle='#d3dedb';p.beginPath();p.moveTo(x-5,y-8);p.lineTo(x+4,y-29);p.lineTo(x+13,y-7);p.closePath();p.fill();}
    }
    if(id==='city-streets'){
      for(let x=32;x<W-32;x+=66)for(let y=32;y<H-32;y+=78){
        if(E.nearest(x,y).d<E.HALF+43)continue;
        box(x-22,y-25,49,55,'#45515d');box(x-24,y-28,45,48,['#9ba9b0','#b1a79b','#738e9e'][Math.floor(random()*3)]);
        box(x-19,y-23,35,8,'#546674');for(let k=0;k<3;k++)box(x-17+k*12,y-3,7,7,'#e0c88b');
      }
    }else if(id==='grand-prix'){
      for(const [x,y,w,h] of [[210,27,155,35],[215,H-60,150,36],[238,145,100,42]]){
        box(x,y,w,h,'#36434c');box(x+3,y+3,w-6,h-6,'#b4bfc4');
        for(let k=0;k<5;k++)box(x+7,y+5+k*5,w-14,2,k%2?'#57758c':'#dfe6e6');
      }
      box(226,204,120,29,'#394953');box(230,207,112,23,'#a0adb4');
    }
    if(id==='harbour'){
      box(0,H*.74,W,H*.26,'#36738a');for(let x=20;x<W;x+=45)line([[x,H*.87],[x+18,H*.87-3]],'#76abb9',2);
      for(let x=40;x<W-60;x+=75)for(let y=45;y<H*.7;y+=80)if(E.nearest(x,y).d>E.HALF+43){box(x-26,y-14,54,28,'#304650');box(x-25,y-16,50,24,['#bd7854','#577f9e','#c2a969'][Math.floor(random()*3)]);for(let k=0;k<5;k++)line([[x-22+k*9,y-14],[x-22+k*9,y+6]],'#ffffff30',1);}
    }
    if(id==='volcano'){
      for(let i=0;i<15;i++){const x=random()*W,y=random()*H;if(E.nearest(x,y).d>E.HALF+45){circle(x,y,24,'#322a30');circle(x-3,y-3,17,'#9d443a');circle(x-5,y-4,9,'#ef9448');}}
    }
    if(id==='loop-under'){for(let x=40;x<W;x+=90)for(let y=40;y<H;y+=90)if(E.nearest(x,y).d>E.HALF+35){box(x-19,y-12,38,24,'#a89b75');box(x-16,y-9,32,18,'#524f42');}}
    // Seeded props are excluded from road and bridge zones.
    for(let i=0;i<130;i++){const x=12+random()*(W-24),y=12+random()*(H-24),r=5+random()*8;
      if(E.nearest(x,y).d<E.HALF+r+10||id==='coastal'&&x>W-83||id==='river-run'&&Math.abs(y-325)<47||id==='city-streets'||id==='harbour'||id==='volcano'||id==='loop-under'||id==='grand-prix'&&random()>.35)continue;
      if(id==='desert-ride'){circle(x+2,y+3,r,'#a57948');circle(x,y,r,'#d2ad76');if(i%3===0){line([[x,y+5],[x,y-11]],'#48724e',3);line([[x,y-2],[x-5,y-5]],'#48724e',2);}}
      else if(id==='alpine'&&i%2===0){circle(x+2,y+2,r,'#374e48');circle(x,y,r,'#a3afa6');}
      else{circle(x+3,y+4,r,'#294e38');circle(x,y,r,'#285a38');circle(x-2,y-3,r*.65,'#548750');}
    }
    // Draw a continuous variable-width road from the same width function used by collision.
    const side=(i,sign,extra=0)=>{const v=E.track[i],a=E.track[(i+E.N-1)%E.N],b=E.track[(i+1)%E.N],d=Math.hypot(b.x-a.x,b.y-a.y),h=E.widthAt(i)+extra;return [v.x-sign*(b.y-a.y)*h/d,v.y+sign*(b.x-a.x)*h/d];};
    function ribbon(extra,color){p.beginPath();for(let i=0;i<E.N;i++){const v=side(i,1,extra);i?p.lineTo(...v):p.moveTo(...v);}p.closePath();for(let i=E.N-1;i>=0;i--){const v=side(i,-1,extra);i===E.N-1?p.moveTo(...v):p.lineTo(...v);}p.closePath();p.fillStyle=color;p.fill('evenodd');}
    if(E.overpass){const pts=E.track.map(v=>[v.x,v.y]);pts.push(pts[0]);line(pts,'#b4c4bc',2*(E.HALF+E.EDGE_MARGIN));line(pts,'#3c4750',2*E.HALF);}else{ribbon(E.EDGE_MARGIN,id==='desert-ride'?'#e7cfa1':'#b4c4bc');ribbon(0,id==='city-streets'?'#38434e':'#3c4750');}
    // Painted kerbs span the legal shoulder up to the shared outer edge.
    if(id!=='beginner')for(let i=0;i<E.N;i+=3){const j=(i+3)%E.N;for(const sign of [-1,1])line([side(i,sign,E.EDGE_MARGIN/2),side(j,sign,E.EDGE_MARGIN/2)],Math.floor(i/3)%2?'#e8e5dd':'#b84f45',E.EDGE_MARGIN);}
    p.beginPath();E.track.forEach((v,i)=>i?p.lineTo(v.x,v.y):p.moveTo(v.x,v.y));p.closePath();p.strokeStyle='#87959a';p.lineWidth=1.3;p.setLineDash([7,13]);p.stroke();p.setLineDash([]);
    for(const b of E.bridges){for(const sign of [-1,1]){const pts=[];for(let k=-10;k<=10;k++)pts.push(side((b+k+E.N)%E.N,sign,E.EDGE_MARGIN+3));line(pts,'#253d4b',6);line(pts,'#c8c8b5',3);for(let k=-9;k<=9;k+=4){const v=side((b+k+E.N)%E.N,sign,E.EDGE_MARGIN+3);circle(...v,2.5,'#f0dfb9');}}
      const q=E.track[b];p.save();p.translate(q.x,q.y);p.rotate(Math.atan2(E.track[(b+1)%E.N].y-q.y,E.track[(b+1)%E.N].x-q.x));for(const d of [-29,29]){box(d-2,-E.widthAt(b),4,E.widthAt(b)*2,'#768996');}p.restore();
    }
    bridgeDeck=null;
    if(E.overpass){
      const deck=doc.createElement('canvas');deck.width=c.width;deck.height=c.height;const b=deck.getContext('2d');b.setTransform(c.width/W,0,0,c.height/H,0,0);
      const center=E.overpass.upper,span=E.overpass.span;
      const stroke=(pts,color,width)=>{b.beginPath();pts.forEach((v,i)=>i?b.lineTo(...v):b.moveTo(...v));b.strokeStyle=color;b.lineWidth=width;b.lineCap='butt';b.lineJoin='round';b.stroke();};
      const pts=[];for(let k=-span;k<=span;k++){const v=E.track[(center+k+E.N)%E.N];pts.push([v.x,v.y]);}
      stroke(pts,'#222932',2*E.HALF+16);stroke(pts,'#b4c4bc',2*(E.HALF+E.EDGE_MARGIN));stroke(pts,'#3c4750',2*E.HALF);
      b.setLineDash([7,13]);stroke(pts,'#87959a',1.3);b.setLineDash([]);
      for(const sign of [-1,1]){const rail=[];for(let k=-span;k<=span;k++)rail.push(side((center+k+E.N)%E.N,sign,3));stroke(rail,'#d9d4c4',3);}
      p.save();p.setTransform(1,0,0,1,0,0);p.drawImage(deck,0,0);p.restore();bridgeDeck=deck;
    }
    const first=E.create(),half=E.widthAt(0);p.save();p.translate(first.x,first.y);p.rotate(first.a);for(let i=0;i<8;i++)for(let j=0;j<2;j++){p.fillStyle=(i+j)%2?'#17202c':'#ecf4ee';p.fillRect(-5+j*5,-half+i*half/4,5,half/4);}p.restore();
    scene=c;sceneId=id;return c;
  }
  function drawPreview(){
    const c=$('coursePreview'),p=c.getContext('2d');if(!p)return;
    const src=buildScene(),scale=Math.min(c.width/E.W,c.height/E.H);
    p.setTransform(1,0,0,1,0,0);p.fillStyle='#42232f';p.fillRect(0,0,c.width,c.height);
    p.drawImage(src,(c.width-E.W*scale)/2,(c.height-E.H*scale)/2,E.W*scale,E.H*scale);
  }
  function drawCarPreview(c=$('carPreview'),v=E.vehicle){
    const p=c.getContext('2d');if(!p)return;
    const shape=v.id;
    p.setTransform(c.width/240,0,0,c.height/240,0,0);
    p.fillStyle='#42232f';p.fillRect(0,0,240,240);
    // A different top-down silhouette for each garage entry, in its race colour.
    const rect=(x,y,w,h,color,r=5)=>{p.fillStyle=color;p.beginPath();p.roundRect(x,y,w,h,r);p.fill();};
    const poly=(points,color)=>{p.fillStyle=color;p.beginPath();points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));p.closePath();p.fill();};
    p.fillStyle='#623447';p.beginPath();p.ellipse(120,120,87,105,0,0,Math.PI*2);p.fill();
    p.fillStyle='#24151e';p.beginPath();p.ellipse(125,126,54,91,0,0,Math.PI*2);p.fill();
    const kart=shape==='club',formula=shape==='formula',gt=shape==='gt',sport=shape==='sport';
    const tireW=formula||kart?24:15,frontX=formula||kart?72:83,rearX=formula||kart?68:83;
    for(const [x,y] of [[frontX,49],[240-frontX-tireW,49],[rearX,155],[240-rearX-tireW,155]]){
      rect(x,y,tireW,35,'#101922',5);rect(x+3,y+3,tireW-6,29,'#344452',3);
    }
    if(kart){
      rect(65,34,110,15,v.color,5);rect(66,188,108,14,'#263849',4);
      rect(91,51,58,136,v.color,12);rect(102,101,36,64,'#172535',10);
      rect(109,112,22,23,'#a2b4be',8);rect(109,72,22,12,'#25384a',5);
      rect(99,165,42,17,'#344452',3);
    }else if(formula){
      rect(64,34,112,14,v.color,3);rect(65,188,110,16,v.color,3);
      poly([[114,34],[126,34],[132,86],[153,110],[150,160],[132,183],[108,183],[90,160],[87,110],[108,86]],v.color);
      rect(108,94,24,39,'#1b2b3c',10);rect(113,100,14,16,'#9baeb8',6);
      rect(115,145,10,41,'#e6edf0',2);
    }else{
      const w=gt?45:sport?41:37;
      poly([[120-w+9,33],[120+w-9,33],[120+w,53],[120+w,179],[120+w-9,202],[120-w+9,202],[120-w,179],[120-w,53]],v.color);
      poly([[120-w+10,73],[120+w-10,73],[120+w-15,100],[120-w+15,100]],'#243a4c');
      rect(120-w+13,105,2*w-26,38,'#a2b4be',7);
      poly([[120-w+15,148],[120+w-15,148],[120+w-10,171],[120-w+10,171]],'#243a4c');
      rect(120-w+5,40,17,6,'#e9f1f1',3);rect(120+w-22,40,17,6,'#e9f1f1',3);
      rect(120-w+5,189,15,6,'#b84d4d',2);rect(120+w-20,189,15,6,'#b84d4d',2);
      if(gt)rect(67,178,106,12,'#172535',3);
      else if(sport)rect(111,33,18,38,'#e6edf0',2);
      else rect(110,110,20,28,v.color,4);
    }
  }
  function renderGarage(){
    if(learn)return;
    const states=Catalog.cars.map(c=>C.ownsCar(c.id)),signature=states.join(',')+':'+busy();
    if(signature===garageSignature)return;
    garageSignature=signature;
    const grid=$('garageGrid');grid.replaceChildren();
    Catalog.cars.forEach((car,i)=>{
      const owned=states[i],button=doc.createElement('button');button.type='button';button.className='sgGarageCard'+(owned?'':' isLocked');button.disabled=busy();
      button.setAttribute('aria-label',car.name+', '+(owned?'owned':'unlock for '+car.price+' Club Credits'));
      const art=doc.createElement('canvas');art.width=240;art.height=240;art.setAttribute('aria-hidden','true');
      const name=doc.createElement('strong');name.textContent=car.name;
      const spec=doc.createElement('small'),gears=Catalog.gearing[car.id].length;spec.textContent=gears+'-speed';
      const state=doc.createElement('span');state.className='garageState';state.textContent=owned?'✓ Owned':'🔒 ◉ '+car.price;
      button.append(art,name,spec,state);grid.append(button);drawCarPreview(art,car);
      button.addEventListener('click',()=>openPanel('garage',car.id));
    });
  }
  function renderBoard(){
    const table=$('boardRows');table.replaceChildren();
    const circuit=Catalog.circuits.find(t=>t.id===$('recordCircuit').value)?.id||trackId;
    const race=$('recordType').value==='race';
    const rows=(learn?carChoices():Catalog.cars).map(c=>({c,b:race?readRace(circuit,c.id):readBest(circuit,c.id)})).filter(x=>x.b).sort((a,b)=>a.b.score-b.b.score||a.b.bumps-b.b.bumps);
    for(const {c,b} of rows){const tr=doc.createElement('tr');const penalty=Catalog.createRaceFor(circuit,c.id).PENALTY;for(const v of [c.name,fmt(b.score),'+'+fmt(b.bumps*penalty)]){const td=doc.createElement('td');td.textContent=v;tr.append(td);}table.append(tr);}
    $('noRecords').hidden=rows.length>0;
  }
  function selectRace(kind,delta){
    if(busy()||playMode!=='solo'||(kind==='circuit'?panel!=='circuit':!['car','garage'].includes(panel)))return;
    const items=kind==='circuit'?circuitChoices():carChoices(),id=kind==='circuit'?trackId:carId;
    const i=items.findIndex(x=>x.id===id),next=i+delta;if(next<0||next>=items.length)return;
    if(kind==='circuit')trackId=items[next].id;else carId=items[next].id;
    syncSelection();$('setupStatus').textContent='';quote();
    const preview=$(kind==='circuit'?'coursePreview':'carPreview');
    if(!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches&&preview.animate){preview.getAnimations?.().forEach(a=>a.cancel());preview.animate([{transform:'translateX('+(delta>0?18:-18)+'%)',opacity:.45},{transform:'translateX(0)',opacity:1}],{duration:180,easing:'ease-out'});}
  }
  function bindPicker(kind){
    const el=$(kind+'Picker');let drag=null;
    $(kind+'Prev').addEventListener('click',()=>selectRace(kind,-1));$(kind+'Next').addEventListener('click',()=>selectRace(kind,1));
    el.addEventListener('keydown',ev=>{if(ev.key==='ArrowLeft'||ev.key==='ArrowRight'){ev.preventDefault();selectRace(kind,ev.key==='ArrowLeft'?-1:1);}});
    el.addEventListener('pointerdown',ev=>{
      if(active()||starting||buying||ev.target.closest?.('button')||(ev.pointerType==='mouse'&&ev.button!==0)||drag)return;
      drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY};try{el.setPointerCapture(ev.pointerId);}catch(_){}
    });
    el.addEventListener('pointerup',ev=>{
      if(!drag||drag.id!==ev.pointerId)return;const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;drag=null;
      if(Math.abs(dx)>=32&&Math.abs(dx)>Math.abs(dy)*1.25){ev.preventDefault();selectRace(kind,dx<0?1:-1);}
    });
    for(const event of ['pointercancel','lostpointercapture'])el.addEventListener(event,ev=>{if(drag?.id===ev.pointerId)drag=null;});
  }
  async function buy(){
    if(busy()||panel!=='garage'||playMode!=='solo'||C.ownsCar(carId))return;
    const c=carId;buying=true;quote();
    try{const fn=()=>server?C.unlockCar(c,root.crypto.randomUUID()):C.unlockCar(c),r=navigator.locks?await navigator.locks.request('griddi-prototype-arcade-entry',fn):await fn();message(r.ok?'Car unlocked!':r.reason==='insufficient'?'Not enough Club Credits.':'Unlock could not be saved.');}catch(_){message('Unable to unlock car.');}finally{buying=false;quote();}
  }
  function fmt(ms){return (ms/1000).toFixed(2)+' s';}
  function paintArcadeTime(ms){
    const model=T.indicator(ms);
    for(const id of ['sgTimeDial','setupTimeDial','finishTimeDial']){
      const el=$(id);el.hidden=learn;el.style.background='conic-gradient(from 0deg, var(--arcade-empty) '+((1-model.fraction)*360)+'deg, var(--arcade-'+ model.tone+') 0deg)';
    }
  }
  function quote(){
    const q=C.quote('starting-grid');$('wallet').textContent='◉ '+q.balance;
    const remaining=T.read();paintArcadeTime(remaining);
    $('sgArcadeTime').textContent=learn?'Free practice':T.format(remaining)+' left';
    $('price').textContent=learn?'Free practice':remaining<MIN_TIME?minimumNotice:'Arcade time remaining: '+T.format(remaining);
    $('start').textContent=learn?'Start race · Free 🏁':'Start race 🏁';
    $('setupWallet').textContent='◉ '+q.balance+(learn?' · Free practice':' · '+T.format(remaining)+' left');
    $('raceNow').disabled=busy()||hPending||!!leaseEnding||playMode==='friends'||(playMode==='head'&&(!hReady||hLoading||!hConfirmed));hSelectionPaint();renderGarage();
    $('raceAgain').disabled=mode!=='postrace'||starting||hPending||!!leaseEnding||root.GridAccountBetaLocked;
    $('viewResults').disabled=hPending;
    for(const id of ['finishJustDrive','finishHead2Head','finishPlayFriends']){$(id).hidden=learn;$(id).disabled=hPending||starting;}
    $('finishAddTime').hidden=learn||remaining>=MIN_TIME;
    $('finishTime').textContent=learn?'Free practice':'Arcade time remaining: '+T.format(remaining);
    $('visitGarage').disabled=busy();$('visitGarage').hidden=learn;
    $('justPlayMode').disabled=$('headToHeadMode').disabled=$('friendsMode').disabled=busy();
    $('start').disabled=busy()||!!leaseEnding||panel!=='car'||playMode!=='solo'||!C.ownsCar(carId)||!unlocked(trackId);
    refreshCatalog();
    $('earn').hidden=panel!=='car'||learn||remaining>=MIN_TIME;
    $('best').textContent=best?fmt(best.score):'Not set';
    const race=readRace();$('bestRace').textContent=race?fmt(race.score):'Not set';
    if(!active())$('liveBest').textContent=$('best').textContent;
    $('raceSelection').textContent=E.circuit.name+' · '+E.vehicle.name;
    if(panel==='home'){$('homeSelection').textContent=E.circuit.name+' · '+E.vehicle.name;const show=lastRace&&lastRace.track===trackId&&lastRace.car===carId;$('homeRaceRecords').hidden=learn||!(show&&lastRace.completed);$('lastRaceBox').hidden=!show;}
    refreshPanel();
  }
  function showInput(){surface.classList.toggle('steering-left',[...held.values()].includes(-1));surface.classList.toggle('steering-right',[...held.values()].includes(1));}
  function clearInput(){held.clear();showInput();}
  function steer(){let sum=0;for(const v of held.values())sum+=v;return Math.sign(sum);}
  function changeGear(delta){if(mode!=='race'||!s)return;const old=s.gear;E.shift(s,delta);if(s.gear!==old){try{hRecorder?.shift(delta);}catch(_){end('interrupted');return;}}gearHUD();}
  function gearHUD(){const gear=s?s.gear:E.startGear;for(let i=1;i<=3;i++){const cell=$('gear'+i);cell.hidden=i>E.maxGear;cell.classList.toggle('engaged',i===gear);}
    $('brake').disabled=mode!=='race'||gear<=1;$('accelerate').disabled=mode!=='race'||gear>=E.maxGear;
  }
  // Freeze the reference for each lap; a faster completed lap becomes the target on the next one.
  // Future live modes must supply validated session/challenge laps instead of the solo record.
  function updateLapDelta(){
    const el=$('liveDelta');
    if(s&&lapReferenceIndex!==s.lapRecords.length){
      lapReferenceIndex=s.lapRecords.length;
      const candidates=[best,...s.lapRecords].filter(b=>b&&Catalog.compatibleRules(carId,trackId).includes(b.rules)&&Catalog.createFor(trackId,carId,1,b.rules).validBest(b));
      lapBest=candidates.reduce((a,b)=>!a||b.score<a.score?b:a,null);
      lapReference=lapBest?Catalog.createFor(trackId,carId,1,lapBest.rules).lapReference(lapBest):null;
    }
    $('liveBest').textContent=lapBest?fmt(lapBest.score):'Not set';
    $('liveDeltaLabel').textContent=lapReference?.rawOnly?'Raw delta':'Lap delta';
    const delta=mode==='race'?E.lapDelta(s,lapReference):null;
    const rounded=delta===null?null:Math.round(delta/10);
    el.textContent=rounded===null?'—':(rounded<0?'−':'+')+fmt(Math.abs(rounded)*10);
    el.classList.toggle('sgDeltaAhead',rounded!==null&&rounded<0);
    el.classList.toggle('sgDeltaBehind',rounded!==null&&rounded>0);
  }
  function hud(){
    if(active())updateLapDelta();
    gearHUD();
    $('time').textContent=fmt(s?E.elapsedMs(s):0);
    $('penalty').textContent='+'+fmt(s?s.bumps*E.PENALTY:0);
    $('penalty').classList.toggle('contactFlash',mode==='race'&&!!s?.cooldown);
    $('lap').textContent=(s?Math.min(E.laps,s.lapRecords.length+1):1)+'/'+E.laps;
    $('lapTime').textContent=fmt(s?(s.status==='finished'?s.lapRecords[s.lapRecords.length-1].raw:Math.round((s.ticks-s.lapStart)*1000/E.HZ)):0);
  }
  function car(p,color,alpha,vehicleId=E.vehicle.id){
    if(!p)return;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);ctx.globalAlpha=alpha;
    const kart=vehicleId==='club',formula=vehicleId==='formula';
    ctx.fillStyle='#15202a';ctx.fillRect(-10,-8,6,4);ctx.fillRect(4,-8,6,4);ctx.fillRect(-10,4,6,4);ctx.fillRect(4,4,6,4);
    ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(-11,kart||formula?-4:-6,22,kart||formula?8:12,3);ctx.fill();
    if(kart||formula){ctx.fillRect(7,-8,3,16);ctx.fillRect(-9,-7,3,14);}
    ctx.fillStyle='#24364a';ctx.fillRect(-3,-3,7,6);ctx.fillStyle='#b6c8ce';ctx.fillRect(-1,-2,3,4);
    ctx.fillStyle='#f2f8ff';ctx.fillRect(8,-4,2,2);ctx.fillRect(8,2,2,2);ctx.fillStyle='#e07769';ctx.fillRect(-11,-4,2,2);ctx.fillRect(-11,2,2,2);ctx.restore();
  }
  // Camera is display-only: simulation coordinates, steering and timing remain unchanged.
  const mini=$('raceMiniMap'),miniCtx=mini.getContext('2d');
  let leadX=0,leadY=0;
  const reducedMotion=()=>!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // Uniform world-to-screen scale, with bounded view and a north-up orientation.
  function cameraFrame(world,w,h,pose,progress,lx,ly){
    const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
    const fit=Math.min(w/world.W,h/world.H);
    const close=Math.max(fit,Math.min(w,h)/(world.HALF*6.5));
    const t=clamp(progress,0,1),e=t*t*(3-2*t);
    const scale=fit+(close-fit)*e;
    const axis=(size,span,target)=>span>=size?size/2:clamp(target,span/2,size-span/2);
    const cx=clamp(axis(world.W,w/scale,world.W/2+(pose.x+lx-world.W/2)*e),pose.x-w/(2*scale),pose.x+w/(2*scale));
    const cy=clamp(axis(world.H,h/scale,world.H/2+(pose.y+ly-world.H/2)*e),pose.y-h/(2*scale),pose.y+h/(2*scale));
    const mx=w/scale*(.5-.10*e),my=h/scale*(.5-.10*e);
    return {scale,x:w/2-clamp(cx,pose.x-mx,pose.x+mx)*scale,y:h/2-clamp(cy,pose.y-my,pose.y+my)*scale};
  }
  function resizeRaceCanvas(){
    const rect=surface.getBoundingClientRect(),ratio=Math.max(1,Math.min(2,root.devicePixelRatio||1));
    if(rect.width>0&&rect.height>0){
      const w=Math.max(1,Math.round(rect.width*ratio)),h=Math.max(1,Math.round(rect.height*ratio));
      if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
    }
  }
  function drawMiniMap(scene,pose){
    mini.hidden=!miniCtx||(mode==='countdown'&&countdown>1800);
    if(mini.hidden)return;
    const w=mini.width,h=mini.height,k=Math.min((w-12)/E.W,(h-12)/E.H),x=(w-E.W*k)/2,y=(h-E.H*k)/2;
    miniCtx.setTransform(1,0,0,1,0,0);miniCtx.clearRect(0,0,w,h);
    miniCtx.drawImage(scene,x,y,E.W*k,E.H*k);
    miniCtx.beginPath();miniCtx.arc(x+pose.x*k,y+pose.y*k,5.5,0,Math.PI*2);
    miniCtx.fillStyle=E.vehicle.color;miniCtx.fill();miniCtx.strokeStyle='#fff6f7';miniCtx.lineWidth=2;miniCtx.stroke();
  }
  function draw(dt=0){
    if(!active()||!s){mini.hidden=true;return;}
    resizeRaceCanvas();
    const w=canvas.width,h=canvas.height,scene=buildScene(),pose=s;
    const reduced=reducedMotion(),progress=mode==='countdown'?(reduced?(countdown<=1000?1:0):Math.max(0,Math.min(1,(2350-countdown)/2350))):1;
    // Smooth only the look-ahead vector: the camera never lags behind the actual car position.
    const distance=Math.min(E.HALF*1.18,pose.speed*.32);
    const tx=Math.cos(pose.a)*distance,ty=Math.sin(pose.a)*distance;
    const blend=reduced||dt<=0?1:1-Math.exp(-Math.min(dt,100)/120);
    leadX+=(tx-leadX)*blend;leadY+=(ty-leadY)*blend;
    const frame=cameraFrame(E,w,h,pose,progress,leadX,leadY);
    ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#24151e';ctx.fillRect(0,0,w,h);
    ctx.setTransform(frame.scale,0,0,frame.scale,frame.x,frame.y);
    ctx.drawImage(scene,0,0,E.W,E.H);
    if(hAttempt?.ghost&&hGhostEngine&&mode==='race'){const ghost=H.pose(Catalog,hAttempt.ghost,s.ticks,hGhostEngine);if(ghost)car(ghost,'#ffb36b',.62,hGhostEngine.vehicle.id);}else if(lapBest&&mode==='race')car(E.ghost(lapBest,s.ticks-s.lapStart),'#b0c4f9',.46);
    car(pose,E.vehicle.color,1);
    if(bridgeDeck&&E.overpass&&Math.abs(((pose.last-E.overpass.lower+E.N/2)%E.N+E.N)%E.N-E.N/2)<E.overpass.span+5)ctx.drawImage(bridgeDeck,0,0,E.W,E.H);
    drawMiniMap(scene,pose);
  }
  function renderLastRace(race,record,newBest){
    $('result').replaceChildren();
    const line=doc.createElement('strong'),penalty=doc.createElement('small');
    line.textContent='This race '+fmt(race.score);
    penalty.textContent='(including '+fmt(race.bumps*E.PENALTY)+' penalties)';
    $('result').append(line,penalty);
    $('splits').replaceChildren();
    const fastestIndex=newBest?race.splits.findIndex(l=>l.score===record.score):-1;
    const comparison=!learn&&best?best.score:null;
    $('lapDeltaNote').hidden=comparison===null;
    for(const [i,l] of race.splits.entries()){
      const li=doc.createElement('li'),label=doc.createElement('span'),value=doc.createElement('strong');
      label.textContent='Lap '+(i+1);value.textContent=fmt(l.score);li.append(label,value);
      if(i===fastestIndex){const mark=doc.createElement('strong');mark.className='sgNewLap';mark.textContent='New fastest lap';li.append(mark);}
      else if(comparison!==null){
        const delta=l.score-comparison,mark=doc.createElement('span');
        mark.className='sgLapDelta '+(delta>0?'sgLapSlower':delta===0?'sgLapMatched':'sgLapQuicker');
        mark.textContent=(delta<0?'−':'+')+fmt(Math.abs(delta));
        mark.setAttribute('aria-label',delta===0?'Matched personal best':fmt(Math.abs(delta))+(delta>0?' slower than personal best':' faster than saved personal best'));
        li.append(mark);
      }
      $('splits').append(li);
    }
    $('lastRaceBox').hidden=false;
  }
  function end(reason){
    const completedAttempt=hAttempt,completedRecorder=hRecorder;hAttempt=null;hRecorder=null;hGhostEngine=null;
    if(reason!=='finished'||!completedAttempt||!completedRecorder)releaseGame();
    cancelAnimationFrame(raf);raf=0;cancelAbandon();clearInput();mode='result';$('abandonRace').hidden=true;
    if(reason==='finished'){
      const record=E.record(s),race=E.raceRecord(s),oldRace=readRace(),oldBest=readBest(),newRace=!oldRace||race.score<oldRace.score,newBest=!oldBest||record.score<oldBest.score;
      const next=Catalog.circuits[Catalog.circuits.findIndex(t=>t.id===trackId)+1],wasQualified=next&&qualifiedCircuit(next.id);
      let raceSaved=false,lapSaved=false;
      if(newRace){try{storage().setItem(raceKey(trackId,carId),JSON.stringify(race));raceSaved=readRace()?.score===race.score;}catch(_){}}
      if(newBest){try{storage().setItem(key(trackId,carId),JSON.stringify(record));lapSaved=readBest()?.score===record.score;}catch(_){}}
      best=readBest()||oldBest;
      if(!learn&&next&&!wasQualified&&qualifiedCircuit(next.id))qualification='Great driving.\nYou’ve qualified for '+next.name+(next.name.endsWith('Circuit')?'':' circuit')+'.';
      lastRace={track:trackId,car:carId,completed:true};
      hSave(completedAttempt,completedRecorder);
      renderLastRace(race,record,newBest&&lapSaved);
      $('raceFinishTitle').textContent='Great race!';$('finishStats').hidden=false;$('finishAbandonNote').hidden=true;
      $('finishSelection').textContent=E.circuit.name+' · '+E.vehicle.name;
      $('finishRace').textContent=fmt(race.score);$('finishPenalty').textContent='(including '+fmt(race.bumps*E.PENALTY)+' penalties)';
      $('finishLap').textContent=fmt(record.score);
      $('finishNewBest').textContent=newRace&&raceSaved?'New race best! '+fmt(race.score):newBest&&lapSaved?'New fastest lap! '+fmt(record.score):(newRace&&!raceSaved)||(newBest&&!lapSaved)?'New record could not be saved.':'';
      $('finishNewBest').hidden=!$('finishNewBest').textContent;
      $('status').textContent='';
      mode='finish';hud();draw();showSignal('finish');flagUntil=previous+750;raf=requestAnimationFrame(tick);
    }else if(reason==='abandoned'||reason==='interrupted'){
      lastRace={track:trackId,car:carId,abandoned:true};$('lapDeltaNote').hidden=true;$('result').textContent='Race abandoned. No result recorded.';$('splits').replaceChildren();
      $('raceFinishTitle').textContent=reason==='interrupted'?'Race interrupted':'Race abandoned';$('finishSelection').textContent=E.circuit.name+' · '+E.vehicle.name;
      $('finishStats').hidden=true;$('finishAbandonNote').textContent=reason==='interrupted'?'Race interrupted. No result recorded. Restart when ready.':'No result recorded.';$('finishAbandonNote').hidden=false;$('finishNewBest').hidden=true;$('status').textContent='';revealResult();
    }else{
      $('lapDeltaNote').hidden=true;lastRace={track:trackId,car:carId};$('result').textContent=reason==='timeout'?'Time limit reached. No result recorded.':'Race abandoned. No result recorded.';$('splits').replaceChildren();
      $('status').textContent=qualification;setRaceUI(false);hud();draw();quote();
    }
  }
  function revealResult(){
    cancelAnimationFrame(raf);raf=0;mode='postrace';showSignal(null);$('controls').hidden=true;renderPlayMode();hud();draw();quote();
    if(!$('raceFinishDialog').open)$('raceFinishDialog').showModal();
  }
  function viewResults(){
    if(mode!=='postrace'||hPending)return;
    if($('raceFinishDialog').open)$('raceFinishDialog').close();
    mode='result';$('recordCircuit').value=trackId;$('status').textContent=qualification;setRaceUI(false);hud();draw();quote();
    if(playMode==='head'){if(lastRace?.head2head){$('h2hStats').open=true;}void hRefreshHistory().catch(()=>{});}
    // Return to the top, not the former scroll position or the dialog's focus target.
    root.scrollTo(0,0);requestAnimationFrame(()=>{if(mode==='result'&&panel==='home')root.scrollTo(0,0);});
  }
  function tick(now){
    if(mode==='finish'){if(now>=flagUntil||doc.hidden)revealResult();else raf=requestAnimationFrame(tick);return;}
    if(mode!=='race'&&mode!=='countdown')return;
    const dt=previous?now-previous:0;previous=now;
    if(dt>500||(mode==='race'&&!learn&&!T.canPlay(owner))){end('interrupted');return;}
    if(abandonHold){abandonHold.ms+=dt;if(abandonHold.ms>=1000){end('abandoned');return;}}
    if(mode==='countdown'){
      countdown-=dt;
      if(countdown>0){const phase=Math.ceil(countdown/1000);showSignal(phase);$('status').textContent='Get ready';}
      else{void beginRace();return;}
      draw(dt);
    }else{
      if(flagUntil&&now>=flagUntil){flagUntil=0;showSignal(null);}
      acc+=dt;const step=1000/E.HZ;
      while(acc>=step&&s.status==='racing'){const input=steer();hRecorder?.step(input);E.step(s,input);acc-=step;}
      if(s.status!=='racing'){end(s.status);return;}
      $('status').textContent=!learn&&T.read()===0?'0:00 · Finish your race':'Race in progress';hud();draw(dt);
    }
    raf=requestAnimationFrame(tick);
  }
  // Countdown is free; acquire the server game session only as the race goes live.
  async function beginRace(){
    const id=owner;
    if(!learn){
      $('status').textContent='Connecting…';
      let ok=false;try{ok=await T.begin(id);}catch(_){}
      if(mode!=='countdown'||owner!==id||doc.hidden||root.GridAccountBetaLocked){if(ok)void T.stop(id);if(mode==='countdown'&&owner===id)end('interrupted');return;}
      if(!ok||!T.canPlay(id)){end('interrupted');$('finishLeaseStatus').textContent=T.read()<MIN_TIME?minimumNotice:leaseUnavailable;return;}
    }
    if(!learn&&(!hReady&&playMode==='solo'))await hWarm();
    if(mode!=='countdown'||owner!==id||doc.hidden||root.GridAccountBetaLocked)return;
    if(!learn&&hReady){
      try{const attempt=await hApi('start',{...hConfig(),lease:id,...(playMode==='head'?hChoice:{mode:'solo'})});
        if(mode!=='countdown'||owner!==id||doc.hidden||root.GridAccountBetaLocked||!T.canPlay(id)){if(owner===id&&mode==='countdown')end('interrupted');return;}
        if(attempt.ghost){const gr=attempt.ghost.race;if(gr?.circuitId!==trackId||!Catalog.cars.some(c=>c.id===gr.carId))throw Error('Opponent replay unavailable');hGhostEngine=Catalog.createRaceFor(trackId,gr.carId,gr.rules);if(hGhostEngine.RULES!==gr.rules||hGhostEngine.laps!==E.laps||hGhostEngine.W!==E.W||hGhostEngine.H!==E.H)throw Error('Opponent replay incompatible');}
        hAttempt=attempt;hRecorder=H.recorder();
      }catch(err){if(playMode==='head'){if(mode==='countdown'&&owner===id){end('interrupted');hText('h2hFinish',err.message==='No eligible opponent yet'?'No opponent has completed this circuit yet. Choose another circuit or play Just Drive.':err.message);$('h2hFinish').hidden=false;}return;}}
    }
    if(mode!=='countdown'||owner!==id||doc.hidden||root.GridAccountBetaLocked)return;
    if(!learn&&!T.canPlay(id)){end('interrupted');return;}
    const now=performance.now();mode='race';previous=now;gearHUD();showSignal('go');flagUntil=now+350;$('status').textContent='Race in progress';acc=0;raf=requestAnimationFrame(tick);
  }
  async function start(replay=false){
    if(hPending||(replay?mode!=='postrace'||starting||buying:busy()||panel!==(learn||playMode==='head'?'home':'car')))return;
    if(learn&&(trackId!=='beginner'||carId!=='club'))return;
    if((playMode!=='solo'&&!(playMode==='head'&&hReady&&!hLoading&&hConfirmed))||!C.ownsCar(carId)||!unlocked(trackId)||doc.hidden||root.GridAccountBetaLocked)return;
    if(leaseEnding)return;
    starting=true;quote();$('finishLeaseStatus').textContent='';hText('h2hFinish','');$('h2hFinish').hidden=true;
    try{
      if(!learn&&server){try{await T.profile();}catch(_){}}
      if(doc.hidden||root.GridAccountBetaLocked||(!replay&&panel!==(learn||playMode==='head'?'home':'car'))||(replay&&mode!=='postrace'))return;
      if(!learn&&T.read()<MIN_TIME){root.location.assign('./arcade.html#time');return;}
      owner=learn?null:makeOwner();
      const receipt={balance:(server?server.balance():root.GridClubCredits.balance())};
      saveSelection();closePanel(true);if(!replay)qualification='';if(replay&&$('raceFinishDialog').open)$('raceFinishDialog').close();
      $('recordCircuit').value=trackId;
      best=readBest();s=E.create();lapBest=null;lapReference=null;lapReferenceIndex=-1;clearInput();lastRace=null;$('lapDeltaNote').hidden=true;$('homeRaceRecords').hidden=true;$('lastRaceBox').hidden=true;$('result').replaceChildren();$('splits').replaceChildren();
      $('wallet').textContent='◉ '+receipt.balance;mode='countdown';setRaceUI(true);countdown=3000;previous=0;acc=0;flagUntil=0;leadX=leadY=0;hud();draw();showSignal(3);$('status').textContent='Get ready';
      if(doc.hidden){end('interrupted');return;}
      raf=requestAnimationFrame(tick);
    }catch(_){if(active())end('interrupted');message('Unable to start race. Check your balance before retrying.');}
    finally{starting=false;quote();}
  }
  function cancelAbandon(){
    abandonHold=null;$('abandonRace').classList.toggle('holding',false);
  }
  function beginAbandon(id){
    if((mode!=='race'&&mode!=='countdown')||abandonHold)return;
    abandonHold={id,ms:0};$('abandonRace').classList.toggle('holding',true);
  }
  const abandon=$('abandonRace');
  abandon.addEventListener('pointerdown',ev=>{
    if(ev.pointerType==='mouse'&&ev.button!==0)return;
    ev.preventDefault();ev.stopImmediatePropagation();beginAbandon(ev.pointerId);
    try{abandon.setPointerCapture(ev.pointerId);}catch(_){}
  });
  abandon.addEventListener('pointermove',ev=>{
    if(abandonHold?.id!==ev.pointerId)return;
    const r=abandon.getBoundingClientRect();
    if(ev.clientX<r.left||ev.clientX>r.left+r.width||ev.clientY<r.top||ev.clientY>r.top+r.height)cancelAbandon();
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])abandon.addEventListener(name,ev=>{if(abandonHold?.id===ev.pointerId)cancelAbandon();});
  abandon.addEventListener('click',ev=>ev.preventDefault());
  function bindSteering(el,directionAt){
    function release(ev){held.delete('p'+ev.pointerId);showInput();}
    el.addEventListener('pointerdown',ev=>{
      if(!active()||(ev.pointerType==='mouse'&&ev.button!==0))return;
      ev.preventDefault();try{el.setPointerCapture(ev.pointerId);}catch(_){}
      held.set('p'+ev.pointerId,directionAt(ev));showInput();
    });
    el.addEventListener('pointermove',ev=>{
      if(!active()||!held.has('p'+ev.pointerId))return;
      if(ev.pointerType==='mouse'&&ev.buttons===0){release(ev);return;}
      ev.preventDefault();held.set('p'+ev.pointerId,directionAt(ev));showInput();
    });
    for(const name of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(name,release);
  }
  for(const [id,delta] of [['brake',-1],['accelerate',1]]){
    const button=$(id);
    button.addEventListener('pointerdown',ev=>{if(!active()||(ev.pointerType==='mouse'&&ev.button!==0))return;ev.preventDefault();if(!button.disabled)changeGear(delta);});
    button.addEventListener('click',ev=>{if(ev.detail===0&&!button.disabled)changeGear(delta);});
  }
  // Either half of the entire board steers. Drag across its centre to switch
  // direction without lifting; releasing/cancelling returns to straight.
  bindSteering(surface,ev=>{const r=surface.getBoundingClientRect();return ev.clientX-r.left<r.width/2?-1:1;});
  root.addEventListener('pointerup',ev=>{if(abandonHold?.id===ev.pointerId)cancelAbandon();held.delete('p'+ev.pointerId);showInput();});
  root.addEventListener('pointercancel',ev=>{if(abandonHold?.id===ev.pointerId)cancelAbandon();held.delete('p'+ev.pointerId);showInput();});
  root.addEventListener('keydown',ev=>{if(active()&&ev.key==='Escape'){ev.preventDefault();if(!ev.repeat)beginAbandon('keyboard');return;}if(active()&&['ArrowLeft','ArrowRight','a','d','A','D'].includes(ev.key)){ev.preventDefault();held.set('k'+ev.code,['ArrowLeft','a','A'].includes(ev.key)?-1:1);showInput();}else if(active()&&['ArrowUp','ArrowDown'].includes(ev.key)){ev.preventDefault();if(!ev.repeat)changeGear(ev.key==='ArrowUp'?1:-1);}else if(active()&&['Tab',' ','Enter','Escape','PageUp','PageDown','Home','End'].includes(ev.key))ev.preventDefault();});
  root.addEventListener('keyup',ev=>{if(ev.key==='Escape'&&abandonHold?.id==='keyboard')cancelAbandon();held.delete('k'+ev.code);showInput();});
  root.addEventListener('blur',()=>{cancelAbandon();clearInput();});
  function interrupt(){if(mode==='finish')revealResult();else if(active())end('interrupted');else clearInput();}
  function suspend(){interrupt();if(owner&&!hPending)releaseGame();}
  async function resume(){if(doc.hidden||root.GridAccountBetaLocked)return;if(server&&!active()&&!starting&&!buying){try{await T.profile();}catch(_){}}best=readBest()||best;quote();}
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)suspend();else resume();});
  root.addEventListener('pagehide',suspend);
  root.addEventListener('pageshow',resume);
  root.addEventListener('storage',()=>{if(!active()){best=readBest()||best;quote();}});
  for(const t of circuitChoices())option($('recordCircuit'),t.id,t.name);
  $('recordType').addEventListener('change',renderBoard);$('recordCircuit').addEventListener('change',renderBoard);bindPicker('circuit');bindPicker('car');$('buyCar').addEventListener('click',buy);
  $('start').addEventListener('click',()=>start());
  $('raceAgain').addEventListener('click',()=>start(true));
  $('viewResults').addEventListener('click',viewResults);
  for(const [id,next] of [['finishJustDrive','solo'],['finishHead2Head','head'],['finishPlayFriends','friends']])$(id).onclick=()=>{if(hPending)return;viewResults();setPlayMode(next);};
  $('raceFinishDialog').addEventListener('cancel',ev=>{ev.preventDefault();viewResults();});
  $('myStats').addEventListener('toggle',()=>{if($('myStats').open)renderBoard();});
  $('justPlayMode').addEventListener('click',()=>setPlayMode('solo'));$('headToHeadMode').addEventListener('click',()=>setPlayMode('head'));$('friendsMode').addEventListener('click',()=>setPlayMode('friends'));
  $('raceNow').addEventListener('click',()=>learn||playMode==='head'?start():openPanel('circuit'));
  $('h2hCircuit').onchange=$('h2hCar').onchange=hOnChange;
  $('h2hRandom').onclick=()=>hChoose({mode:'random'},'Random opponent');
  $('h2hStats').addEventListener('toggle',()=>{if($('h2hStats').open&&hReady)void hRefreshHistory().catch(()=>{});});
  $('h2hRefresh').onclick=()=>void hOpen();
  $('practiceRaceNow').addEventListener('click',()=>{if(!learn||mode!=='result'||!lastRace?.completed||busy()||root.GridAccountBetaLocked)return;root.location.assign('./starting-grid.html?from=practice');});
  $('chooseCar').addEventListener('click',()=>{if(panel==='circuit'&&unlocked(trackId))openPanel('car');});
  $('visitGarage').addEventListener('click',()=>{if(panel==='car')openPanel('garage');});
  $('setupBack').addEventListener('click',backPanel);
  $('setupClose').addEventListener('click',()=>{if(!busy()){closePanel();quote();}});
  $('setupDialog').addEventListener('cancel',ev=>{ev.preventDefault();if(!busy()){closePanel();quote();}});
  loadSelection();$('recordCircuit').value=trackId;$('myStats').open=false;setRaceUI(false);best=readBest();quote();hud();draw();
  // One automatic play per document. Tapping or keyboard activation replays it.
  {const logo=$('sgHomeLogo'),motion=root.matchMedia?.('(prefers-reduced-motion: reduce)');
    const play=()=>{if(logo.hidden||motion?.matches||doc.hidden)return;logo.classList.remove('is-playing');void logo.offsetWidth;logo.classList.add('is-playing');};
    logo.addEventListener('click',play);
    logo.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();play();}});
    logo.addEventListener('animationend',ev=>{if(ev.animationName==='sgLogoFastPass')logo.classList.remove('is-playing');});
    motion?.addEventListener?.('change',()=>{if(motion.matches)logo.classList.remove('is-playing');});
    // The account splash may still cover the menu while this script loads.
    const auto=()=>{if(doc.hidden||doc.body.classList.contains('beta-gated')||doc.body.inert)return;
      observer.disconnect();doc.removeEventListener('visibilitychange',auto);
      if(!logo.hidden)root.requestAnimationFrame(play);
    };
    const observer=new MutationObserver(auto);
    observer.observe(doc.body,{attributes:true,attributeFilter:['class','inert']});
    doc.addEventListener('visibilitychange',auto);auto();
  }
  if(!learn&&root.location.search==='?from=practice')openPanel('circuit');
  if(!learn){const rematch=new URLSearchParams(root.location.search).get('head2head');
    if(rematch){playMode='head';renderPlayMode();void hOpen().then(()=>{const r=hHistory.find(x=>x.id===rematch);if(r)hSelectRematch(r);});}
    else void hWarm();
  }
  setInterval(()=>{if(!active()&&!root.GridAccountBetaLocked){const ms=T.read();paintArcadeTime(ms);$('sgArcadeTime').textContent=learn?'Free practice':T.format(ms)+' left';$('setupWallet').textContent='◉ '+(server?server.balance():root.GridClubCredits.balance())+(learn?' · Free practice':' · '+T.format(ms)+' left');if(mode==='postrace'){$('raceAgain').disabled=starting||hPending||!!leaseEnding||root.GridAccountBetaLocked;$('finishAddTime').hidden=learn||ms>=MIN_TIME;$('finishTime').textContent=learn?'Free practice':'Arcade time remaining: '+T.format(ms);}if(panel==='car'&&!learn){$('price').textContent=ms<MIN_TIME?minimumNotice:'Arcade time remaining: '+T.format(ms);$('start').disabled=busy()||!!leaseEnding||playMode!=='solo'||!C.ownsCar(carId)||!unlocked(trackId);$('earn').hidden=ms>=MIN_TIME;}}},1000);
  if(server)setInterval(()=>{if(!doc.hidden&&!active()&&!starting&&!buying&&!leaseEnding&&!root.GridAccountBetaLocked)void T.profile().then(()=>{if(!active()&&!starting&&!buying)quote();}).catch(()=>{});},15000);

})(globalThis,document);
