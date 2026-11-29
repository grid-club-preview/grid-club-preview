/* Blocks Out first playable prototype. No shared rankings or credit mutations. */
(function(root,doc){'use strict';
const E=root.BlocksOutEngine,$=id=>doc.getElementById(id),screen=$('blocksOutScreen'),home=$('home');
if(!E||!screen)return;
const KEY='griddi-blocks-out-prototype-v1',palette=['#83dfd0','#edc37d','#b69ae7','#8ab7e8'],names=['Mint','Gold','Lilac','Blue'],modes=Object.keys(E.dimensions);
let p=null,s=null,moves=0,history=[],elapsed=0,started=null,timer=null,view='menu',drag=null,selected=null,serial=0,preparing=false,previous={},active=false;
const fmt=ms=>{const v=Math.floor(ms/1000);return String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0');};
const time=()=>elapsed+(started===null?0:Math.max(0,performance.now()-started));
function clock(){$('boTime').textContent=fmt(time());}
function stop(){if(started!==null){elapsed=time();started=null;}if(timer!==null){clearInterval(timer);timer=null;}clock();}
function run(){if(view!=='play'||!p||E.won(s)||doc.hidden||started!==null)return;started=performance.now();timer=setInterval(clock,250);}
function save(){try{localStorage.setItem(KEY,JSON.stringify({p:p?{mode:p.mode,variant:p.variant}:null,s,moves,history,elapsed:time(),previous}));}catch(_){}}
function load(){try{const x=JSON.parse(localStorage.getItem(KEY)||'null');if(!x)return;previous=x.previous||{};if(!x.p||!modes.includes(x.p.mode))return;const board=E.generate(x.p.mode,x.p.variant);if(!Array.isArray(x.s)||x.s.length!==board.blocks.length||!E.valid(board,x.s))return;p=board;s=x.s;moves=Math.max(0,Number(x.moves)||0);history=Array.isArray(x.history)?x.history:[];elapsed=Math.max(0,Number(x.elapsed)||0);}catch(_){}}
function wallet(){$('boWallet').textContent='◉ '+(root.GridClubCredits?.balance?.()||0);}
function route(v){view=v;$('boMenu').hidden=v!=='menu';$('boPlay').hidden=v!=='play';$('boContinue').hidden=!p||E.won(s);wallet();}
function menu(){clearDrag();stop();save();route('menu');}
function open(){home.hidden=true;screen.hidden=false;active=true;menu();root.scrollTo(0,0);}
function back(){if($('boPicker').open){$('boPicker').close();return;}if(preparing){serial++;preparing=false;root.GridPrepare?.cancel('blocks-out');menu();return;}if(view==='play'){menu();return;}active=false;screen.hidden=true;home.hidden=false;root.scrollTo(0,0);}
function newVariant(mode){let v=Math.floor(Math.random()*24),old=previous[mode];if(v===old)v=(v+1+Math.floor(Math.random()*23))%24;return v;}
async function begin(mode){if(preparing)return;if($('boPicker').open)$('boPicker').close();clearDrag();stop();const token=++serial;preparing=true;const v=newVariant(mode);const task=()=>E.generate(mode,v);let result;try{result=root.GridPrepare?await root.GridPrepare.run({owner:'blocks-out',game:'Blocks Out',size:E.dimensions[mode],task}):{value:task()};}finally{if(token===serial)preparing=false;}if(!result||token!==serial)return;p=result.value;previous[mode]=v;s=E.copy(p.blocks);moves=0;history=[];elapsed=0;selected=null;route('play');render();run();save();}
function restart(){if(!p)return;clearDrag();stop();s=E.copy(p.blocks);history=[];moves=0;elapsed=0;selected=null;render();run();save();}
function resume(){if(!p||E.won(s))return;route('play');render();run();}
const describe=(b,i)=> (b.target?names[i%names.length]+' block':'Grey obstacle')+(b.m==='h'?', horizontal only':b.m==='v'?', vertical only':b.m==='fixed'?', fixed':b.m==='pivot'?', rotating':'');
function render(){
 if(!p)return;const board=$('boBoard'),n=p.n,unit=100/n;board.style.setProperty('--bo-n',n);board.replaceChildren();
 for(let i=0;i<n*n;i++){const c=doc.createElement('span');c.className='boCell';c.style.left=(i%n)*unit+'%';c.style.top=Math.floor(i/n)*unit+'%';board.append(c);}
 for(const e of p.exits){const g=doc.createElement('span');g.className='boExit boExit-'+e.side;g.setAttribute('aria-label','Exit');g.style.setProperty('--bo-start',e.start*unit+'%');g.style.setProperty('--bo-width',e.width*unit+'%');g.textContent={left:'‹',right:'›',top:'⌃',bottom:'⌄'}[e.side];board.append(g);}
 s.forEach((b,i)=>{if(!b)return;const block=doc.createElement('button'),w=1+Math.max(...b.c.map(c=>c[0])),h=1+Math.max(...b.c.map(c=>c[1]));block.type='button';block.className='boPiece'+(!b.target?' boObstacle':'')+(b.m==='fixed'?' boFixed':'')+(i===selected?' boSelected':'');block.dataset.i=i;block.style.left=b.x*unit+'%';block.style.top=b.y*unit+'%';block.style.width=w*unit+'%';block.style.height=h*unit+'%';block.style.setProperty('--bo-color',b.target?palette[i%palette.length]:'#687b91');block.setAttribute('aria-label',describe(b,i));block.setAttribute('aria-pressed',String(i===selected));block.textContent={h:'↔',v:'↕',fixed:'▣',pivot:'↻'}[b.m]||'';board.append(block);});
 const total=p.blocks.filter(b=>b.target).length,left=s.filter(b=>b&&b.target).length;
 $('boDifficulty').textContent=p.mode[0].toUpperCase()+p.mode.slice(1);$('boOut').textContent=(total-left)+'/'+total;$('boMoves').textContent=moves;$('boUndo').disabled=!history.length||!left;$('boHint').disabled=!left;$('boMessage').textContent=left?'Drag coloured blocks through any exit they fit.':'All blocks out!';$('boResult').hidden=!!left;
 if(!left){stop();$('boResultText').textContent=moves+' moves · '+fmt(time());}
 clock();
}
function clearDrag(){if(drag){drag.el.style.transform='';drag.el.style.zIndex='';drag=null;}}
function select(i){selected=i;for(const el of $('boBoard').querySelectorAll('.boPiece')){const on=Number(el.dataset.i)===i;el.classList.toggle('boSelected',on);el.setAttribute('aria-pressed',String(on));}}
function commit(a){if(!a||E.won(s))return;history.push(E.copy(s));s=E.apply(s,a);moves++;selected=null;render();save();}
const board=$('boBoard');
board.addEventListener('pointerdown',ev=>{const el=ev.target.closest('.boPiece');if(!el||!p||E.won(s)||drag||!ev.isPrimary||ev.button!==0)return;const i=Number(el.dataset.i),b=s[i];select(i);if(b.m==='fixed'){$('boMessage').textContent='This obstacle cannot move.';return;}ev.preventDefault();drag={i,el,id:ev.pointerId,x:ev.clientX,y:ev.clientY,axis:null,a:null,unit:board.clientWidth/p.n};el.style.zIndex='5';board.setPointerCapture(ev.pointerId);});
function update(ev){if(!drag||drag.id!==ev.pointerId)return;const d=drag,b=s[d.i],x=ev.clientX-d.x,y=ev.clientY-d.y;if(!d.axis&&Math.max(Math.abs(x),Math.abs(y))>7)d.axis=b.m==='h'?'x':b.m==='v'?'y':Math.abs(x)>=Math.abs(y)?'x':'y';if(!d.axis)return;const delta=d.axis==='x'?x:y,sign=Math.sign(delta)||1,dx=d.axis==='x'?sign:0,dy=d.axis==='y'?sign:0,a=E.actions(p,s,d.i,dx,dy);const raw=Math.abs(delta)/d.unit;d.a=a.filter(m=>m.out?raw>=m.k-.15:raw>=m.k-.5).at(-1)||null;const max=a.at(-1)?.k||0,travel=Math.min(raw,max)*d.unit;d.el.style.transform='translate('+(dx*travel)+'px,'+(dy*travel)+'px)';}
board.addEventListener('pointermove',update);
board.addEventListener('pointerup',ev=>{if(!drag||drag.id!==ev.pointerId)return;update(ev);const a=drag.a;clearDrag();if(a)commit(a);});
board.addEventListener('pointercancel',clearDrag);board.addEventListener('lostpointercapture',clearDrag);
board.addEventListener('keydown',ev=>{const el=ev.target.closest('.boPiece');if(!el||!p||E.won(s))return;const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[ev.key];if(!d)return;ev.preventDefault();const i=Number(el.dataset.i),a=E.actions(p,s,i,...d)[0];if(a){commit(a);board.querySelector('[data-i="'+i+'"]')?.focus();}});
$('boUndo').onclick=()=>{if(!history.length||E.won(s))return;clearDrag();s=history.pop();moves++;selected=null;render();save();};
$('boHint').onclick=()=>{if(!p||E.won(s))return;clearDrag();const solution=E.solve(p,s,40000);if(!solution){$('boMessage').textContent='No route found. Try undoing a move or restart.';return;}const a=solution[0];select(a.i);$('boMessage').textContent='Try '+describe(s[a.i],a.i).split(',')[0].toLowerCase()+' '+(a.out?'out ': '')+({ '-1,0':'left','1,0':'right','0,-1':'up','0,1':'down'}[a.dx+','+a.dy]||'rotate')+'.';};
$('boEntry').onclick=open;$('boBack').onclick=back;$('boStart').onclick=()=>{$('boPicker').showModal();};$('boPickerClose').onclick=()=>$('boPicker').close();$('boContinue').onclick=resume;
for(const b of $('boPicker').querySelectorAll('[data-mode]'))b.onclick=()=>begin(b.dataset.mode);
$('boRestart').onclick=restart;$('boNew').onclick=()=>begin(p.mode);$('boResultNext').onclick=()=>begin(p.mode);$('boResultMenu').onclick=menu;
doc.addEventListener('visibilitychange',()=>{if(!active||view!=='play')return;if(doc.hidden){clearDrag();stop();save();}else run();});root.addEventListener('pagehide',()=>{if(active){clearDrag();stop();save();}});
load();root.BlocksOutApp=Object.freeze({back});
})(globalThis,document);