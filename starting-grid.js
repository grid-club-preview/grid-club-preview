/* Starting Grid: rendering, input and prototype entry adapter. */
(function app(root,doc){
  'use strict';
  const E=root.StartingGridEngine, C=root.GridClubCredits.prototypeArcade, KEY='griddi-starting-grid-best-'+E.RULES;
  const $=id=>doc.getElementById(id), canvas=$('track'), ctx=canvas.getContext('2d');
  if(!ctx){$('status').textContent='Your browser cannot draw this game.';return;}
  let best=null,s=null,mode='menu',raf=0,previous=0,acc=0,countdown=0,starting=false;
  const held=new Map();
  function readBest(){try{const b=JSON.parse(localStorage.getItem(KEY)||'null');return E.validBest(b)?b:null;}catch(_){return null;}}
  function fmt(ms){return (ms/1000).toFixed(2)+' s';}
  function quote(){
    const q=C.quote('starting-grid');$('wallet').textContent='◉ '+q.balance;
    $('price').textContent=q.free?'Your first race is free.':'Entry: '+q.cost+' Club Credits';
    $('start').textContent=q.free?'Race for free':'Race · ◉ '+q.cost;
    $('start').disabled=starting||(!q.free&&q.balance<q.cost);
    $('earn').hidden=q.free||q.balance>=q.cost;
    $('best').textContent=best?fmt(best.score):'Not set';
  }
  function clearInput(){held.clear();for(const b of [$('left'),$('right')])b.classList.remove('held');}
  function steer(){let sum=0;for(const v of held.values())sum+=v;return Math.sign(sum);}
  function hud(){
    $('time').textContent=fmt(s?E.elapsedMs(s):0);
    $('penalty').textContent='+'+fmt(s?s.bumps*E.PENALTY:0);
    $('lap').textContent=Math.floor(100*Math.max(0,Math.min(1,s?s.progress/E.N:0)))+'%';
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
    const p=E.track[0];
    for(let i=0;i<8;i++)for(let j=0;j<2;j++){ctx.fillStyle=(i+j)%2?'#151f2b':'#ecf4ee';ctx.fillRect(p.x-5+j*5,p.y-E.HALF+i*8,5,8);}
    if(s&&best&&mode==='race')car(E.ghost(best,s.ticks),'#b0c4f9',.46);
    car(s||{x:p.x,y:p.y,a:0},'#75e6c4',1);
  }
  function end(reason){
    cancelAnimationFrame(raf);raf=0;clearInput();mode='result';
    $('controls').hidden=true;$('menu').hidden=false;
    if(reason==='finished'){
      const record=E.record(s),newBest=!best||record.score<best.score;
      if(newBest){
        best=record;let persisted=false;
        try{localStorage.setItem(KEY,JSON.stringify(record));persisted=E.validBest(readBest());}catch(_){}
        $('status').textContent='New personal best! '+fmt(record.score)+(persisted?'':' · not saved to device');
      }else $('status').textContent='Lap complete! '+fmt(record.score);
      $('result').textContent='Lap '+fmt(record.raw)+' + '+fmt(record.bumps*E.PENALTY)+' penalty · '+record.bumps+' bumps';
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
      countdown-=dt;$('status').textContent=countdown>0?String(Math.ceil(countdown/1000)):'GO!';
      if(countdown<=0){mode='race';$('status').textContent='Race in progress';acc=0;}
    }else{
      acc+=dt;const step=1000/E.HZ;
      while(acc>=step&&s.status==='racing'){E.step(s,steer());acc-=step;}
      if(s.status!=='racing'){end(s.status);return;}
      hud();draw();
    }
    raf=requestAnimationFrame(tick);
  }
  async function start(){
    if(starting||mode==='race'||mode==='countdown')return;
    starting=true;quote();
    try{
      const id=root.crypto.randomUUID?root.crypto.randomUUID():Array.from(root.crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
      // Local adapter is synchronous; Web Locks serialises cooperating Arcade tabs.
      const enter=()=>doc.hidden?{ok:false,reason:'hidden'}:C.enter('starting-grid',id);
      const receipt=navigator.locks?await navigator.locks.request('griddi-prototype-arcade-entry',enter):enter();
      if(!receipt.ok){$('status').textContent=receipt.reason==='insufficient'?'Not enough Club Credits.':'Could not start race. No entry confirmed.';return;}
      best=readBest()||best;s=E.create();clearInput();$('menu').hidden=true;$('controls').hidden=false;$('result').textContent='';
      $('wallet').textContent='◉ '+receipt.balance;mode='countdown';countdown=3000;previous=0;acc=0;hud();draw();$('status').textContent='3';
      if(doc.hidden){end('interrupted');return;}
      raf=requestAnimationFrame(tick);
    }catch(_){$('status').textContent='Unable to start race. Check your balance before retrying.';}
    finally{starting=false;quote();}
  }
  for(const [id,direction] of [['left',-1],['right',1]]){
    const b=$(id);
    b.addEventListener('pointerdown',ev=>{if(ev.button!==0&&ev.pointerType==='mouse')return;ev.preventDefault();b.setPointerCapture(ev.pointerId);held.set('p'+ev.pointerId,direction);b.classList.add('held');});
    for(const name of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(name,ev=>{held.delete('p'+ev.pointerId);b.classList.toggle('held',[...held.values()].includes(direction));});
  }
  // The two halves of the track are also steering surfaces.
  canvas.addEventListener('pointerdown',ev=>{if(mode!=='race'&&mode!=='countdown')return;ev.preventDefault();canvas.setPointerCapture(ev.pointerId);const r=canvas.getBoundingClientRect();held.set('p'+ev.pointerId,ev.clientX-r.left<r.width/2?-1:1);});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,ev=>held.delete('p'+ev.pointerId));
  root.addEventListener('keydown',ev=>{if((mode==='race'||mode==='countdown')&&['ArrowLeft','ArrowRight','a','d','A','D'].includes(ev.key)){ev.preventDefault();held.set('k'+ev.code,['ArrowLeft','a','A'].includes(ev.key)?-1:1);}});
  root.addEventListener('keyup',ev=>held.delete('k'+ev.code));
  root.addEventListener('blur',clearInput);
  function interrupt(){if(mode==='race'||mode==='countdown')end('interrupted');else clearInput();}
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)interrupt();else quote();});
  root.addEventListener('pagehide',interrupt);
  root.addEventListener('pageshow',()=>{best=readBest()||best;quote();});
  root.addEventListener('storage',()=>{if(mode!=='race'&&mode!=='countdown'){best=readBest()||best;quote();}});
  $('start').addEventListener('click',start);$('quit').addEventListener('click',()=>end('abandoned'));
  best=readBest();quote();hud();draw();
  if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
})(globalThis,document);
