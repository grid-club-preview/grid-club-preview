/* Towers modes and local computer duel. Board-event transport is entirely local. */
(function(root,doc){'use strict';
const E=root.TowersEngine,server=root.GridArcadeWalletSession,T=server||root.GridClubCredits.arcadeTime,$=id=>doc.getElementById(id);
const MIN_TIME=60000,makeOwner=()=>root.crypto.randomUUID?root.crypto.randomUUID():Array.from(root.crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5');
let owner=null,leaseEnding=null,leaseEpoch=0;
const minimumNotice='You need at least 1 minute of Arcade Time to start a new game.';
function releaseGame(){const id=owner;owner=null;++leaseEpoch;if(id){const task=Promise.resolve(T.stop(id)).catch(()=>false);leaseEnding=task;void task.then(()=>{if(leaseEnding===task){leaseEnding=null;if(!doc.hidden&&!root.GridAccountBetaLocked)paint();}});}}
const storage=()=>root.GridPlayerStorage||localStorage;
const names={towers:'Towers',power:'Power Towers',duel:'Power Towers Duel'},key=m=>'griddi-towers-'+m+'-best-v5';
const bestFor=m=>{try{return Math.max(0,Number(storage().getItem(key(m)))||0);}catch(_){return 0;}};
let state=null,duel=null,mode='towers',trial=false,phase='menu',paused=!!doc.hidden,last=0,lastTick=0,botDue=0,best=0,effect=null,miniEffect=null,miniPacket=null,miniQueue=[],hold=null,countStart=0,goUntil=0,notice='',noticeUntil=0,beamUntil=0,powerTravel=null;
const reduced=()=>!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const duration=w=>reduced()?120:(w.words||w.power?320:160),fallDuration=()=>reduced()?0:160;
const board=$('towersBoard'),cells=Array.from({length:E.W*E.H},()=>{const el=doc.createElement('div');el.className='twCell';board.append(el);return el;});
const mini=$('twMini'),miniCells=Array.from({length:E.W*E.H},()=>{const el=doc.createElement('div');el.className='twCell';mini.append(el);return el;});
const inGame=()=>phase==='playing'||phase==='countdown';
// Restrict gestures only during gameplay; menus and illustrated help retain normal zoom.
let lastTouch=null,boardSwipe=null;
function blockGameGesture(ev){if(inGame()&&ev.cancelable)ev.preventDefault();}
doc.addEventListener('dblclick',blockGameGesture,{passive:false});
for(const type of ['gesturestart','gesturechange'])doc.addEventListener(type,blockGameGesture,{passive:false});
doc.addEventListener('touchend',ev=>{if(!inGame()){lastTouch=null;return;}const t=ev.changedTouches?.[0];if(!t||ev.touches?.length)return;const now=performance.now(),interactive=!!ev.target?.closest?.('button,a,input,select,textarea,summary,[role="button"]');if(!interactive&&lastTouch&&now-lastTouch.at<350&&Math.hypot(t.clientX-lastTouch.x,t.clientY-lastTouch.y)<32&&ev.cancelable)ev.preventDefault();lastTouch=interactive?null:{at:now,x:t.clientX,y:t.clientY};},{passive:false});
// Measure the already allocated playfield, never the full viewport. CSS reserves the control rows first.
const layout=$('twLayout'),shell=$('twShell');let lastFit='';
function fitBoard(){if(phase==='menu')return;const width=layout.clientWidth,height=layout.clientHeight;if(!(width>0&&height>0))return;const landscape=!!root.matchMedia?.('(orientation:landscape) and (max-height:550px)').matches;
 const rail=Math.min(landscape?125:145,Math.max(landscape?72:90,Math.floor(width*.27)),Math.floor(width*.42));
 const availableWidth=Math.max(0,(width-rail-8)*.85),availableHeight=Math.max(0,height-8);
 // 3px padding + 1px border per edge, 2px gaps between cells.
 const cell=Math.max(0,Math.floor(Math.min((availableWidth-18)/6,(availableHeight-32)/13)));
 const bw=cell*6+18,bh=cell*13+32,key=[bw,bh,rail,landscape].join(':');if(key===lastFit)return;lastFit=key;
 for(const [name,value] of [['--fit-width',bw],['--fit-height',bh],['--fit-rail',rail],['--fit-cell',cell]])layout.style.setProperty(name,value+'px');
}
function resizeGame(){const v=root.visualViewport;if(v&&v.scale===1&&v.height>0&&inGame())shell.style.setProperty('--tw-visible-height',Math.floor(v.height)+'px');else shell.style.removeProperty?.('--tw-visible-height');fitBoard();}
root.addEventListener('resize',resizeGame);root.addEventListener('orientationchange',resizeGame);root.visualViewport?.addEventListener('resize',resizeGame);if(root.ResizeObserver){const observer=new root.ResizeObserver(fitBoard);observer.observe(layout);}
let leasePending=false;
const ready=()=>!leasePending&&!leaseEnding&&!paused&&!doc.hidden&&!root.GridAccountBetaLocked;
function clock(){const ms=T.read(),d=T.indicator(ms);$('twFinishGame').hidden=phase!=='playing'||ms>0;$('twTime').textContent=T.format(ms);$('twTime').title=phase==='playing'&&ms===0?'Finish your game':'Arcade Time';$('twPaused').hidden=phase==='playing'&&!paused;$('twDial').style.background='conic-gradient(from 0deg,#46383f '+((1-d.fraction)*360)+'deg,var(--'+d.tone+') 0deg)';return ms;}
function tile(el,v,extra=''){const cls='twCell'+(v?' filled '+(v.stone?'stone':v.rainbow?'rainbow':'kind'+v.kind+(v.medusa?' medusaTile':v.shuffle?' shuffleTile'+(v.shuffleAttack?' shuffleAttackTile':''):v.charged?(v.spin?' spinning':' charged'):'')):'')+(extra?' '+extra:'');if(el.className!==cls)el.className=cls;const letter=v?(v.stone?'':E.LETTERS[v.kind]):'';if(el.textContent!==letter)el.textContent=letter;el.setAttribute('aria-label',v?v.stone?'Stone':letter+(v.rainbow?' rainbow':v.medusa?' Medusa power tile':v.shuffle?(v.shuffleAttack?' attacking shuffle power tile':' defensive shuffle power tile'):v.charged?(v.spin?' rotating power tile':' electrical power tile'):''):'Empty');}
function paintMini(now=performance.now()){
 if(!duel||!miniPacket)return;
 const w=miniEffect?.waves[miniEffect.index],data=w?E.decode(w.b):E.decode(miniPacket.b);
 miniCells.forEach((el,i)=>{const v=data[Math.floor(i/E.W)][i%E.W],extra=w?(w.c.includes(i)?'spellClear':w.x.includes(i)?'blastClear':''):'';tile(el,v,extra);});
 $('twThreat').textContent=w?'GRIDDI!':miniPacket.a?'Attacking':miniPacket.h?'GRIDDI chance!':'';
 mini.classList?.toggle('twExplosionActive',inGame()&&miniPacket.a>0);
 mini.setAttribute('aria-label','Opponent tower, '+miniPacket.g+' GRIDDI'+(miniPacket.a?', attacking':''));
}
function queueMini(p,now){miniPacket=p;if(p.w?.length){miniQueue.push(...p.w);if(!miniEffect){miniEffect={waves:miniQueue.splice(0),index:0,until:now+320};}}paintMini(now);}
function advanceMini(now){if(!miniEffect||now<miniEffect.until)return;if(++miniEffect.index<miniEffect.waves.length){miniEffect.until=now+320;}else if(miniQueue.length){miniEffect={waves:miniQueue.splice(0),index:0,until:now+320};}else miniEffect=null;paintMini(now);}
function noticeFor(s,now){notice=s;noticeUntil=now+1000;}
function fly(from,to,kind,beam=false,special=''){
 if(reduced()||!from?.getBoundingClientRect||!to?.getBoundingClientRect)return;
 const a=from.getBoundingClientRect(),b=to.getBoundingClientRect(),el=doc.createElement('div'),x=a.left+a.width/2,y=a.top+a.height/2,dx=b.left+b.width/2-x,dy=b.top+b.height/2-y;
 el.className=beam?'twBeam':'twFlying kind'+kind+(special==='medusa'?' twMedusaFlying':'');el.style.left=x+'px';el.style.top=y+'px';if(!beam)el.textContent=special==='medusa'?'🐍':E.LETTERS[kind];
 $('twFx').append(el);
 if(!el.animate){el.remove?.();return;}
 const anim=beam?el.animate([{width:'0px',transform:'rotate('+Math.atan2(dy,dx)+'rad)',opacity:1},{width:Math.hypot(dx,dy)+'px',transform:'rotate('+Math.atan2(dy,dx)+'rad)',opacity:.85}],{duration:500,fill:'forwards'}):el.animate([{transform:'translate(-50%,-50%) scale(.6)',opacity:1},{transform:'translate('+ (dx-10)+'px,'+(dy-10)+'px) scale(1)',opacity:1}],{duration:380,easing:'ease-in-out'});
 if(beam){el.style.background=E.COLORS[kind];el.style.color=E.COLORS[kind];}
 anim.onfinish=()=>el.remove?.();anim.oncancel=()=>el.remove?.();
}
function beginEffect(waves,now){if(!waves?.length)return;hold=null;boardSwipe=null;effect={waves,index:0,stage:'flash',until:now+duration(waves[0])};}
function sync(now){
 if(!duel)return;
 const events=E.drain(duel);
 for(const p of events){
  if(p.i===1)queueMini(p,now);
  if(p.type==='incoming'){
   const dest=p.i===0?cells:miniCells,source=p.i===0?mini:board;
   for(const l of p.landed||[])fly(source,dest[l.index],l.kind);
   noticeFor(p.i===0?'Incoming +'+p.landed.length:'Attack +'+p.landed.length,now);
   // Immediate authoritative board change takes precedence over an older local flash.
   if(p.i===0){effect=null;beginEffect(state.waves,now);}
  }else if(p.type==='power'&&p.k!==undefined){fly(p.i===0?board:mini,p.i===0?mini:board,p.k,true);const target=p.i===0?mini:board;target.style.setProperty?.('--attack-color',E.COLORS[p.k]);target.classList?.add('twUnderAttack');beamUntil=now+950;noticeFor(p.i===0?'Stone attack!':'Incoming stone attack!',now);}
  else if(p.type==='power'&&p.md){fly(p.i===0?board:mini,p.i===0?mini:board,4,true);const target=p.i===0?mini:board;target.style.setProperty?.('--attack-color','#a2b79a');target.classList?.add('twUnderAttack');beamUntil=now+950;noticeFor(p.i===0?'Medusa attack!':'Incoming Medusa!',now);}
  else if(p.type==='medusa'){const target=p.i===0?cells:miniCells;if(p.index>=0)fly(p.i===0?mini:board,target[p.index],4,false,'medusa');if(p.i===0)effect=null;noticeFor(p.index>=0?'Medusa · '+p.cells.length+' petrified':'Medusa overflow',now);}
  else if(p.type==='power'&&p.sh){fly(p.i===0?board:mini,p.i===0?mini:board,4,true);const target=p.i===0?mini:board;target.style.setProperty?.('--attack-color','#d8d4cd');target.classList?.add('twUnderAttack');beamUntil=now+950;noticeFor(p.i===0?'Shuffle attack!':'Incoming shuffle!',now);}
  else if(p.type==='shuffle'){if(p.i===0){effect=null;beginEffect(state.waves,now);}noticeFor(p.ok?'Tower shuffled':'Shuffle missed',now);}
  else if(p.type==='stone'&&p.i===0){effect=null;noticeFor(p.index>=0?'Tile turned to stone':'Attack missed',now);}
 }
 if(events.length)paint();
}
const POWER_LABELS=Object.freeze({offensive:'Stone',defensive:'Gather',rainbow:'Clear row',shuffle:'Shuffle',shuffleAttack:'Attack Shuffle',medusa:'Medusa'});
const POWER_SYMBOLS=Object.freeze({offensive:'⚡',defensive:'↻',rainbow:'★',shuffle:'⇄',shuffleAttack:'⇄↑',medusa:'🐍'});
let renderedPowerState=null,renderedPowers=[];
function paintVault(){
 const vault=$('twVault'),label=$('twPowerName'),powers=state?.vault||[],top=powers.at(-1),sameState=state===renderedPowerState;
 const changed=!sameState||powers.length!==renderedPowers.length||powers.some((p,i)=>p!==renderedPowers[i]);
 // Compare object identity, not colour or stack size: equal-looking new powers and full-bank
 // replacements still pulse; using a power and revealing an older one does not.
 if(changed){
  const collected=sameState&&!!top&&!renderedPowers.includes(top)&&phase==='playing';
  vault.replaceChildren();
  for(let i=0;i<E.MAX_POWERS;i++){
   const el=doc.createElement('div'),p=powers[i-(E.MAX_POWERS-powers.length)],next=!!p&&i===E.MAX_POWERS-1;
   el.className='twPower'+(p?(p.type==='rainbow'?' rainbow':' kind'+p.kind+(p.type==='medusa'?' medusaPower':p.type==='shuffleAttack'?' shuffleTile shuffleAttackTile':p.type==='shuffle'?' shuffleTile':'')):' vacant')+(next?' available':'')+(next&&collected?' twPowerCollected':'');
   el.textContent=p?POWER_SYMBOLS[p.type]:'·';
   if(p)el.setAttribute('aria-label',(POWER_LABELS[p.type]||p.type)+' '+E.LETTERS[p.kind]+(next?', next power':''));
   vault.append(el);
  }
  renderedPowerState=state;renderedPowers=powers.slice();
 }
 const name=top?POWER_LABELS[top.type]||'Power':'';
 if(label.textContent!==name)label.textContent=name;
 label.classList.toggle('twPowerNameReady',!!stackTarget());
}

function updateResultActions(ms=T.read()){
 const replay=$('twReplay'),low=ms<MIN_TIME;
 replay.hidden=phase!=='over';replay.disabled=low||!ready();
 replay.title=low?minimumNotice:'';
 $('twAdd').hidden=phase!=='over';
}
function paint(){
 doc.documentElement?.classList.toggle('twGameActive',inGame());if(!inGame()){lastTouch=null;boardSwipe=null;}
 board.classList?.toggle('twExplosionActive',inGame()&&!!state?.attack);mini.classList?.toggle('twExplosionActive',inGame()&&!!duel&&duel.players[1].attack>0);
 const ms=clock();$('twTitle').textContent=phase==='menu'?'Towers':names[mode];$('twScore').textContent=state?.score||0;$('twBest').textContent=duel?duel.players[1].words:best;$('twBestLabel').textContent=duel?'Opponent GRIDDI':'Best';$('twMenuBest').textContent=bestFor('towers');$('twPowerBest').textContent=bestFor('power');$('twWords').textContent=state?.words||0;
 $('twMenu').hidden=phase!=='menu';$('twGame').hidden=phase==='menu';$('twResult').hidden=phase!=='over';$('twControls').hidden=!inGame();$('twEnd').hidden=phase!=='playing';$('twCountdown').hidden=phase!=='countdown'&&performance.now()>=goUntil;
 $('twOpponent').hidden=!duel;$('twPowersPanel').hidden=mode==='towers';$('twGame').className=duel?'twDuel':mode==='towers'?'twClassic':'';resizeGame();
 for(const id of ['twStart','twPowerStart','twDuelStart','twAttackTest'])$(id).disabled=!ready();$('twMenuAdd').hidden=ms>=MIN_TIME||paused;
 for(const id of ['twLeft','twRight','twRotate','twDrop'])$(id).disabled=!!effect||paused||phase!=='playing';
 updateResultActions(ms);
 if(!state)return;
 const landing=E.landing(state),wave=effect?.waves[effect.index],display=wave?(effect.stage==='flash'?wave.before:wave.after):state.board;
 cells.forEach((el,i)=>{const r=Math.floor(i/E.W),c=i%E.W,a=effect?null:state.active;let v=display[r][c],extra='';if(wave&&effect.stage==='flash'&&wave.cells.includes(i))extra=wave.wordCells.includes(i)?'spellClear':wave.explosionCells.includes(i)?'blastClear':'colourClear';if(!v&&a&&c===a.col&&r>=landing&&r<landing+3){v=a.tiles[r-landing];extra='landing';}if(a&&c===a.col&&r>=a.row&&r<a.row+3){v=a.tiles[r-a.row];extra='falling';}tile(el,v,extra);});
 $('twNext').replaceChildren();state.next.forEach(v=>{const el=doc.createElement('div');tile(el,v);$('twNext').append(el);});
 paintVault();
 const conduit=$('twPowerLink');conduit.hidden=mode==='towers';conduit.classList?.toggle('twEnergised',!!powerTravel);if(powerTravel)conduit.style.setProperty?.('--power-color',powerTravel.color);
 $('twAttack').disabled=!canUse('opponent');$('twDefend').disabled=!canUse('self');
 const vault=$('twVault'),target=stackTarget();vault.setAttribute('aria-disabled',String(!target));vault.tabIndex=target?0:-1;
 vault.setAttribute('aria-label',target?'Use '+(POWER_LABELS[state.vault.at(-1)?.type]||'next power')+(target==='opponent'?' against opponent':''):'Power stack. No usable power');
 const now=performance.now();$('twFeedback').textContent=(now<noticeUntil?notice:wave?(wave.words?'GRIDDI explosion!':wave.power?'Rainbow row clear!':''):'')+(state.attack?' · '+(duel?'Explosion':'Bonus')+' · '+state.attack+' moves':'');
}
function finish(reason=''){if(phase!=='playing'&&phase!=='countdown')return;phase='over';effect=null;hold=null;powerTravel=null;releaseGame();state.active=null;goUntil=0;
 if(!duel&&state.score>best){try{storage().setItem(key(mode),String(state.score));best=state.score;}catch(_){}}
 $('twResultTitle').textContent=reason==='interrupted'?'Game interrupted':duel?(reason==='win'?'You win!':reason==='draw'?'Draw':reason==='loss'?'Computer wins':'Duel ended'):state.status==='over'?'Tower full!':'Game ended';
 $('twResultText').textContent=duel?'Local simulation · '+state.words+' GRIDDI vs '+duel.players[1].words:'Score '+state.score+' · '+state.words+' GRIDDI';paint();
}
function permitted(){return phase==='playing'&&!paused&&!doc.hidden&&!root.GridAccountBetaLocked&&!!owner&&T.canPlay(owner);}
function canUse(target){if(!state||!permitted()||mode==='towers')return false;const p=state.vault.at(-1);if(!p)return false;if(target==='opponent')return !!duel&&['offensive','shuffleAttack','medusa'].includes(p.type)&&E.canPower(state,duel.players[1],'opponent');return ['defensive','rainbow','shuffle'].includes(p.type)&&E.canPower(state,duel?.players[1],'self');}
function stackTarget(){return canUse('self')?'self':canUse('opponent')?'opponent':null;}
function activate(target){if(!canUse(target))return false;
 // The engine has already settled any match waves. Skip their remaining display frames,
 // apply the power now, and keep the travelling effect purely decorative.
 const p=state.vault.at(-1);boardSwipe=null;hold=null;effect=null;last=performance.now();
 for(const el of cells)for(const a of el.getAnimations?.()||[])a.cancel();
 const link=$('twPowerLink');link.classList?.remove('twEnergised');void link.offsetWidth;
 powerTravel={remaining:500,color:p.type==='rainbow'?'#f2cd87':p.type==='medusa'?'#a2b79a':E.COLORS[p.kind]};
 return act('power',target);
}
function activateStack(){const target=stackTarget();if(target)activate(target);}
function act(action,arg){if(!permitted()||effect)return false;const old=state.waves,placed=state.placed,now=performance.now();
 if(duel)E.dispatch(duel,0,action,arg);else if(action==='power')E.usePower(state,null,arg);else E[action](state,arg);
 if(state.waves!==old)beginEffect(state.waves,now);
 if(state.placed!==placed){hold=null;last=now;}
 sync(now);if(duel&&duel.result!==null){finish(duel.result);return true;}if(state.status==='over'){finish();return true;}paint();return true;
}
function advanceEffect(now){if(!effect||now<effect.until)return;const w=effect.waves[effect.index];if(effect.stage==='flash'){effect.stage='fall';effect.until=now+fallDuration();paint();if(!reduced())for(const m of w.moves){const el=cells[m.to],from=cells[m.from];if(el.animate&&el.getBoundingClientRect&&from.getBoundingClientRect){const dy=from.getBoundingClientRect().top-el.getBoundingClientRect().top;el.animate([{translate:'0 '+dy+'px'},{translate:'0 0px'}],{duration:fallDuration(),easing:'ease-in'});}}return;}if(++effect.index<effect.waves.length){effect.stage='flash';effect.until=now+duration(effect.waves[effect.index]);}else{effect=null;last=now;}paint();}
function seedTrial(d){const [p,o]=d.players;for(const s of [p,o]){s.board=E.empty();[0,1,2,3,4].forEach((k,i)=>s.board[12][i]=E.tile(k));s.board[11][0]=E.tile(4);s.board[11][1]=E.tile(3);s.board[11][2]=E.tile(5);s.active={col:5,row:-3,tiles:[E.tile(1),E.tile(0),E.tile(5)]};E.pushPower(s,{type:'medusa',kind:2});E.pushPower(s,{type:'rainbow',kind:0});E.pushPower(s,{type:'shuffle',kind:1});E.pushPower(s,{type:'shuffleAttack',kind:3});E.pushPower(s,{type:'offensive',kind:0});}}
async function begin(selected=mode,test=false){
 if(!ready()||inGame())return;
 leasePending=true;paint();
 try{
  if(server){try{await T.profile();}catch(_){}}
  if(paused||doc.hidden||root.GridAccountBetaLocked)return;
  if(T.read()<MIN_TIME){root.location.assign('./arcade.html#time-towers');return;}
  mode=selected;trial=test;best=bestFor(mode);duel=mode==='duel'?E.createDuel():null;state=duel?duel.players[0]:E.create(Date.now(),mode);
  if(duel&&trial)seedTrial(duel);boardSwipe=null;effect=null;powerTravel=null;miniEffect=null;miniQueue=[];miniPacket=duel?E.packet(duel.players[1]):null;hold=null;notice='';noticeUntil=0;goUntil=0;
  owner=makeOwner();
  const now=performance.now();last=lastTick=now;countStart=now;botDue=now+4250;
  // Menus and the Duel countdown do not consume Arcade Time.
  phase='countdown';
  $('twCount').textContent=duel?'5':'…';if(duel){$('twCountdown').hidden=false;paintMini(now);}
 }finally{leasePending=false;paint();}
 if(!duel&&phase==='countdown')void startGame();
}
async function startGame(){
 if(leasePending||phase!=='countdown'||!owner||paused||doc.hidden||root.GridAccountBetaLocked)return;
 const id=owner,epoch=leaseEpoch;leasePending=true;paint();
 try{
  let ok=false;try{ok=await T.begin(id);}catch(_){}
  if(owner!==id||epoch!==leaseEpoch||phase!=='countdown'){if(ok)void T.stop(id);return;}
  if(paused||doc.hidden||root.GridAccountBetaLocked){if(ok)await T.pause(id);releaseGame();phase='menu';state=null;duel=null;return;}
  if(!ok||!T.canPlay(id)){const low=T.read()<MIN_TIME;releaseGame();phase='menu';state=null;duel=null;$('twMenuStatus').textContent=low?minimumNotice:'Unable to start. Please check your connection and try again.';return;}
  $('twMenuStatus').textContent='';
  const now=performance.now();phase='playing';last=lastTick=now;botDue=now+4250;goUntil=duel?now+500:0;$('twCount').textContent='GO';
 }finally{leasePending=false;paint();}
}
function bot(now){
 if(!duel||now<botDue||duel.result!==null)return;const o=duel.players[1];
 const power=o.vault.at(-1),target=['offensive','medusa','shuffleAttack'].includes(power?.type)?'opponent':'self';if(E.canPower(o,state,target))E.dispatch(duel,1,'power',target);
 if(duel.result===null){const plan=E.chooseBot(o);if(plan){for(let i=0;i<plan.rot;i++)E.dispatch(duel,1,'rotate');while(o.active.col!==plan.col&&E.dispatch(duel,1,'move',Math.sign(plan.col-o.active.col))){} }E.dispatch(duel,1,'drop');}
 botDue=now+Math.max(1500,E.interval(o)*5);sync(now);if(duel.result!==null){finish(duel.result);return;}paint();
}
function back(){releaseGame();root.location.assign('./arcade.html');}
function add(){releaseGame();root.location.assign('./arcade.html#time-towers');}
$('twStart').addEventListener('click',()=>begin('towers'));$('twPowerStart').addEventListener('click',()=>begin('power'));$('twDuelStart').addEventListener('click',()=>begin('duel'));$('twAttackTest').addEventListener('click',()=>begin('duel',true));$('twReplay').addEventListener('click',()=>begin(mode,trial));$('twModes').addEventListener('click',()=>{phase='menu';state=null;duel=null;mode='towers';effect=null;paint();});$('twBack').addEventListener('click',back);$('twAdd').addEventListener('click',add);$('twMenuAdd').addEventListener('click',add);
for(const [id,action,arg] of [['twLeft','move',-1],['twRight','move',1],['twRotate','rotate']])$(id).addEventListener('click',()=>act(action,arg));
$('twAttack').addEventListener('click',()=>activate('opponent'));$('twDefend').addEventListener('click',()=>activate('self'));
$('twVault').addEventListener('click',activateStack);
$('twVault').addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();ev.stopPropagation();if(!ev.repeat)activateStack();}});
// A deliberate tap or swipe acts only on the column active at touch-down.
function cancelSwipe(){boardSwipe=null;}
function gridGesture(dx,dy,width,height,duration,travel){
 if(duration>850)return null;
 const horizontal=Math.max(22,Math.min(40,width/6*.7));
 const vertical=Math.max(28,Math.min(44,height/13));
 const ax=Math.abs(dx),ay=Math.abs(dy);
 if(dy>=vertical&&dy>=ax*1.5)return ['drop'];
 if(ax>=horizontal&&ax>=ay*1.5)return ['move',Math.sign(dx)];
 if(duration<=300&&Math.hypot(dx,dy)<=12&&travel<=12)return ['rotate'];
 return null;
}
board.addEventListener('pointerdown',ev=>{if(ev.isPrimary===false){cancelSwipe();return;}if(!permitted()||effect||hold||!state?.active||ev.button!==0)return;if(ev.pointerType!=='touch'&&ev.pointerType!=='pen')return;boardSwipe={id:ev.pointerId,x:ev.clientX,y:ev.clientY,at:performance.now(),piece:state.active,travel:0};board.setPointerCapture?.(ev.pointerId);});
board.addEventListener('pointermove',ev=>{const s=boardSwipe;if(s&&s.id===ev.pointerId)s.travel=Math.max(s.travel,Math.hypot(ev.clientX-s.x,ev.clientY-s.y));});
board.addEventListener('pointerup',ev=>{
 const s=boardSwipe;if(!s||s.id!==ev.pointerId)return;cancelSwipe();
 if(!permitted()||effect||hold||state?.active!==s.piece||performance.now()-s.at>850)return;
 const action=gridGesture(ev.clientX-s.x,ev.clientY-s.y,board.clientWidth||0,board.clientHeight||0,performance.now()-s.at,s.travel);
 if(action){lastTouch=null;act(...action);}
});
for(const type of ['pointercancel','lostpointercapture'])board.addEventListener(type,ev=>{if(boardSwipe?.id===ev.pointerId)cancelSwipe();});
doc.addEventListener('pointerdown',ev=>{if(ev.isPrimary===false||ev.target?.closest?.('button'))cancelSwipe();});
function release(){hold=null;}
function press(id){if(!permitted()||effect||hold)return;const placed=state.placed;act('step');if(phase==='playing'&&state.placed===placed&&!effect){const now=performance.now();hold={id,since:now,next:now+E.interval(state)/3,placed};last=now;}}
const dropButton=$('twDrop');let lastPointer=-Infinity;dropButton.addEventListener('pointerdown',ev=>{if(ev.button!==undefined&&ev.button!==0)return;ev.preventDefault();lastPointer=performance.now();dropButton.setPointerCapture?.(ev.pointerId);press(ev.pointerId);});
for(const type of ['pointerup','pointercancel','lostpointercapture'])dropButton.addEventListener(type,release);
dropButton.addEventListener('click',ev=>{if(ev.detail===0&&performance.now()-lastPointer>500)act('step');});
$('twEnd').addEventListener('click',()=>finish());
root.addEventListener('keydown',ev=>{if(ev.key==='ArrowDown'||ev.key===' '){ev.preventDefault();if(!ev.repeat)press('keyboard');return;}if(ev.key==='p'&&phase==='playing'){ev.preventDefault();activate(['offensive','medusa','shuffleAttack'].includes(state.vault.at(-1)?.type)?'opponent':'self');return;}const actions={ArrowLeft:['move',-1],ArrowRight:['move',1],ArrowUp:['rotate']},a=actions[ev.key];if(a&&phase==='playing'){ev.preventDefault();act(...a);}});
root.addEventListener('keyup',ev=>{if(ev.key==='ArrowDown'||ev.key===' ')release();});root.addEventListener('pointerup',release);root.addEventListener('pointercancel',release);root.addEventListener('blur',()=>{release();cancelSwipe();});
function suspend(){release();cancelSwipe();if(!paused){paused=true;if(phase==='playing'&&owner)void T.pause(owner);else if(phase==='countdown'&&leasePending){releaseGame();phase='menu';state=null;duel=null;}}last=0;}
async function resume(){
 if(doc.hidden||root.GridAccountBetaLocked)return;
 if(paused){
  if(phase==='playing'&&owner){
   const id=owner,epoch=leaseEpoch;if(leasePending)return;leasePending=true;
   try{let ok=false;try{ok=await T.resume(id);}catch(_){}
    if(owner!==id||epoch!==leaseEpoch)return;
    if(doc.hidden){if(ok)void T.pause(id);return;}
    if(!ok||!T.canPlay(id)){paused=false;finish('interrupted');return;}
   }finally{leasePending=false;}
  }else if(server&&!leasePending&&!leaseEnding){try{await T.profile();}catch(_){}}
  if(doc.hidden||root.GridAccountBetaLocked)return;paused=false;
 }
 const now=performance.now();last=lastTick=now;botDue=now+Math.max(1500,state?E.interval(state)*5:4250);if(phase==='countdown')countStart=now;if(effect)effect.until=now+(effect.stage==='flash'?duration(effect.waves[effect.index]):fallDuration());if(miniEffect)miniEffect.until=now+320;paint();
}
doc.addEventListener('visibilitychange',()=>doc.hidden?suspend():resume());root.addEventListener('pagehide',suspend);root.addEventListener('pageshow',resume);
setInterval(()=>{if(paused||leasePending||root.GridAccountBetaLocked)return;if(phase==='playing'&&!T.canPlay(owner)){finish('interrupted');return;}clock();const now=performance.now();if(phase==='countdown'){const left=duel?5-Math.floor((now-countStart)/1000):0;if(left<=0)void startGame();else $('twCount').textContent=String(left);return;}if(phase==='playing'){
 const dt=Math.max(0,Math.min(500,now-lastTick));lastTick=now;
 if(duel){E.advanceDuel(duel,dt);sync(now);if(duel.result!==null){finish(duel.result);return;}bot(now);advanceMini(now);}else state.elapsed+=dt;
 if(phase!=='playing')return;if(powerTravel){powerTravel.remaining-=dt;if(powerTravel.remaining<=0){powerTravel=null;$('twPowerLink').classList?.remove('twEnergised');}}if(beamUntil&&now>=beamUntil){board.classList?.remove('twUnderAttack');mini.classList?.remove('twUnderAttack');beamUntil=0;}
 if(goUntil&&now>=goUntil){goUntil=0;$('twCountdown').hidden=true;}
 if(effect){advanceEffect(now);return;}
 if(hold&&hold.placed===state.placed&&now>=hold.next){hold.next=now+E.interval(state)/3;last=now;act('step');}
 else if(!hold&&now-last>=E.interval(state)){last=now;act('step');}
 if(noticeUntil&&now>=noticeUntil){noticeUntil=0;paint();}
 }else{for(const id of ['twStart','twPowerStart','twDuelStart','twAttackTest'])$(id).disabled=!ready();$('twMenuAdd').hidden=T.read()>=MIN_TIME;updateResultActions();}},40);
paint();
if(server)setInterval(()=>{if(!doc.hidden&&!inGame()&&!leasePending&&!leaseEnding&&!root.GridAccountBetaLocked)void T.profile().then(paint).catch(()=>{});},15000);
  // One automatic play per document. Tapping or keyboard activation replays it.
  {const logo=$('twHomeLogo'),motion=root.matchMedia?.('(prefers-reduced-motion: reduce)');
    const play=()=>{if(logo.hidden||motion?.matches||doc.hidden)return;logo.classList.remove('is-playing');void logo.offsetWidth;logo.classList.add('is-playing');};
    logo.addEventListener('click',play);
    logo.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();play();}});
    logo.addEventListener('animationend',ev=>{if(ev.animationName==='twLogoBrand5')logo.classList.remove('is-playing');});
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
})(globalThis,document);
