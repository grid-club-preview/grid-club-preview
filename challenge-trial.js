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
 shell.append(el('p',attempt.game==='dot'?'Connect matching dots and fill every square.':'Slide coloured blocks through matching exits. Resolve special pairs before they can exit.','abHint'),meta,boardWrap,controls,notice,submit,el('small','The server clock continues when you leave. No hints or extra rewards in this trial.','abHint'));container.replaceChildren(shell);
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
  const n=level.size,board=el('canvas',undefined,'cfTrialDot');board.width=board.height=900;board.setAttribute('role','img');board.setAttribute('aria-label','Dot Trails puzzle grid');boardWrap.append(board);
  const undo=btn('Undo',()=>{if(won||pointer!==null||!current())return;C.undo(g);persist();render();});controls.append(undo);
  function persist(){save({game:'dot',state:C.serialize(g)});}
  function render(){
   root.GridPuzzleBoards.drawDot({ctx:board.getContext('2d'),side:board.width,size:n,game:g,core:C,colours:root.GridPuzzleBoards.dotColours});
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
  const W=E.width(config),H=E.height(config),board=el('div',undefined,'boBoard');boardWrap.classList.add('boBoardWrap');board.style.aspectRatio=W+'/'+H;boardWrap.append(board);
  const moves=el('div',undefined,'cfTrialMoves'),undo=btn('Undo',()=>{if(won||!history.length||!current())return;replay({type:'undo'});events.push({type:'undo'});selected=null;persist();render();});controls.append(undo,moves);
  function persist(){save({game:'blocks',events});}
  function commit(a){if(won||!current()||events.length>=20000)return;const before=state,pending=state.filter(b=>b?.special).length,ev={type:'slide',i:a.i,dx:a.dx,dy:a.dy,k:a.k,out:!!a.out};replay(ev);events.push(ev);selected=null;persist();render();
   if(!E.won(state)){
    const powered=state.findIndex((b,i)=>b?.powered&&!before[i]?.powered);
    if(powered>=0){const b=state[powered],el=board.querySelector('[data-i="'+powered+'"]');if(el&&el.animate&&!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches){const w=1+Math.max(...b.c.map(q=>q[0])),h=1+Math.max(...b.c.map(q=>q[1]));el.style.transformOrigin=((b.pivot[0]+.5)/w*100)+'% '+((b.pivot[1]+.5)/h*100)+'%';el.animate([{transform:'rotate('+(-90*(b.turn||1))+'deg)'},{transform:'rotate(0deg)'}],{duration:260,easing:'ease-out'});}notice.textContent='Motor activated!';}
    else if(state.filter(b=>b?.special).length<pending)notice.textContent='Pair resolved! The piece is now removable.';
    showPendingMotor();
   }
   check();}
  function check(){if(E.won(state)){persist();complete({events});render();}}
  const dirs=[[1,0,'Right'],[-1,0,'Left'],[0,1,'Down'],[0,-1,'Up']];
  function moveButtons(){moves.replaceChildren();if(won||selected===null||!state[selected])return;for(const [dx,dy,label] of dirs)for(const a of E.actions(config,state,selected,dx,dy)){const b=btn(a.out?'Exit '+label:label+' '+a.k,()=>commit(a),'cfTrialMove');b.dataset.action=JSON.stringify({i:a.i,dx:a.dx,dy:a.dy,k:a.k,out:!!a.out});moves.append(b);}}
  function render(){
   root.GridPuzzleBoards.drawBlocks({board,p:config,s:state,E,selected});
   for(const piece of board.querySelectorAll('.boPiece'))piece.onclick=()=>{if(!won){selected=Number(piece.dataset.i);render();}};
   const progress=E.progress(state,history);counter.textContent=progress.out+'/'+progress.total+' out · '+events.length+' moves';undo.disabled=won||!history.length;moveButtons();showPendingMotor();
  }
  function showMotorArea(i){
   for(const node of board.querySelectorAll('.boMotorArea'))node.remove();
   const m=state[i];if(!m||m.special!=='motor')return;
   const bi=state.findIndex(b=>b?.special==='battery'&&b.pair===m.pair&&E.motorContact(m,b)),r=E.rotationArea(config,state,i,m.turn||1,bi);if(!r)return;
   for(const [x,y] of r.required){if(x<0||x>=W||y<0||y>=H)continue;const node=el('span',undefined,'boMotorArea'+(r.blocked.some(q=>q[0]===x&&q[1]===y)?' boMotorBlocked':''));Object.assign(node.style,{left:x/W*100+'%',top:y/H*100+'%',width:100/W+'%',height:100/H+'%'});board.append(node);}
   notice.textContent=r.blocked.length?'Rotation blocked! Clear the highlighted squares.':'Bring the battery to the motor.';
  }
  function showPendingMotor(){for(let i=0;i<state.length;i++){const m=state[i];if(m?.special==='motor'&&state.some(b=>b?.special==='battery'&&b.pair===m.pair&&E.motorContact(m,b))){showMotorArea(i);break;}}}
  function clearDrag(){if(!drag)return;const d=drag;drag=null;if(d.el){d.el.style.transform='';d.el.style.zIndex='';}if(board.hasPointerCapture?.(d.id))board.releasePointerCapture(d.id);}
  function select(i){selected=i;for(const piece of board.querySelectorAll('.boPiece')){const on=Number(piece.dataset.i)===i;piece.classList.toggle('boSelected',on);piece.setAttribute('aria-pressed',String(on));}moveButtons();}
  board.addEventListener('pointerdown',ev=>{const a=ev.target.closest('.boPiece');if(!a||won||!current()||drag||!ev.isPrimary||ev.button!==0)return;const i=Number(a.dataset.i),b=state[i];select(i);if(!b)return;if(b.special==='motor'){showMotorArea(i);return;}if(b.m==='fixed'||b.m==='pivot'){notice.textContent=b.special==='lock'?'Bring the key next to this block.':b.special==='ice'?'Bring the heat block next to the ice.':'This obstacle cannot move.';return;}ev.preventDefault();const unit=board.clientWidth/W;drag={i,el:a,id:ev.pointerId,x:ev.clientX/unit,y:ev.clientY/unit,axis:null,a:null,sign:0,unit};a.style.zIndex='5';board.setPointerCapture(ev.pointerId);});
  function update(ev,finish=false){
   if(!drag||drag.id!==ev.pointerId||!current())return;
   const d=drag,x=ev.clientX/d.unit,y=ev.clientY/d.unit;
   for(let k=0;k<8&&drag===d;k++){
    const plan=E.dragPlan(config,state,d,x,y,finish);
    if(plan.commit){const a=plan.commit,old=state[d.i],pending=state.filter(b=>b?.special).length;if(d.el){d.el.style.transform='';d.el.style.zIndex='';}commit(a);
     if(plan.end||!state[d.i]||a.out||won||state[d.i].c!==old.c||state.filter(b=>b?.special).length!==pending){clearDrag();return;}
     d.x+=a.dx*a.k;d.y+=a.dy*a.k;d.axis=plan.nextAxis||null;d.a=null;d.sign=0;d.el=board.querySelector('[data-i="'+d.i+'"]');if(!d.el){clearDrag();return;}select(d.i);d.el.style.zIndex='5';continue;
    }
    if(plan.end){clearDrag();return;}const v=plan.preview;if(d.el)d.el.style.transform=v?'translate('+(v.x*d.unit)+'px,'+(v.y*d.unit)+'px)':'';if(finish)clearDrag();return;
   }
   if(finish)clearDrag();
  }
  board.addEventListener('pointermove',ev=>{const points=typeof ev.getCoalescedEvents==='function'?ev.getCoalescedEvents():[];for(const p of points)update(p);update(ev);});
  board.addEventListener('pointerup',ev=>{update(ev,true);clearDrag();});board.addEventListener('pointercancel',clearDrag);board.addEventListener('lostpointercapture',clearDrag);
  board.addEventListener('keydown',ev=>{const a=ev.target.closest('.boPiece'),dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[ev.key];if(!a||!dir||won)return;ev.preventDefault();const i=Number(a.dataset.i),move=E.actions(config,state,i,...dir)[0];if(move){commit(move);board.querySelector('[data-i="'+i+'"]')?.focus();}});
  cleanup=()=>{clearDrag();persist();};render();check();
 }
 return Object.freeze({dispose});
}
root.GridChallengeTrial=Object.freeze({mount});
})(globalThis);
