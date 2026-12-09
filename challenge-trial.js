/* Isolated trial play using the existing game engines; no wallet or progression writes. */
(function(root){'use strict';
const doc=root.document,NS='http://www.w3.org/2000/svg';
const colours=['#6ae7bb','#f2c96e','#8daef5','#ef91ac','#c5a6f3','#efaa72','#5dd9e4'],blockColours={mint:'#77dec0',gold:'#f0c96c'};
const el=(tag,text,cls)=>{const a=doc.createElement(tag);if(text!==undefined)a.textContent=text;if(cls)a.className=cls;return a;};
const svg=(tag,attrs)=>{const a=doc.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,String(v));return a;};
const btn=(text,fn,cls='abSecondary')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
function mount({container,attempt,who,client,active,onComplete}){
 if(attempt.engine_version!=='griddi-challenge-v1'||!['dot','blocks'].includes(attempt.game))throw Error('Trial game unavailable');
 const config=attempt.config,C=root.GridCore,E=root.BlocksOutEngine;
 if(!C||!E)throw Error('Puzzle engines unavailable');
 const store=root.GridPlayerStorage,key='griddi-challenge-attempt-v1:'+attempt.id;
 let disposed=false,pending=false,won=false,proof=null,cleanup=()=>{},confirmed=false;
 const current=()=>!disposed&&active()&&!root.GridAccountBetaLocked&&root.GridAccountPinnedPlayer===who.playerId;
 const save=data=>{if(confirmed)return;try{store?.setItem(key,JSON.stringify(data));}catch(_){}};
 let saved=null;try{saved=JSON.parse(store?.getItem(key)||'null');}catch(_){}
 const shell=el('section',undefined,'cfTrial'),meta=el('div',undefined,'cfTrialMeta'),clock=el('strong'),counter=el('strong');
 meta.append(counter,clock);const boardWrap=el('div',undefined,'cfTrialWrap'),controls=el('div',undefined,'cfTrialControls'),notice=el('p','','abHint');
 const submit=btn('Submit result ›',()=>void finish(),'cfPrimary');submit.hidden=true;
 shell.append(el('p',attempt.game==='dot'?'Connect matching dots and fill every square.':'Slide coloured blocks out through matching exits. Grey blocks remain on the board.','abHint'),meta,boardWrap,controls,notice,submit,el('small','The server clock continues when you leave. No hints or extra rewards in this trial.','abHint'));container.replaceChildren(shell);
 function tick(){clock.textContent=(Math.max(0,Date.now()-Date.parse(attempt.started_at))/1000).toFixed(1)+'s';if(Date.now()>=Date.parse(attempt.deadline)&&!won)notice.textContent='Challenge deadline reached. Results may no longer be accepted.';}
 let timer=root.setInterval(tick,250);tick();
 function dispose(){disposed=true;root.clearInterval(timer);cleanup();}
 async function finish(){
  if(!current()||pending||!won||!proof)return;pending=true;submit.disabled=true;notice.textContent='Verifying result…';
  try{
   const {data:s,error:e}=await client.auth.getSession();
   if(e||s.session?.user?.id!==who.playerId||s.session.user.is_anonymous!==false||!current())throw Error('Account changed');
   const {data,error}=await client.functions.invoke('challenge-proof',{body:{expectedPlayer:who.playerId,attemptId:attempt.id,version:'griddi-challenge-v1',proof}});
   if(error||!data?.verified)throw Error('Result not confirmed. Reconnect and retry the same result.');
   if(!current())return;confirmed=true;
   try{store?.removeItem(key);}catch(_){}
   notice.textContent='Result verified';root.clearInterval(timer);await onComplete(data);
  }catch(e){if(current()){notice.textContent=e.message;submit.hidden=false;submit.textContent='Retry verification ›';}}
  finally{pending=false;if(current())submit.disabled=false;}
 }
 function complete(p){if(won)return;won=true;proof=p;submit.hidden=false;notice.textContent='Puzzle complete. Verifying…';void finish();}
 if(attempt.game==='dot'){
  const level={...config,solution:[]};let g=C.create(level),pointer=null;
  if(saved?.game==='dot'&&saved.state){const restored=C.restore({...saved.state,level});if(restored){g=restored;g.undo=[];g.finishedAt=null;C.resume(g);}}
  const n=level.size,board=svg('svg',{viewBox:'0 0 '+n+' '+n,role:'img','aria-label':'Dot Trails puzzle grid',class:'cfTrialDot'});boardWrap.append(board);
  const undo=btn('Undo',()=>{if(won||pointer!==null||!current())return;C.undo(g);persist();render();});controls.append(undo);
  function persist(){save({game:'dot',state:C.serialize(g)});}
  function render(){
   board.replaceChildren();
   for(let y=0;y<n;y++)for(let x=0;x<n;x++)board.append(svg('rect',{x:x+.025,y:y+.025,width:.95,height:.95,rx:.06,fill:C.isBlocked(level,{x,y})?'#425568':'#112936',stroke:'#315567','stroke-width':.04}));
   for(const pair of level.pairs){const path=g.paths[pair.id],colour=colours[pair.id%colours.length];if(path?.length>1)board.append(svg('polyline',{points:path.map(p=>(p.x+.5)+','+(p.y+.5)).join(' '),fill:'none',stroke:colour,'stroke-width':.31,'stroke-linecap':'round','stroke-linejoin':'round'}));for(const p of [pair.a,pair.b])board.append(svg('circle',{cx:p.x+.5,cy:p.y+.5,r:.28,fill:colour}));}
   counter.textContent=level.pairs.filter(p=>C.connected(g,p.id)).length+'/'+level.pairs.length+' pairs';undo.disabled=won||!g.undo.length;
  }
  const cell=ev=>{const r=board.getBoundingClientRect(),x=Math.floor((ev.clientX-r.left)*n/r.width),y=Math.floor((ev.clientY-r.top)*n/r.height);return x>=0&&y>=0&&x<n&&y<n?{x,y}:null;};
  function point(ev){const p=cell(ev);if(!p||g.drag===null)return;const last=g.paths[g.drag]?.at(-1);if(!last)return;if(last.x===p.x||last.y===p.y){const dx=Math.sign(p.x-last.x),dy=Math.sign(p.y-last.y),count=Math.abs(p.x-last.x)+Math.abs(p.y-last.y);for(let i=1;i<=count;i++)if(!C.move(g,{x:last.x+dx*i,y:last.y+dy*i}))break;}else C.move(g,p);render();}
  function end(ev){if(pointer!==ev.pointerId)return;point(ev);C.end(g);pointer=null;persist();render();check();}
  function check(){if(level.pairs.every(p=>C.connected(g,p.id))&&C.filled(g)===C.playableCells(level)){persist();complete({paths:g.paths});render();}}
  board.addEventListener('pointerdown',ev=>{if(won||!current()||pointer!==null||ev.button!==0)return;const p=cell(ev);if(p&&C.begin(g,p)){ev.preventDefault();pointer=ev.pointerId;board.setPointerCapture(pointer);render();}});
  board.addEventListener('pointermove',ev=>{if(pointer===ev.pointerId){ev.preventDefault();point(ev);}});
  board.addEventListener('pointerup',end);
  board.addEventListener('pointercancel',ev=>{if(pointer===ev.pointerId){C.end(g);pointer=null;persist();render();check();}});
  cleanup=()=>{if(pointer!==null){C.end(g);pointer=null;}persist();};
  render();check();
 }else{
  let state=E.copy(config.blocks),history=[],events=[],selected=null,drag=null;
  function replay(ev){if(E.won(state))throw Error('Already complete');if(ev.type==='undo'){if(!history.length)throw Error('Invalid undo');state=history.pop();return;}if(ev.type!=='slide'||!Number.isInteger(ev.i)||!Number.isInteger(ev.dx)||!Number.isInteger(ev.dy)||Math.abs(ev.dx)+Math.abs(ev.dy)!==1||!Number.isInteger(ev.k)||typeof ev.out!=='boolean')throw Error('Invalid slide');const a=E.actions(config,state,ev.i,ev.dx,ev.dy).find(x=>x.k===ev.k&&!!x.out===ev.out);if(!a)throw Error('Illegal move');history.push(E.copy(state));state=E.apply(state,a,config);}
  if(saved?.game==='blocks'&&Array.isArray(saved.events)&&saved.events.length<=20000)try{for(const ev of saved.events){replay(ev);events.push(ev);}}catch(_){state=E.copy(config.blocks);history=[];events=[];}
  const W=E.width(config),H=E.height(config),board=el('div',undefined,'cfTrialBlocks');board.style.aspectRatio=W+'/'+H;boardWrap.append(board);
  const moves=el('div',undefined,'cfTrialMoves'),undo=btn('Undo',()=>{if(won||!history.length||!current())return;replay({type:'undo'});events.push({type:'undo'});selected=null;persist();render();});controls.append(undo,moves);
  function persist(){save({game:'blocks',events});}
  function commit(a){if(won||!current()||events.length>=20000)return;const ev={type:'slide',i:a.i,dx:a.dx,dy:a.dy,k:a.k,out:!!a.out};replay(ev);events.push(ev);selected=null;persist();render();check();}
  function check(){if(E.won(state)){persist();complete({events});render();}}
  const dirs=[[1,0,'Right'],[-1,0,'Left'],[0,1,'Down'],[0,-1,'Up']];
  function moveButtons(){moves.replaceChildren();if(won||selected===null||!state[selected])return;for(const [dx,dy,label] of dirs)for(const a of E.actions(config,state,selected,dx,dy)){const b=btn(a.out?'Exit '+label:label+' '+a.k,()=>commit(a),'cfTrialMove');b.dataset.action=JSON.stringify({i:a.i,dx:a.dx,dy:a.dy,k:a.k,out:!!a.out});moves.append(b);}}
  function render(){
   board.replaceChildren();
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){const a=el('span',undefined,'cfTrialCell');Object.assign(a.style,{left:x*100/W+'%',top:y*100/H+'%',width:100/W+'%',height:100/H+'%'});board.append(a);}
   for(const gate of config.exits){const a=el('span',{left:'‹',right:'›',top:'↑',bottom:'↓'}[gate.side],'cfTrialExit cfTrialExit-'+gate.side);a.style.background=blockColours[gate.color]||'#b9c7d2';if(gate.side==='left'||gate.side==='right'){a.style.top=100*gate.start/H+'%';a.style.height=100*gate.width/H+'%';}else{a.style.left=100*gate.start/W+'%';a.style.width=100*gate.width/W+'%';}board.append(a);}
   state.forEach((b,i)=>{if(!b)return;const a=el('button',undefined,'cfTrialPiece'+(i===selected?' cfTrialSelected':''));a.type='button';a.dataset.i=String(i);a.setAttribute('aria-label',(b.target?b.color+' block':'Grey block')+' '+(i+1));const w=1+Math.max(...b.c.map(c=>c[0])),h=1+Math.max(...b.c.map(c=>c[1]));Object.assign(a.style,{left:b.x*100/W+'%',top:b.y*100/H+'%',width:w*100/W+'%',height:h*100/H+'%'});for(const [x,y] of b.c){const tile=el('span',undefined,'cfTrialPieceCell');Object.assign(tile.style,{left:x*100/w+'%',top:y*100/h+'%',width:100/w+'%',height:100/h+'%',background:b.target?(blockColours[b.color]||'#77dec0'):'#687b91'});a.append(tile);}a.append(el('span',b.m==='v'?'↕':b.m==='h'?'↔':'','cfTrialPieceMark'));a.onclick=()=>{if(!won){selected=i;render();}};board.append(a);});
   counter.textContent=events.length+' moves';undo.disabled=won||!history.length;moveButtons();
  }
  board.addEventListener('pointerdown',ev=>{const a=ev.target.closest('.cfTrialPiece');if(!a||won||!current()||drag||ev.button!==0)return;ev.preventDefault();drag={i:Number(a.dataset.i),x:ev.clientX,y:ev.clientY,id:ev.pointerId,unit:board.clientWidth/W};board.setPointerCapture(ev.pointerId);});
  board.addEventListener('pointerup',ev=>{if(!drag||drag.id!==ev.pointerId)return;const d=drag;drag=null;const x=(ev.clientX-d.x)/d.unit,y=(ev.clientY-d.y)/d.unit;if(Math.max(Math.abs(x),Math.abs(y))<.4){selected=d.i;render();return;}const horizontal=Math.abs(x)>=Math.abs(y),dx=horizontal?Math.sign(x):0,dy=horizontal?0:Math.sign(y),length=Math.abs(horizontal?x:y);const a=E.actions(config,state,d.i,dx,dy).filter(a=>length>=a.k-(a.out ? .15 : .5)).at(-1);if(a)commit(a);else{selected=d.i;render();}});
  board.addEventListener('pointercancel',()=>{drag=null;});cleanup=persist;render();check();
 }
 return Object.freeze({dispose});
}
root.GridChallengeTrial=Object.freeze({mount});
})(globalThis);
