/* Starting Grid: rendering, input and prototype entry adapter. */
(function app(root,doc){
  'use strict';
  const Catalog=root.StartingGridEngine,C=root.GridClubCredits.prototypeArcade;
  let E=Catalog.createRaceFor('beginner','club'), trackId='beginner', carId='club', buying=false;
  const legacyKey='griddi-starting-grid-best-'+Catalog.RULES;
  const oldKey=(t,c)=>t==='beginner'&&c==='club'?legacyKey:legacyKey+':'+t+':'+c;
  const key=(t,c)=>c==='club'?oldKey(t,c):'griddi-starting-grid-best-'+Catalog.rulesFor(c)+':'+t+':'+c;
  const raceKey=(t,c)=>key(t,c)+':race:'+Catalog.raceLaps[t];
  const $=id=>doc.getElementById(id), canvas=$('track'), surface=$('trackSurface'), ctx=canvas.getContext('2d');
  if(!ctx){$('status').textContent='Your browser cannot draw this game.';return;}
  let best=null,s=null,mode='menu',raf=0,previous=0,acc=0,countdown=0,starting=false,flagUntil=0;
  const held=new Map();
  const active=()=>mode==='race'||mode==='countdown';
  function setRaceUI(on){
    if(on&&doc.activeElement&&typeof doc.activeElement.blur==='function')doc.activeElement.blur();
    if(on)root.getSelection?.()?.removeAllRanges();
    doc.body.classList.toggle('sg-racing',on);
    doc.body.classList.toggle('sg-setup',!on);
    $('raceBests').hidden=!on;
    if(!on){flagUntil=0;showSignal(null);}
    $('raceHeader').hidden=on;
    $('menu').hidden=on;$('menu').inert=on;
    $('controls').hidden=!on;
  }
  function showSignal(phase){
    const layer=$('startSignal'),number=$('signalNumber'),flag=$('startFlag');
    layer.hidden=phase===null;
    layer.classList.toggle('opaque',phase===3||phase===2);
    layer.classList.toggle('flag-phase',phase==='flag');
    number.hidden=typeof phase!=='number';
    number.textContent=typeof phase==='number'?String(phase):'';
    flag.hidden=phase!=='flag';
  }
  // Prevent WebKit long-press selection/callouts, scrolling, accidental navigation
  // and activation of anything except the two steering controls while racing.
  for(const type of ['contextmenu','selectstart','dragstart','touchmove']){
    doc.addEventListener(type,ev=>{if(active()&&ev.cancelable)ev.preventDefault();},{capture:true,passive:false});
  }
  doc.addEventListener('click',ev=>{if(active()&&!ev.target.closest?.('#brake,#accelerate')){ev.preventDefault();ev.stopImmediatePropagation();}},true);
  doc.addEventListener('gesturestart',ev=>{if(active()&&ev.cancelable)ev.preventDefault();},{capture:true,passive:false});
  function readBest(t=trackId,c=carId){try{const b=JSON.parse(localStorage.getItem(key(t,c))||'null');return Catalog.createFor(t,c).validBest(b)?b:null;}catch(_){return null;}}
  function readRace(t=trackId,c=carId){
    const e=Catalog.createRaceFor(t,c);
    try{const b=JSON.parse(localStorage.getItem(raceKey(t,c))||'null');if(e.validRace(b))return b;}catch(_){}
    if(e.laps===1){const b=readBest(t,c);if(b)return {rules:e.RULES,circuitId:t,carId:c,laps:1,raw:b.raw,bumps:b.bumps,score:b.score,splits:[{raw:b.raw,bumps:b.bumps,score:b.score}]};}
    return null;
  }
  function unlocked(t){const i=Catalog.circuits.findIndex(x=>x.id===t);if(i<0)return false;for(let j=0;j<i;j++){const p=Catalog.circuits[j];if(!Catalog.cars.some(c=>{const b=readBest(p.id,c.id);if(b&&b.score<=p.qualify)return true;try{const old=JSON.parse(localStorage.getItem(oldKey(p.id,c.id))||'null'),e=Catalog.createFor(p.id,c.id);return old&&old.rules==='starting-grid-1'&&e.validBest({...old,rules:e.RULES})&&old.score<=p.qualify;}catch(_){return false;}}))return false;}return true;}
  function option(select,value,label,disabled=false){const o=doc.createElement('option');o.value=value;o.textContent=label;o.disabled=disabled;select.append(o);}
  function refreshCatalog(){
    const tracks=$('circuit'),cars=$('vehicle');tracks.replaceChildren();cars.replaceChildren();
    for(const t of Catalog.circuits)option(tracks,t.id,t.name.replace(/ Circuit$/i,'')+(unlocked(t.id)?'':' · Locked'),!unlocked(t.id));
    for(const c of Catalog.cars)option(cars,c.id,c.name+(C.ownsCar(c.id)?'':' · ◉ '+c.price));
    tracks.value=trackId;cars.value=carId;
    $('circuitInfo').textContent=E.laps+' lap'+(E.laps===1?'':'s')+' · '+E.circuit.description+(E.circuit.qualify?' · Qualifying lap: '+fmt(E.circuit.qualify)+' or faster':' · Final circuit');
    $('carInfo').textContent=E.vehicle.description;
    $('carSpeed').textContent=E.gears[E.maxGear-1];
    $('carGears').textContent=E.maxGear;
    $('carSteering').textContent=E.vehicle.turn.toFixed(2);
    const owned=C.ownsCar(carId);
    $('buyCar').hidden=owned;$('buyCar').disabled=buying||starting||C.quote('starting-grid').balance<E.vehicle.price;
    $('buyCar').textContent='Unlock · ◉ '+E.vehicle.price;
    $('selection').textContent=E.circuit.name+' · '+E.vehicle.name;
    drawPreview();drawCarPreview();
    renderBoard();
  }
  function drawPreview(){
    const c=$('coursePreview'),p=c.getContext('2d');if(!p)return;
    p.setTransform(1,0,0,1,0,0);p.fillStyle='#1b413b';p.fillRect(0,0,c.width,c.height);
    const scale=Math.min(c.width/E.W,c.height/E.H);
    p.setTransform(scale,0,0,scale,(c.width-E.W*scale)/2,(c.height-E.H*scale)/2);
    p.lineJoin='round';
    const path=()=>{p.beginPath();E.track.forEach((v,i)=>i?p.lineTo(v.x,v.y):p.moveTo(v.x,v.y));p.closePath();};
    path();p.strokeStyle='#c1d3ce';p.lineWidth=E.HALF*2+6;p.stroke();
    path();p.strokeStyle='#364454';p.lineWidth=E.HALF*2;p.stroke();
    path();p.strokeStyle='#9ca9b2';p.lineWidth=3;p.setLineDash([8,12]);p.stroke();p.setLineDash([]);
    const start=E.create();
    p.save();p.translate(start.x,start.y);p.rotate(start.a);
    p.fillStyle='#f0f6f3';p.fillRect(-5,-E.HALF,10,E.HALF*2);
    p.fillStyle=E.vehicle.color;p.fillRect(-12,-7,24,14);p.restore();
  }
  function drawCarPreview(){
    const c=$('carPreview'),p=c.getContext('2d');if(!p)return;
    const v=E.vehicle,shape=v.id;
    p.setTransform(c.width/240,0,0,c.height/240,0,0);
    p.fillStyle='#1e3041';p.fillRect(0,0,240,240);
    // A different top-down silhouette for each garage entry, in its race colour.
    const rect=(x,y,w,h,color,r=5)=>{p.fillStyle=color;p.beginPath();p.roundRect(x,y,w,h,r);p.fill();};
    const poly=(points,color)=>{p.fillStyle=color;p.beginPath();points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));p.closePath();p.fill();};
    p.fillStyle='#293e50';p.beginPath();p.ellipse(120,120,87,105,0,0,Math.PI*2);p.fill();
    p.fillStyle='#172535';p.beginPath();p.ellipse(125,126,54,91,0,0,Math.PI*2);p.fill();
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
  function renderBoard(){
    const table=$('boardRows');table.replaceChildren();
    const filter=$('carFilter').value;
    const race=$('recordType').value==='race';
    const rows=Catalog.cars.filter(c=>filter==='all'||filter===c.id).map(c=>({c,b:race?readRace(trackId,c.id):readBest(trackId,c.id)})).filter(x=>x.b).sort((a,b)=>a.b.score-b.b.score||a.b.bumps-b.b.bumps);
    for(const [i,{c,b}] of rows.entries()){const tr=doc.createElement('tr');for(const v of [i+1,c.name,fmt(b.score),'+'+fmt(b.bumps*E.PENALTY)]){const td=doc.createElement('td');td.textContent=v;tr.append(td);}table.append(tr);}
    $('noRecords').hidden=rows.length>0;
  }
  function selectRace(){
    if(starting||buying||mode==='race'||mode==='countdown')return;
    const t=$('circuit').value,c=$('vehicle').value;
    if(!unlocked(t)||!Catalog.cars.some(v=>v.id===c))return;
    trackId=t;carId=c;E=Catalog.createRaceFor(t,c);best=readBest();s=null;mode='menu';$('result').textContent='';$('splits').replaceChildren();$('status').textContent='Beat your best lap.';quote();hud();draw();
  }
  async function buy(){
    if(buying||starting||C.ownsCar(carId))return;
    const c=carId;buying=true;quote();
    try{const fn=()=>C.unlockCar(c),r=navigator.locks?await navigator.locks.request('griddi-prototype-arcade-entry',fn):fn();$('status').textContent=r.ok?'Car unlocked!':r.reason==='insufficient'?'Not enough Club Credits.':'Unlock could not be saved.';}catch(_){$('status').textContent='Unable to unlock car.';}finally{buying=false;quote();}
  }
  function fmt(ms){return (ms/1000).toFixed(2)+' s';}
  function quote(){
    const q=C.quote('starting-grid');$('wallet').textContent='◉ '+q.balance;
    $('price').textContent=q.free?'Your first race is free.':'Entry: '+q.cost+' Club Credits';
    $('start').textContent=q.free?'Play now · Free':'Play now · ◉ '+q.cost;
    $('start').disabled=starting||buying||!C.ownsCar(carId)||!unlocked(trackId)||(!q.free&&q.balance<q.cost);
    $('circuit').disabled=starting||buying;$('vehicle').disabled=starting||buying;refreshCatalog();
    $('earn').hidden=q.free||q.balance>=q.cost;
    $('best').textContent=best?fmt(best.score):'Not set';
    const race=readRace();$('bestRace').textContent=race?fmt(race.score):'Not set';
    $('liveBest').textContent=$('best').textContent;$('liveRace').textContent=$('bestRace').textContent;
  }
  function showInput(){surface.classList.toggle('steering-left',[...held.values()].includes(-1));surface.classList.toggle('steering-right',[...held.values()].includes(1));}
  function clearInput(){held.clear();showInput();}
  function steer(){let sum=0;for(const v of held.values())sum+=v;return Math.sign(sum);}
  function changeGear(delta){if(mode!=='race'||!s)return;E.shift(s,delta);gearHUD();}
  function gearHUD(){const gear=s?s.gear:E.startGear;for(let i=1;i<=3;i++){const cell=$('gear'+i);cell.hidden=i>E.maxGear;cell.classList.toggle('engaged',i===gear);}
    $('brake').disabled=mode!=='race'||gear<=1;$('accelerate').disabled=mode!=='race'||gear>=E.maxGear;
  }
  function hud(){
    gearHUD();
    $('time').textContent=fmt(s?E.elapsedMs(s):0);
    $('penalty').textContent='+'+fmt(s?s.bumps*E.PENALTY:0);
    $('lap').textContent=(s?Math.min(E.laps,s.lapRecords.length+1):1)+'/'+E.laps;
    $('lapTime').textContent=fmt(s?(s.status==='finished'?s.lapRecords[s.lapRecords.length-1].raw:Math.round((s.ticks-s.lapStart)*1000/E.HZ)):0);
  }
  function path(){ctx.beginPath();E.track.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();}
  function car(p,color,alpha){
    if(!p)return;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);ctx.globalAlpha=alpha;
    ctx.fillStyle='#101827';ctx.fillRect(-9,-8,5,4);ctx.fillRect(4,-8,5,4);ctx.fillRect(-9,4,5,4);ctx.fillRect(4,4,5,4);
    ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(-10,-6,20,12,3);ctx.fill();
    ctx.fillStyle='#24364a';ctx.fillRect(0,-4,5,8);ctx.fillStyle='#f2f8ff';ctx.fillRect(8,-4,2,2);ctx.fillRect(8,2,2,2);ctx.restore();
  }
  function draw(){
    ctx.setTransform(canvas.width/E.W,0,0,canvas.height/E.H,0,0);
    ctx.fillStyle='#1b413b';ctx.fillRect(0,0,E.W,E.H);
    ctx.strokeStyle='#33534c';ctx.lineWidth=1;for(let x=0;x<E.W;x+=24){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,E.H);ctx.stroke();}
    for(let y=0;y<E.H;y+=24){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(E.W,y);ctx.stroke();}
    path();ctx.lineJoin='round';ctx.strokeStyle='#d3e4db';ctx.lineWidth=E.HALF*2+5;ctx.stroke();
    path();ctx.strokeStyle='#364454';ctx.lineWidth=E.HALF*2;ctx.stroke();
    path();ctx.strokeStyle='#7c8b96';ctx.lineWidth=1.4;ctx.setLineDash([7,13]);ctx.stroke();ctx.setLineDash([]);
    const p=E.track[0],a=E.create().a;
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(a);for(let i=0;i<8;i++)for(let j=0;j<2;j++){ctx.fillStyle=(i+j)%2?'#151f2b':'#ecf4ee';ctx.fillRect(-5+j*5,-E.HALF+i*E.HALF/4,5,E.HALF/4);}ctx.restore();
    if(s&&best&&mode==='race')car(E.ghost(best,s.ticks-s.lapStart),'#b0c4f9',.46);
    car(s||{x:p.x,y:p.y,a},E.vehicle.color,1);
  }
  function end(reason){
    cancelAnimationFrame(raf);raf=0;clearInput();mode='result';
    setRaceUI(false);
    if(reason==='finished'){
      const record=E.record(s),race=E.raceRecord(s),oldRace=readRace(),newRace=!oldRace||race.score<oldRace.score,newBest=!best||record.score<best.score;
      let raceSaved=false;
      if(newRace){try{localStorage.setItem(raceKey(trackId,carId),JSON.stringify(race));raceSaved=E.validRace(readRace());}catch(_){}}
      if(newBest){
        best=record;let persisted=false;
        try{localStorage.setItem(key(trackId,carId),JSON.stringify(record));persisted=E.validBest(readBest());}catch(_){}
        $('status').textContent='New fastest lap! '+fmt(record.score)+(persisted?'':' · not saved');
      }else $('status').textContent='Race complete! '+fmt(race.score);
      if(newRace)$('status').textContent='New race best! '+fmt(race.score)+(raceSaved?'':' · not saved')+(newBest?' · Fastest lap too!':'');
      $('result').textContent='Race '+fmt(race.raw)+' + '+fmt(race.bumps*E.PENALTY)+' penalties = '+fmt(race.score)+' · Fastest lap '+fmt(record.score);
      $('splits').replaceChildren();
      for(const [i,l] of race.splits.entries()){const li=doc.createElement('li');li.textContent='Lap '+(i+1)+': '+fmt(l.score)+' (+'+fmt(l.bumps*E.PENALTY)+' penalty)';$('splits').append(li);}
    }else{
      $('status').textContent=reason==='timeout'?'Time limit reached.':'Race abandoned.';
      $('result').textContent='No result recorded. Entry is not refunded.';
    }
    hud();draw();quote();
  }
  function tick(now){
    if(mode!=='race'&&mode!=='countdown')return;
    const dt=previous?now-previous:0;previous=now;
    if(dt>500){end('interrupted');return;}
    if(mode==='countdown'){
      countdown-=dt;
      if(countdown>0){const phase=Math.ceil(countdown/1000);showSignal(phase);$('status').textContent='Get ready';}
      else{mode='race';gearHUD();showSignal('flag');flagUntil=now+700;$('status').textContent='Race in progress';acc=0;}
    }else{
      if(flagUntil&&now>=flagUntil){flagUntil=0;showSignal(null);}
      acc+=dt;const step=1000/E.HZ;
      while(acc>=step&&s.status==='racing'){E.step(s,steer());acc-=step;}
      if(s.status!=='racing'){end(s.status);return;}
      hud();draw();
    }
    raf=requestAnimationFrame(tick);
  }
  async function start(){
    if(starting||buying||!C.ownsCar(carId)||!unlocked(trackId)||mode==='race'||mode==='countdown')return;
    starting=true;quote();
    try{
      const id=root.crypto.randomUUID?root.crypto.randomUUID():Array.from(root.crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
      // Local adapter is synchronous; Web Locks serialises cooperating Arcade tabs.
      const enter=()=>doc.hidden?{ok:false,reason:'hidden'}:C.enter('starting-grid',id);
      const receipt=navigator.locks?await navigator.locks.request('griddi-prototype-arcade-entry',enter):enter();
      if(!receipt.ok){$('status').textContent=receipt.reason==='insufficient'?'Not enough Club Credits.':'Could not start race. No entry confirmed.';return;}
      best=readBest();s=E.create();clearInput();$('result').textContent='';$('splits').replaceChildren();
      $('wallet').textContent='◉ '+receipt.balance;mode='countdown';setRaceUI(true);countdown=3000;previous=0;acc=0;flagUntil=0;hud();draw();showSignal(3);$('status').textContent='Get ready';
      if(doc.hidden){end('interrupted');return;}
      raf=requestAnimationFrame(tick);
    }catch(_){if(active())end('interrupted');$('status').textContent='Unable to start race. Check your balance before retrying.';}
    finally{starting=false;quote();}
  }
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
  root.addEventListener('pointerup',ev=>{held.delete('p'+ev.pointerId);showInput();});
  root.addEventListener('pointercancel',ev=>{held.delete('p'+ev.pointerId);showInput();});
  root.addEventListener('keydown',ev=>{if(active()&&['ArrowLeft','ArrowRight','a','d','A','D'].includes(ev.key)){ev.preventDefault();held.set('k'+ev.code,['ArrowLeft','a','A'].includes(ev.key)?-1:1);showInput();}else if(active()&&['ArrowUp','ArrowDown'].includes(ev.key)){ev.preventDefault();if(!ev.repeat)changeGear(ev.key==='ArrowUp'?1:-1);}else if(active()&&['Tab',' ','Enter','Escape','PageUp','PageDown','Home','End'].includes(ev.key))ev.preventDefault();});
  root.addEventListener('keyup',ev=>{held.delete('k'+ev.code);showInput();});
  root.addEventListener('blur',clearInput);
  function interrupt(){if(mode==='race'||mode==='countdown')end('interrupted');else clearInput();}
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)interrupt();else quote();});
  root.addEventListener('pagehide',interrupt);
  root.addEventListener('pageshow',()=>{best=readBest()||best;quote();});
  root.addEventListener('storage',()=>{if(mode!=='race'&&mode!=='countdown'){best=readBest()||best;quote();}});
  for(const c of Catalog.cars)option($('carFilter'),c.id,c.name);
  $('recordType').addEventListener('change',renderBoard);$('carFilter').addEventListener('change',renderBoard);$('circuit').addEventListener('change',selectRace);$('vehicle').addEventListener('change',selectRace);$('buyCar').addEventListener('click',buy);
  for(const id of ['watchAd','buyCredits'])$(id).addEventListener('click',()=>{
    if(active()||starting||buying||$('earn').hidden)return;
    const dialog=$('creditsDialog');if(!dialog.open)dialog.showModal();
  });
  $('start').addEventListener('click',start);
  setRaceUI(false);best=readBest();quote();hud();draw();
  if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
})(globalThis,document);
