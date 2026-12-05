/* Towers single-player prototype; shared Arcade clock, local records. */
(function(root,doc){'use strict';
const E=root.TowersEngine,T=root.GridClubCredits.arcadeTime,$=id=>doc.getElementById(id);
const owner=root.crypto.randomUUID?root.crypto.randomUUID():Array.from(root.crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const storage=()=>root.GridPlayerStorage||localStorage,key='griddi-towers-best-v1';
let state=null,phase='menu',paused=!!doc.hidden,last=0,best=0;
try{best=Math.max(0,Number(storage().getItem(key))||0);}catch(_){}
if(!paused&&!T.begin(owner)){root.location.replace('./arcade.html#time-towers');return;}
if(paused&&T.read()<=0){root.location.replace('./arcade.html#time-towers');return;}
const board=$('towersBoard'),cells=Array.from({length:E.W*E.H},()=>{const el=doc.createElement('div');el.className='twCell';board.append(el);return el;});
function clock(){const ms=T.read(),d=T.indicator(ms);$('twTime').textContent=T.format(ms);$('twDial').style.background='conic-gradient(from 0deg,#46383f '+((1-d.fraction)*360)+'deg,var(--'+d.tone+') 0deg)';return ms;}
function tile(el,v,extra=''){el.className='twCell'+(v?' filled kind'+v.kind+(v.charged?' charged':''):'')+(extra?' '+extra:'');el.textContent=v?E.LETTERS[v.kind]:'';el.setAttribute('aria-label',v?E.LETTERS[v.kind]+(v.charged?' charged':''):'Empty');}
function paint(){
 clock();$('twScore').textContent=state?.score||0;$('twBest').textContent=best;$('twMenuBest').textContent=best;$('twWords').textContent=state?.words||0;
 $('twMenu').hidden=phase!=='menu';$('twGame').hidden=phase==='menu';$('twResult').hidden=phase!=='over'&&phase!=='expired';$('twControls').hidden=phase!=='playing';$('twEnd').hidden=phase!=='playing';
 $('twStart').disabled=paused||root.GridAccountBetaLocked||!T.canPlay(owner);$('twMenuAdd').hidden=T.canPlay(owner)||paused;
 $('twReplay').hidden=phase==='expired'||!T.canPlay(owner);$('twAdd').hidden=T.canPlay(owner)&&phase!=='expired';
 if(!state)return;
 const landing=E.landing(state);
 cells.forEach((el,i)=>{const r=Math.floor(i/E.W),c=i%E.W,a=state.active;let v=state.board[r][c],extra='';if(!v&&a&&c===a.col&&r>=landing&&r<landing+3){v=a.tiles[r-landing];extra='landing';}if(a&&c===a.col&&r>=a.row&&r<a.row+3){v=a.tiles[r-a.row];extra='falling';}tile(el,v,extra);});
 $('twNext').replaceChildren();state.next.forEach(v=>{const e=doc.createElement('div');tile(e,v);$('twNext').append(e);});
 $('twVault').replaceChildren();for(let i=0;i<E.MAX_POWERS;i++){const el=doc.createElement('div'),p=state.vault[state.vault.length-1-i];el.className='twPower'+(p?(p.type==='griddi'?' griddi':' kind'+p.kind):' vacant')+(p&&i===0?' available':'');el.textContent=p?(p.type==='griddi'?'G':'⚡'+E.LETTERS[p.kind]):'·';if(p)el.setAttribute('aria-label',p.type==='griddi'?'GRIDDI row clear':'Electric '+E.LETTERS[p.kind]);$('twVault').append(el);}
 $('twPower').disabled=phase!=='playing'||paused||!E.canPower(state);
 const w=state.waves;$('twFeedback').textContent=w.length?(w.length>1?'Cascade ×'+w.length:w[0].words?'GRIDDI!':'Colour match!'):'';
}
function finish(expired=false){if(phase!=='playing')return;phase=expired?'expired':'over';state.active=null;
 if(state.score>best){try{storage().setItem(key,String(state.score));best=state.score;}catch(_){}}
 $('twResultTitle').textContent=expired?'Arcade time is up':state.status==='over'?'Tower full!':'Game ended';$('twResultText').textContent='Score '+state.score+' · '+state.words+' GRIDDI';paint();}
function permitted(){if(phase!=='playing'||paused||root.GridAccountBetaLocked||doc.hidden)return false;if(!T.canPlay(owner)){finish(true);return false;}return true;}
function act(fn){if(!permitted())return;fn(state);if(state.status==='over')finish();else paint();}
function begin(){if(paused||doc.hidden||root.GridAccountBetaLocked||!T.canPlay(owner)||phase==='playing')return;state=E.create();phase='playing';last=performance.now();paint();}
function back(){T.stop(owner);root.location.assign('./arcade.html');}
function add(){T.stop(owner);root.location.assign('./arcade.html#time-towers');}
$('twStart').addEventListener('click',begin);$('twReplay').addEventListener('click',begin);$('twBack').addEventListener('click',back);$('twAdd').addEventListener('click',add);$('twMenuAdd').addEventListener('click',add);
for(const [id,fn] of [['twLeft',s=>E.move(s,-1)],['twRight',s=>E.move(s,1)],['twRotate',E.rotate],['twDown',E.step],['twDrop',E.drop],['twPower',E.usePower]])$(id).addEventListener('click',()=>act(fn));
$('twEnd').addEventListener('click',()=>{if(phase==='playing')finish();});
root.addEventListener('keydown',ev=>{const fn={ArrowLeft:s=>E.move(s,-1),ArrowRight:s=>E.move(s,1),ArrowUp:E.rotate,ArrowDown:E.step,' ':E.drop,p:E.usePower}[ev.key];if(fn&&phase==='playing'){ev.preventDefault();act(fn);}});
function suspend(){if(!paused){paused=true;T.stop(owner);}last=0;}
function resume(){if(doc.hidden||root.GridAccountBetaLocked)return;if(paused){paused=false;T.begin(owner);}last=performance.now();paint();}
doc.addEventListener('visibilitychange',()=>doc.hidden?suspend():resume());root.addEventListener('pagehide',suspend);root.addEventListener('pageshow',resume);
setInterval(()=>{if(paused||root.GridAccountBetaLocked)return;const ms=clock();if(phase==='playing'){if(!T.canPlay(owner)){finish(true);return;}const now=performance.now();if(now-last>=E.interval(state)){last=now;act(E.step);}}else if(!ms||!T.canPlay(owner)){if(phase==='over'){$('twReplay').hidden=true;$('twAdd').hidden=false;}else if(phase==='menu'){$('twStart').disabled=true;$('twMenuAdd').hidden=false;}}},80);
paint();
})(globalThis,document);
