/* Actual shared board presentation from the normal Puzzle Deck screens.
 * Pure drawing only: no rewards, progression, attempt or wallet writes. */
(function(root){'use strict';
const doc=root.document;
const colours = ['#ff667a','#55c5ff','#ffd15b','#70e6a0','#bd91ff',
    '#ff9a55','#53e2e4','#f780d8','#a8d25c','#c7adff','#fcafc0','#b8ee85'];
const label=m=>m[0].toUpperCase()+m.slice(1),colors={mint:'#83dfd0',gold:'#edc37d',lilac:'#b69ae7'};
const symbols={lock:'🔒',key:'🔑',ice:'🧊',heat:'🔥',magnet:'🧲',motor:'⚙️',battery:'🔋'},direction={'1,0':'→','-1,0':'←','0,1':'↓','0,-1':'↑'};
const describe=(b,i)=> (b.special?b.special+' block':b.target?((b.color||'mint')+' block'):'grey obstacle')+' at row '+(b.y+1)+', column '+(b.x+1)+(b.m==='h'?', horizontal only':b.m==='v'?', vertical only':(b.m==='fixed'||b.m==='pivot')?', fixed':'');
function drawDot({ctx,side,size,game,core,colours,showDotNumbers=false,hintPreview=null,hintUntil=0}) {
    if (!game || !side) return;
    const roundedRect=(x,y,w,h,r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();};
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

function drawBlocks({board,p,s,E,selected}){
 if(!p)return;const W=E.width(p),H=E.height(p),ux=100/W,uy=100/H;board.style.setProperty('--bo-w',W);board.style.setProperty('--bo-h',H);board.parentElement.style.setProperty('--bo-fit','calc((100dvh - 300px) * '+(W/H)+')');board.style.aspectRatio=W+' / '+H;board.replaceChildren();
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
}
function pipeSvgPath(mask,e){const arms=e.DIRECTIONS.filter(d=>mask&d.bit),end=d=>({1:[50,0],2:[100,50],4:[50,100],8:[0,50]})[d.bit];
 if(arms.length===2){const [a,b]=arms.map(end);if(mask===(e.N|e.S)||mask===(e.E|e.W))return `M${a[0]} ${a[1]} L${b[0]} ${b[1]}`;
 return `M${a[0]} ${a[1]} Q50 50 ${b[0]} ${b[1]}`;}
 return arms.map(d=>{const [x,y]=end(d);return `M50 50 L${x} ${y}`;}).join(' ');
}

function drawPipe({container,board,e,size=e.sizeOf(board),selected=null,valid=[],flow=[],leak=null,dryTiles=new Set(),goalIndex=board.find(t=>t.transportPiece)?.transportTarget}){
 container.replaceChildren();const flowMap=new Map(flow.map((n,i)=>[n,i])),leakTarget=leak?.leak?.to>=0?leak.leak.to:leak?.leak?.from;
 let numberIn=0,numberOut=0;
 for(let i=0;i<board.length;i++){
   const t=board[i],b=doc.createElement('button');b.type='button';b.dataset.cell=String(i);
   b.className='pipeTile '+(t.kind==='empty'?'pipeEmpty':t.kind==='wall'?'pipeWall':t.kind==='block'?'pipeBlankBlock':t.kind==='source'?'pipeSource':t.kind==='sink'?'pipeSink':'pipePiece')+
     (t.fixed?' pipeFixed':'')+(t.transportPiece?' pipeTransport':'')+
     (goalIndex===i?' pipeTransportGoal':'')+(i===selected?' pipeSelected':'')+
     (valid.includes(i)?' pipeValidDrop':'')+(flowMap.has(i)?(leak?' pipeLeakTrace':' pipeFlowing'):'')+
     (dryTiles.has(i)?' pipeDry':'')+(leakTarget===i?' pipeLeakTarget':'');
   b.setAttribute('aria-label',`Row ${Math.floor(i/size)+1}, column ${i%size+1}: ${t.transportPiece?'Gold-collared movable elbow':t.kind==='empty'?'Empty space':t.kind==='wall'?'Fixed obstacle':t.kind==='block'?'Movable blank block':t.kind==='source'?'Inlet':t.kind==='sink'?'Outlet':t.fixed?'Fixed pipe':'Movable pipe'}`);
   if(flowMap.has(i))b.style.setProperty('--flow-delay',`${flowMap.get(i)*(leak?.segmentMs||140)/1000}s`);
   if(leakTarget===i)b.style.setProperty('--splash-delay',`${Math.max(.35,flow.length*(leak?.segmentMs||140)/1000)}s`);
   if(t.mask){const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('aria-hidden','true');
     for(const name of ['pipeTube','pipeChannel','pipeWater']){const path=doc.createElementNS(ns,'path');path.setAttribute('d',pipeSvgPath(t.mask,e));path.setAttribute('class',name);svg.append(path);}b.append(svg);
   }
   if(t.kind==='block'){const grip=doc.createElement('span');grip.className='pipeBlockGrip';grip.textContent='•';b.append(grip);}
   if(t.fixed&&t.kind==='pipe'){const mark=doc.createElement('span');mark.className='pipeFixedMark';mark.textContent='•';b.append(mark);}
   if(t.kind==='source'||t.kind==='sink'){const label=doc.createElement('span');label.className='pipeTerminal';
     const nr=t.kind==='source'?++numberIn:++numberOut;label.textContent=t.kind==='source'?'IN'+(board.filter(x=>x.kind==='source').length>1?nr:''):'OUT'+(board.filter(x=>x.kind==='sink').length>1?nr:'');b.append(label);
   }
   container.append(b);
 }

}
root.GridPuzzleBoards=Object.freeze({drawDot,drawBlocks,drawPipe,dotColours:Object.freeze(colours.slice())});
})(globalThis);
