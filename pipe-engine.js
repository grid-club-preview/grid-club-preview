/* Grid Club Pipe Shift v0.9.27 · timed trial calibration and ranked daily v2 */
(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;if(root)root.PipeEngine=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const N=1,E=2,S=4,W=8,SIZE=5,MAX_LEVEL=42;
const DIRECTIONS=[{bit:N,dx:0,dy:-1,opposite:S},{bit:E,dx:1,dy:0,opposite:W},{bit:S,dx:0,dy:1,opposite:N},{bit:W,dx:-1,dy:0,opposite:E}];
// Deterministic stage counts are intentionally concealed in the UI until each
// level is completed: 5, 6, 7, 7, 8 and 9 stages.
const STAGES=[
 {id:1,name:'Beginner',size:5,first:1,last:5,mode:'path'},
 {id:2,name:'Advanced',size:6,first:6,last:11,mode:'path'},
 {id:3,name:'Expert',size:7,first:12,last:18,mode:'path'},
 {id:4,name:'Expert · Branches',size:7,first:19,last:25,mode:'loop'},
 {id:5,name:'Expert · Multiple terminals',size:7,first:26,last:33,mode:'multiple'},
 {id:6,name:'Expert · Full network',size:7,first:34,last:42,mode:'double'}
];
const stageCount=stage=>stage.last-stage.first+1;
const objectiveForLevel=(stage,position)=>stage.id===1?'any':
 stage.id===2?(position<3?'any':'all'):
 stage.id===3?(position===0||position===2?'any':'all'):
 stage.id===4?(position===0?'any':'all'):
 stage.id===5?(position===0?'any':'all'):'all';
const sizeOf=b=>Array.isArray(b)&&[5,6,7].includes(Math.sqrt(b.length))?Math.sqrt(b.length):0;
const id=(x,y,s=5)=>x+y*s,at=(i,s=5)=>({x:i%s,y:Math.floor(i/s)});
const clone=b=>b.map(x=>({...x}));
function direction(a,b,size=5){const p=at(a,size),q=at(b,size);return DIRECTIONS.find(d=>p.x+d.dx===q.x&&p.y+d.dy===q.y);}
function adjacent(a,b,size=5){return Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b>=0&&a<size*size&&b<size*size&&!!direction(a,b,size);}
function rng(seed){let v=seed>>>0||1;return()=>((v=(Math.imul(v,1664525)+1013904223)>>>0)/4294967296);}
function shuffle(xs,r){for(let i=xs.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[xs[j],xs[i]]=[xs[i],xs[j]];}return xs;}
function pathDesign(size,seed,extra){
 const random=rng(seed),row=(size===6?2:Math.floor(size/2))+(size>=6&&random()>.62?1:0),chosen=[];
 for(const x of shuffle(Array.from({length:size-1},(_,i)=>i),random))if((x>0||size>=7)&&chosen.length<Math.min(extra,3)&&chosen.every(k=>Math.abs(k-x)>1))chosen.push(x);
 const path=[[0,row]];
 for(let x=0;x<size-1;x++){
   if(chosen.includes(x)){const sign=random()>.5?1:-1;const y=row+sign>=0&&row+sign<size?row+sign:row-sign;path.push([x,y],[x+1,y],[x+1,row]);}
   else path.push([x+1,row]);
 }
 return {paths:[path],sources:[path[0]],sinks:[path[path.length-1]]};
}
function loopDesign(seed){
 const r=rng(seed),y=2+Math.floor(r()*3),sign=y===4?-1:y===2?1:r()>.5?1:-1;
 const main=[[0,y],[1,y],[2,y],[3,y],[4,y],[5,y],[6,y]];
 if(r()>.5)main.splice(1,0,[0,y-sign],[1,y-sign]);
 return {paths:[main,[[2,y],[2,y+sign],[3,y+sign],[4,y+sign],[4,y]]],sources:[[0,y]],sinks:[[6,y]]};
}
// Staggered terminals prevent a near-straight 6×6 shortcut in Level 2
// Stage 2. It retains an authored solved route and normal legal scrambling.
function staggerDesign(seed){
 const flip=(seed&1)===0;
 const points=[[0,5],[1,5],[2,5],[2,4],[2,3],[3,3],[4,3],[4,2],[4,1],[5,1],[5,0]];
 const paths=[points.map(([x,y])=>[flip?5-x:x,y])];
 return {paths,sources:[paths[0][0]],sinks:[paths[0][paths[0].length-1]]};
}
function multipleDesign(seed){
 const flip=(seed>>>0)%2===0;
 if(flip)return {paths:[[[0,3],[1,3],[2,3],[3,3],[4,3]],[[4,3],[4,2],[4,1],[5,1],[6,1]],[[4,3],[4,4],[4,5],[5,5],[6,5]]],sources:[[0,3]],sinks:[[6,1],[6,5]]};
 return {paths:[[[0,1],[1,1],[2,1],[2,2],[2,3]],[[0,5],[1,5],[2,5],[2,4],[2,3]],[[2,3],[3,3],[4,3],[5,3],[6,3]]],sources:[[0,1],[0,5]],sinks:[[6,3]]};
}
function doubleDesign(seed){
 const paths=[[[0,1],[1,1],[2,1],[2,2],[2,3]],[[0,5],[1,5],[2,5],[2,4],[2,3]],[[2,3],[3,3],[4,3]],[[4,3],[4,2],[4,1],[5,1],[6,1]],[[4,3],[4,4],[4,5],[5,5],[6,5]]];
 const mirror=(seed&1)===1,flip=ps=>ps.map(([x,y])=>[mirror?6-x:x,y]);
 return {paths:paths.map(flip),sources:flip([[0,1],[0,5]]),sinks:flip([[6,1],[6,5]])};
}
function cornerTraverseDesign(){
  // A real loop near the inlet, followed by a route to the opposite corner.
  const main=[[0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[6,1],[6,2],[6,3],[6,4],[6,5],[6,6],[5,6]];
  const loop=[[2,0],[2,1],[3,1],[4,1],[4,0]];
  return {paths:[main,loop],sources:[[0,0]],sinks:[[5,6]]};
}

function weaveDesignA(){
 const main=[[0,1],[1,1],[2,1],[3,1],[4,1],[5,1],[6,1],
 [6,2],[6,3],[5,3],[4,3],[3,3],[2,3],[1,3],[0,3],
 [0,4],[0,5],[1,5],[2,5],[3,5],[4,5],[5,5],[6,5]];
 return {paths:[main,[[2,1],[2,2],[3,2],[4,2],[4,1]],[[2,3],[2,4],[3,4],[4,4],[4,3]]],
 sources:[[0,1]],sinks:[[6,5]]};
}
function weaveDesignB(){
 const main=[[6,0],[5,0],[4,0],[3,0],[2,0],[1,0],[0,0],
 [0,1],[0,2],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2],
 [6,3],[6,4],[5,4],[4,4],[3,4],[2,4],[1,4],[0,4],[0,5],[0,6]];
 return {paths:[main,[[2,0],[2,1],[3,1],[4,1],[4,0]],[[2,2],[2,3],[3,3],[4,3],[4,2]]],
 sources:[[6,0]],sinks:[[0,6]]};
}
// New 7×7 Advanced Free Play: a multi-row network between the short
// Apprentice path and the sprawling 29–31-cell Expert networks.
function advancedFreeDesign(seed){
 const main=[[0,1],[1,1],[2,1],[3,1],[4,1],[5,1],
   [5,2],[5,3],[4,3],[3,3],[2,3],[1,3],
   [1,4],[1,5],[2,5],[3,5],[4,5],[5,5],[6,5]];
 const first=[[3,1],[3,2],[4,2],[4,1]];
 const second=[[3,3],[3,4],[4,4],[4,3]];
 const r=rng(seed^0x6a0fa842);
 const flipX=r()>.5,flipY=r()>.5;
 const transform=path=>path.map(([x,y])=>[flipX?6-x:x,flipY?6-y:y]);
 return {paths:[main,first,second].map(transform),
   sources:[transform([main[0]])[0]],sinks:[transform([main[main.length-1]])[0]]};
}
const DECORS=[N|S,E|W,N|E,E|S,S|W,W|N];
function network({size,mode,seed,complexity=1,fixedCount=0,walls=0,decoys=0,blocks=0,requireAllFlow=false}){
 const graph=mode==='stagger'?staggerDesign(seed):mode==='advancedFree'?advancedFreeDesign(seed):mode==='corner'?cornerTraverseDesign():mode==='weaveA'?weaveDesignA():mode==='weaveB'?weaveDesignB():mode==='loop'?loopDesign(seed):mode==='multiple'?multipleDesign(seed):mode==='double'?doubleDesign(seed):pathDesign(size,seed,complexity);
 const rand=rng(seed^0x87661ab5),board=Array.from({length:size*size},()=>({kind:'empty',mask:0,fixed:false})),ports=new Map();
 for(const path of graph.paths)for(let i=1;i<path.length;i++){
   const a=id(...path[i-1],size),b=id(...path[i],size),d=direction(a,b,size);
   if(!d)throw Error('Non-adjacent network');ports.set(a,(ports.get(a)||0)|d.bit);ports.set(b,(ports.get(b)||0)|d.opposite);
 }
 const sources=graph.sources.map(([x,y])=>id(x,y,size)),sinks=graph.sinks.map(([x,y])=>id(x,y,size));
 for(const [index,mask] of ports){const degrees=DIRECTIONS.filter(d=>mask&d.bit).length;
   if(degrees<1||degrees>3)throw Error('Unsupported pipe intersection');
   const kind=sources.includes(index)?'source':sinks.includes(index)?'sink':'pipe';
   if(kind!=='pipe'&&degrees!==1)throw Error('Terminal is not an endpoint');
   board[index]={kind,mask,fixed:kind!=='pipe'};
 }
 // New Expert Free Play explicitly requires all working pipes to carry
 // water, preventing a short inlet-to-outlet shortcut from winning.
 if(requireAllFlow)for(const source of sources)board[source].requireAllFlow=true;
 if(['corner','weaveA','weaveB'].includes(mode)){
   const target=mode==='weaveA'?id(5,5,size):mode==='weaveB'?id(0,5,size):id(6,6,size);
   if(board[target].kind!=='pipe')throw Error('Missing target elbow');
   board[target].transportPiece=true;
   // Do not change the shape of previously saved v6 corner puzzles.
   if(mode!=='corner')board[target].transportTarget=target;
 }
 const candidates=shuffle([...ports.keys()].filter(i=>board[i].kind==='pipe'&&!board[i].transportPiece),rand);
 for(const i of candidates.slice(0,fixedCount))board[i].fixed=true;
 const unused=shuffle(board.map((t,i)=>t.kind==='empty'?i:-1).filter(i=>i>=0),rand);
 for(const i of unused.splice(0,walls))board[i]={kind:'wall',mask:0,fixed:true};
 // Keep at least six genuine gaps on crowded boards; they are essential
 // for moving pipes around without relying on rapid repeated tapping.
 // Reserve solid sliding blocks first so extra decoy pipes do not displace
 // the advanced mechanic from the later fixed stages.
 const gaps=size===7?6:3;
 for(const i of unused.splice(0,Math.min(blocks,Math.max(0,unused.length-gaps))))board[i]={kind:'block',mask:0,fixed:false};
 for(const i of unused.splice(0,Math.min(decoys,Math.max(0,unused.length-gaps))))board[i]={kind:'pipe',mask:DECORS[Math.floor(rand()*DECORS.length)],fixed:false,decoy:true};
 if(!evaluate(board).solved)throw Error('Authored flow does not connect');
 return board;
}
function legalMoves(board){const size=sizeOf(board);if(!size)return [];const result=[];
 for(let from=0;from<board.length;from++)if((board[from].kind==='pipe'||board[from].kind==='block')&&!board[from].fixed){
   for(const d of DIRECTIONS){const {x,y}=at(from,size),xx=x+d.dx,yy=y+d.dy;if(xx>=0&&yy>=0&&xx<size&&yy<size){const to=id(xx,yy,size);if(board[to].kind==='empty')result.push({from,to});}}
 }return result;
}
function canMove(board,from,to){const size=sizeOf(board);return !!size&&adjacent(from,to,size)&&(board[from]?.kind==='pipe'||board[from]?.kind==='block')&&!board[from].fixed&&board[to]?.kind==='empty';}
// A straight drag over empty cells is only a shortcut for consecutive
// ordinary one-cell moves. It cannot cross occupied cells or turn corners.
function straightSlidePath(board,from,to){
 const size=sizeOf(board);
 if(!size||!Number.isInteger(from)||!Number.isInteger(to)||
   from<0||to<0||from>=board.length||to>=board.length||from===to)return [];
 const start=at(from,size),end=at(to,size);
 if(start.x!==end.x&&start.y!==end.y)return [];
 if(!['pipe','block'].includes(board[from]?.kind)||board[from].fixed)return [];
 const stride=start.x===end.x?(to>from?size:-size):(to>from?1:-1);
 const path=[];
 for(let here=from;here!==to;){
   const next=here+stride;
   if(next<0||next>=board.length||board[next]?.kind!=='empty')return [];
   path.push({from:here,to:next});
   here=next;
 }
 return path;
}
function move(board,from,to){if(!canMove(board,from,to))return false;[board[from],board[to]]=[board[to],board[from]];return true;}
function evaluate(board){const size=sizeOf(board);if(!size)return {solved:false,flow:[],leaks:0};
 const sources=[],sinks=[];board.forEach((t,i)=>{if(t.kind==='source')sources.push(i);if(t.kind==='sink')sinks.push(i);});
 if(!sources.length||!sinks.length)return {solved:false,flow:[],leaks:0};
 const visited=new Set(),queue=[sources[0]];let leaks=0;
 while(queue.length){const here=queue.shift();if(visited.has(here))continue;visited.add(here);const p=at(here,size),tile=board[here];
   for(const d of DIRECTIONS)if(tile.mask&d.bit){const nx=p.x+d.dx,ny=p.y+d.dy;if(nx<0||ny<0||nx>=size||ny>=size){leaks++;continue;}
     const there=id(nx,ny,size),other=board[there];if(!other||(other.mask&d.opposite)===0||other.kind==='wall'||other.kind==='empty')leaks++;else if(!visited.has(there))queue.push(there);
   }
 }
 const reachedOutlet=sinks.every(i=>visited.has(i)),sourcesReached=sources.every(i=>visited.has(i));
 const branches=[...visited].filter(i=>DIRECTIONS.filter(d=>board[i].mask&d.bit).length===3).length;
 const degreeSum=[...visited].reduce((n,i)=>n+DIRECTIONS.filter(d=>board[i].mask&d.bit).length,0);
 const special=board.findIndex(tile=>tile.transportPiece===true);
 const target=special<0?-1:(board[special].transportTarget??board.length-1);
 const transportReady=special<0||(special===target&&visited.has(special));
 const allPipesRequired=board.some(tile=>tile.requireAllFlow===true);
 const everyPipeConnected=!allPipesRequired||board.every((tile,i)=>
   tile.kind!=='pipe'||tile.decoy===true||visited.has(i));
 return {solved:leaks===0&&reachedOutlet&&sourcesReached&&transportReady&&everyPipeConnected,
   leaks,reachedOutlet,sourcesReached,flow:[...visited],branches,cycles:degreeSum/2-visited.size+1,
   sources:sources.length,sinks:sinks.length};
}
// Starting at an inlet, find the FIRST broken connection and the actual
// connected path water can reach before it leaks. The failure animation uses
// this rather than revealing any intended solution or future pipe positions.
function traceLeak(board){
 const size=sizeOf(board);
 if(!size)return {flow:[],leak:null};
 const source=board.findIndex(t=>t.kind==='source');
 if(source<0)return {flow:[],leak:null};
 const queue=[source],parents=new Map([[source,-1]]);
 let failed=null,visited=[];
 for(let cursor=0;cursor<queue.length;cursor++){
   const here=queue[cursor],tile=board[here],p=at(here,size);
   visited.push(here);
   for(const d of DIRECTIONS){
     if(!(tile.mask&d.bit))continue;
     const x=p.x+d.dx,y=p.y+d.dy;
     const to=x<0||y<0||x>=size||y>=size?-1:id(x,y,size);
     const other=to>=0?board[to]:null;
     if(to<0||!other||(other.mask&d.opposite)===0||
       other.kind==='empty'||other.kind==='wall'||other.kind==='block'){
       if(!failed)failed={from:here,to,bit:d.bit};
     }else if(!parents.has(to)){
       parents.set(to,here);queue.push(to);
     }
   }
 }
 if(!failed){
   // A disconnected second inlet/outlet can be unfinished without a leak
   // on the first network. Visually show where the first connected flow stops.
   failed={from:visited[visited.length-1]??source,to:-1,bit:0};
 }
 const flow=[];
 for(let i=failed.from;i!==-1;i=parents.get(i)??-1)flow.push(i);
 flow.reverse();
 return {flow,leak:failed};
}
function scramble(solved,seed,steps){let best=null,bestScore=-1;
 for(let attempt=0;attempt<26;attempt++){
   const b=clone(solved),r=rng(seed+Math.imul(attempt+1,2654435761)),history=[];let prior=null;
   for(let j=0;j<steps;j++){
     const candidates=legalMoves(b),filtered=candidates.filter(m=>!prior||!(m.from===prior.to&&m.to===prior.from));
     const possible=filtered.length?filtered:candidates;if(!possible.length)break;
     const weighted=possible.flatMap(m=>b[m.from].decoy?[m]:[m,m]);const m=weighted[Math.floor(r()*weighted.length)];move(b,m.from,m.to);history.push(m);prior=m;
   }
   const score=b.reduce((n,t,i)=>n+(t.kind!==solved[i].kind||t.mask!==solved[i].mask||!!t.decoy!==!!solved[i].decoy?1:0),0);
   if(!evaluate(b).solved&&score>bestScore){best={board:b,moves:history,displacement:score};bestScore=score;}
   if(bestScore>=Math.min(18,4+Math.floor(steps/3)))break;
 }
 if(!best)throw Error('Unable to scramble');
 return {board:best.board,solutionMoves:best.moves.reverse().map(m=>({from:m.to,to:m.from})),displacement:best.displacement};
}
// Reposition a distinctive corner elbow near the opposite inlet using only
// legal slides. We append the reverse route to the published solution.
function stretchCorner(scrambled,desired=8){
 const board=clone(scrambled.board),size=sizeOf(board),tag=()=>board.findIndex(t=>t.transportPiece);
 if(tag()<0)throw Error('Missing long-distance tile');
 const neighbours=index=>DIRECTIONS.map(d=>{
   const p=at(index,size),x=p.x+d.dx,y=p.y+d.dy;
   return x>=0&&y>=0&&x<size&&y<size?id(x,y,size):-1;
 }).filter(x=>x>=0);
 const passable=index=>board[index].kind==='empty'||
   ((board[index].kind==='pipe'||board[index].kind==='block')&&!board[index].fixed);
 function pathTo(from,to,avoid=-1){
   const queue=[from],parent=new Map([[from,null]]);
   while(queue.length){
     const here=queue.shift();if(here===to)break;
     for(const next of neighbours(here)){
       if(next===avoid||parent.has(next)||!passable(next))continue;
       parent.set(next,here);queue.push(next);
     }
   }
   if(!parent.has(to))return null;
   const path=[];for(let at=to;at!==null;at=parent.get(at))path.push(at);
   return path.reverse();
 }
 const slides=[];
 function clear(position,tagPos){
   if(board[position].kind==='empty')return true;
   if(!passable(position))return false;
   const queue=[position],parent=new Map([[position,null]]),otherEmpty=[];
   while(queue.length){
     const here=queue.shift();
     if(board[here].kind==='empty'){otherEmpty.push(here);break;}
     for(const next of neighbours(here))if(next!==tagPos&&!parent.has(next)&&passable(next)){
       parent.set(next,here);queue.push(next);
     }
   }
   if(!otherEmpty.length)return false;
   let child=otherEmpty[0];
   while(parent.get(child)!==null){
     const previous=parent.get(child);
     if(!move(board,previous,child))return false;
     slides.push({from:previous,to:child});child=previous;
   }
   return board[position].kind==='empty';
 }
 let position=tag();
 const path=pathTo(position,desired);
 if(!path||path.length<7)throw Error('No long traversal path');
 for(const next of path.slice(1)){
   if(!clear(next,position)||!move(board,position,next))throw Error('Cannot create long traversal');
   slides.push({from:position,to:next});position=next;
 }
 if(tag()!==desired||evaluate(board).solved)throw Error('Transport did not challenge');
 return {...scrambled,board,
   solutionMoves:slides.reverse().map(m=>({from:m.to,to:m.from})).concat(scrambled.solutionMoves),
   initialMoves:slides.length+scrambled.initialMoves,
   transportDistance:path.length-1};
}
function signature(board){return board.map(t=>`${t.kind[0]}${t.mask}${t.fixed?'f':''}`).join('|');}
const LEGACY=[{"level":1,"size":5,"board":[{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"source","mask":2,"fixed":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":10,"fixed":false},{"kind":"pipe","mask":10,"fixed":false},{"kind":"sink","mask":8,"fixed":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":10,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false}],"solvedBoard":[{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"source","mask":2,"fixed":true},{"kind":"pipe","mask":10,"fixed":false},{"kind":"pipe","mask":10,"fixed":false},{"kind":"pipe","mask":10,"fixed":false},{"kind":"sink","mask":8,"fixed":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false}],"solutionMoves":[{"from":12,"to":11},{"from":17,"to":12}],"initialMoves":2,"displacement":2,"fixedPipes":0,"walls":0},{"level":2,"size":5,"board":[{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":6,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":12,"fixed":false,"decoy":true},{"kind":"pipe","mask":10,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"source","mask":2,"fixed":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":9,"fixed":false},{"kind":"pipe","mask":12,"fixed":false},{"kind":"sink","mask":8,"fixed":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":3,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false}],"solvedBoard":[{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":12,"fixed":false,"decoy":true},{"kind":"pipe","mask":6,"fixed":false},{"kind":"pipe","mask":10,"fixed":false},{"kind":"pipe","mask":12,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"source","mask":2,"fixed":true},{"kind":"pipe","mask":9,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":3,"fixed":false},{"kind":"sink","mask":8,"fixed":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false}],"solutionMoves":[{"from":13,"to":8},{"from":12,"to":11},{"from":6,"to":5},{"from":1,"to":6},{"from":18,"to":13}],"initialMoves":5,"displacement":8,"fixedPipes":0,"walls":0},{"level":3,"size":5,"board":[{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":12,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"source","mask":2,"fixed":true},{"kind":"pipe","mask":3,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"sink","mask":8,"fixed":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":10,"fixed":false},{"kind":"pipe","mask":6,"fixed":false},{"kind":"pipe","mask":12,"fixed":false,"decoy":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":9,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":3,"fixed":false,"decoy":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"wall","mask":0,"fixed":true},{"kind":"empty","mask":0,"fixed":false}],"solvedBoard":[{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"source","mask":2,"fixed":true},{"kind":"pipe","mask":12,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":6,"fixed":false},{"kind":"sink","mask":8,"fixed":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":3,"fixed":false},{"kind":"pipe","mask":10,"fixed":false},{"kind":"pipe","mask":9,"fixed":false},{"kind":"pipe","mask":12,"fixed":false,"decoy":true},{"kind":"pipe","mask":3,"fixed":false,"decoy":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"wall","mask":0,"fixed":true},{"kind":"empty","mask":0,"fixed":false}],"solutionMoves":[{"from":12,"to":7},{"from":17,"to":18},{"from":13,"to":8},{"from":6,"to":11},{"from":18,"to":13},{"from":7,"to":12},{"from":1,"to":6},{"from":20,"to":15}],"initialMoves":8,"displacement":8,"fixedPipes":0,"walls":1},{"level":4,"size":5,"board":[{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":6,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":3,"fixed":false,"decoy":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":9,"fixed":false},{"kind":"pipe","mask":12,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":6,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":3,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"sink","mask":8,"fixed":true},{"kind":"source","mask":2,"fixed":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":9,"fixed":false},{"kind":"pipe","mask":9,"fixed":false,"decoy":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"wall","mask":0,"fixed":true}],"solvedBoard":[{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":3,"fixed":false,"decoy":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":6,"fixed":false},{"kind":"pipe","mask":12,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":6,"fixed":false},{"kind":"pipe","mask":9,"fixed":false},{"kind":"pipe","mask":3,"fixed":false},{"kind":"sink","mask":8,"fixed":true},{"kind":"source","mask":2,"fixed":true},{"kind":"pipe","mask":9,"fixed":false},{"kind":"pipe","mask":9,"fixed":false,"decoy":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"wall","mask":0,"fixed":true}],"solutionMoves":[{"from":21,"to":16},{"from":1,"to":2},{"from":4,"to":3},{"from":12,"to":13},{"from":10,"to":11},{"from":2,"to":1},{"from":7,"to":12},{"from":22,"to":17},{"from":1,"to":6},{"from":3,"to":2},{"from":6,"to":7}],"initialMoves":11,"displacement":12,"fixedPipes":0,"walls":1},{"level":5,"size":5,"board":[{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":5,"fixed":false,"decoy":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":9,"fixed":false,"decoy":true},{"kind":"pipe","mask":12,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"sink","mask":8,"fixed":true},{"kind":"source","mask":2,"fixed":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":5,"fixed":false},{"kind":"pipe","mask":6,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":3,"fixed":false},{"kind":"pipe","mask":10,"fixed":true},{"kind":"pipe","mask":9,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":9,"fixed":false,"decoy":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"wall","mask":0,"fixed":true}],"solvedBoard":[{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":5,"fixed":false,"decoy":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":9,"fixed":false,"decoy":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":6,"fixed":false},{"kind":"sink","mask":8,"fixed":true},{"kind":"source","mask":2,"fixed":true},{"kind":"pipe","mask":12,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":5,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":3,"fixed":false},{"kind":"pipe","mask":10,"fixed":true},{"kind":"pipe","mask":9,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"pipe","mask":9,"fixed":false,"decoy":true},{"kind":"empty","mask":0,"fixed":false},{"kind":"empty","mask":0,"fixed":false},{"kind":"wall","mask":0,"fixed":true}],"solutionMoves":[{"from":16,"to":11},{"from":13,"to":8},{"from":5,"to":0},{"from":12,"to":13},{"from":6,"to":7},{"from":11,"to":16},{"from":21,"to":22},{"from":16,"to":21},{"from":0,"to":5},{"from":13,"to":12},{"from":21,"to":16},{"from":7,"to":6},{"from":12,"to":13},{"from":22,"to":21},{"from":6,"to":11}],"initialMoves":15,"displacement":5,"fixedPipes":1,"walls":1}]; // exact first five boards from shipped v0.8.0
const stageOf=n=>STAGES.find(s=>n>=s.first&&n<=s.last)||null;
// Timed stages calibrated against player completions or reproducible winning
// routes. Untimed early stages and late endurance finales remain unlimited.
const TIMED_TRIALS_V10=Object.freeze({
 4:[35,50000],5:[22,38000],
 9:[27,68000],10:[32,65000],11:[25,68000],
 15:[35,75000],16:[55,85000],17:[75,90000],18:[145,170000],
 22:[85,100000],23:[145,195000],24:[100,195000],25:[180,270000],
 29:[55,145000],30:[48,125000],31:[35,105000],
 37:[170,255000],38:[185,265000],39:[200,300000],40:[200,320000]
});
function timerFor(n){
 const stage=stageOf(n);if(!stage)return null;
 const pos=n-stage.first;
 if(stage.id>=5&&pos>=stageCount(stage)-2)return null;
 if(pos<3)return null;
 return TIMED_TRIALS_V10[n]?.[1]??null;
}
// Freeze old caps so resumed v0.9.25 campaigns retain their original budget.
const MOVE_CAPS_V9=Object.freeze({
 4:40,5:25,9:30,10:35,11:30,
 15:45,16:55,17:140,18:40,
 22:145,23:25,24:170,25:185,
 29:65,30:55,31:40,
 37:170,38:185,39:200,40:200
});
const MOVE_CAPS_V10=Object.freeze(Object.fromEntries(
 Object.entries(TIMED_TRIALS_V10).map(([n,[cap]])=>[Number(n),cap])));
function moveLimitFor(n){return timerFor(n)!==null?MOVE_CAPS_V10[n]??null:null;}
// Rotate an already audited board and its entire solution route together.
// This changes orientation without changing scramble difficulty or validity.
function rotatedIndex(index,size,turns){
 let {x,y}=at(index,size);
 for(let j=0;j<turns;j++)[x,y]=[size-1-y,x];
 return id(x,y,size);
}
function rotatedMask(mask,turns){
 for(let j=0;j<turns;j++)mask=((mask<<1)&15)|((mask&8)>>3);
 return mask;
}
function rotatePuzzle(p,turns){
 if(!turns)return p;
 const size=p.size,rotate=board=>{
   const result=new Array(board.length);
   board.forEach((tile,index)=>result[rotatedIndex(index,size,turns)]={...tile,mask:rotatedMask(tile.mask,turns),
     ...(Number.isInteger(tile.transportTarget)?{transportTarget:rotatedIndex(tile.transportTarget,size,turns)}:{})});
   return result;
 };
 return {...p,board:rotate(p.board),solvedBoard:rotate(p.solvedBoard),
   solutionMoves:p.solutionMoves.map(m=>({from:rotatedIndex(m.from,size,turns),to:rotatedIndex(m.to,size,turns)}))};
}
const orientationForLevel=n=>[1,3,1,0,3,2][n%6];
const orientationForRandom=seed=>[0,1,3,1,3,2][(seed>>>12)%6];
// Higher campaign stages are scrambled by moving essential pieces, not just
// by wandering the spare blocks around the board. Each candidate remains
// reversible, with an exact legal solution route.
function campaignScramble(solved,seed,steps,attempts=15){
 let best=null,bestScore=-Infinity;
 const working=solved.filter(t=>t.kind==='pipe'&&!t.decoy).length;
 const solvedFlow=evaluate(solved).flow.length;
 for(let attempt=0;attempt<attempts;attempt++){
   const board=clone(solved),random=rng(seed+Math.imul(attempt+1,2654435761)),history=[];
   let prior=null;
   for(let step=0;step<steps;step++){
     const all=legalMoves(board);
     const legal=all.filter(m=>!prior||m.from!==prior.to||m.to!==prior.from);
     const options=legal.length?legal:all;
     if(!options.length)break;
     const weights=options.map(m=>{
       const tile=board[m.from],original=solved[m.from];
       return tile.kind==='pipe'&&!tile.decoy?(original.kind==='pipe'&&original.mask===tile.mask?9:6):1;
     });
     const sum=weights.reduce((x,y)=>x+y,0);
     let pick=random()*sum,index=0;
     for(;index<options.length-1;index++){pick-=weights[index];if(pick<0)break;}
     const chosen=options[index];move(board,chosen.from,chosen.to);
     history.push(chosen);prior=chosen;
   }
   if(evaluate(board).solved)continue;
   const essentialWrong=solved.reduce((n,t,i)=>n+(
     t.kind==='pipe'&&!t.decoy&&
     (board[i].kind!=='pipe'||board[i].mask!==t.mask)?1:0),0);
   const changed=board.reduce((n,t,i)=>n+(
     t.kind!==solved[i].kind||t.mask!==solved[i].mask?1:0),0);
   const connected=evaluate(board).flow.length;
   const score=essentialWrong*8+changed*1.3-connected*1.8;
   if(score>bestScore){
     bestScore=score;
     best={board,solutionMoves:history.slice().reverse().map(m=>({from:m.to,to:m.from})),
       initialMoves:history.length,displacement:changed,
       difficultyMetrics:{essentialWrong,working,initialConnected:connected,solvedFlow}};
   }
   if(essentialWrong>=Math.min(working-2,Math.ceil(working*.74))&&connected<=solvedFlow*.4)break;
 }
 if(!best)throw Error('Unable to scramble campaign stage');
 return best;
}
const cache=new Map();
const FIXED_SEEDS=Object.freeze({1:3074878952,2:4088790921,3:3074894406,4:3074902133,5:4088814102,6:1434386060,7:1434393787,8:420497272,9:420504999,10:3074948495,11:3074956222,12:420528180,13:3074971676,14:420543634,15:3074987130,16:3074994857,17:420566815,18:4088914553,19:1434486511,20:3462302722,21:3075033492,22:3075041219,23:420613177,24:420620904,25:420628631,26:3075072127,27:3075079854,28:420651812,29:420659539,30:420667266}); // Audited 2026-11-18; freeze for this catalogue.
const EXTRA_SEEDS=Object.freeze({6:3074917587,7:4088829556,13:420535907,14:2835629075,20:4088930007,21:3075033492,27:1434548327,28:1434556054,34:1434602416,35:1434610143,41:4089092274,42:4089100001}); // Additional audited puzzle seeds.
function get(n,seedOverride,legacy=false){
 if(!Number.isInteger(n)||n<1||n>MAX_LEVEL)return null;
 const stage=stageOf(n),k=n-stage.first,version=n===18||n===23?10:n===7?9:8;
 const override=Number.isInteger(seedOverride);
 const seed=(override?seedOverride:hashSeed(`gridclub-campaign-v8:${stage.id}:${k}`))>>>0;
 const key=`v${version}:${n}:${seed}`;
 if(!cache.has(key)){
   const endurance=stage.id>=5&&k>=stageCount(stage)-2;
   const dense=(stage.id===4&&k>=stageCount(stage)-2)||
     (stage.id===5&&k>=6)||(stage.id===6&&k>=5);
   const mode=(n===18||n===23)?'advancedFree':n===7?'stagger':dense?(k%2?'weaveA':'weaveB'):
     stage.id>=5?'double':stage.mode;
   const objective=objectiveForLevel(stage,k);
   const all=objective==='all';
   const options={size:stage.size,mode,seed,complexity:1+Math.floor(k/2),
     fixedCount:dense?2:stage.id>=4?Math.min(3,1+Math.floor(k/2)):Math.min(5,Math.floor(k/2)),
     walls:dense?2:stage.id>=4?2:Math.min(3,1+Math.floor(k/2)),
     decoys:dense?0:stage.id<=2?5+k:stage.id===3?9+k:6,
     blocks:dense?5:stage.id<=2?0:stage.id===3?1:2};
   const solvedBoard=network(options);
   if(all)for(const tile of solvedBoard){
     if(tile.kind==='source')tile.requireAllFlow=true;
     // All visible pipes are essential. Former decoys become blank movable
     // blocks so there are no secretly optional pipes in an all-pipes goal.
     if(tile.kind==='pipe'&&tile.decoy){
       tile.kind='block';tile.mask=0;tile.fixed=false;delete tile.decoy;
     }
   }
   const steps=stage.id<=2?25+stage.id*8+k*10:
     stage.id===3?60+k*12:
     stage.id===4?85+k*13:
     dense?(endurance?250:175):105+k*15;
   const scrambled=stage.id>=3?
     campaignScramble(solvedBoard,seed^0x123acdca,steps,dense?18:15):
     scramble(solvedBoard,seed^0x123acdca,steps);
   let candidate={level:n,stage:stage.id,size:stage.size,mode:'levels',
     networkType:options.mode,freeObjective:objective,requireAllFlow:all,
     timerMs:timerFor(n),...scrambled,solvedBoard,
     initialMoves:scrambled.solutionMoves.length,
     fixedPipes:solvedBoard.filter(t=>t.kind==='pipe'&&t.fixed).length,
     walls:solvedBoard.filter(t=>t.kind==='wall').length,catalogVersion:version};
   candidate=rotatePuzzle(candidate,orientationForLevel(n));
   if(!evaluate(candidate.solvedBoard).solved)throw Error('Campaign solution is invalid');
   cache.set(key,candidate);
 }
 const p=cache.get(key);return {...p,board:clone(p.board),solvedBoard:clone(p.solvedBoard),
   solutionMoves:p.solutionMoves.map(m=>({...m}))};
}
// All players receive the same UTC-dated board. Keep this versioned seed
// independent of the numbered Level catalogue for server-side replay.
function hashSeed(text){let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function hasShortWin(initial,maxDepth=4){
 const seen=new Set([signature(initial)]),countLimit=95000;
 let frontier=[initial],count=0;
 for(let depth=1;depth<=maxDepth;depth++){
   const next=[];
   for(const board of frontier){
     for(const m of legalMoves(board)){
       const b=clone(board);move(b,m.from,m.to);
       const key=signature(b);if(seen.has(key))continue;
       if(evaluate(b).solved)return true;
       seen.add(key);count++;
       if(count>=countLimit)return true; // conservative: avoid expensive ambiguous boards
       next.push(b);
     }
   }
   frontier=next;
 }
 return false;
}
const dailyCache=new Map();
// UTC cutover after v0.9.27 server release. Previous daily boards keep their
// seed, board and ranked replay unchanged, including today's live competition.
const DAILY_V2_START='2026-11-27';
function dailyV2(day){
 const seed=hashSeed('gridclub-pipe-daily-v2:'+day);
 const modes=['double','advancedFree','weaveA','double','weaveB','advancedFree','double'];
 const days=Math.floor(Date.parse(day+'T00:00:00Z')/86400000);
 const mode=modes[(days%7+7)%7];
 const solvedBoard=network({size:7,mode,seed,complexity:3,
   fixedCount:2,walls:2,decoys:0,blocks:5,requireAllFlow:true});
 // The goal is every working pipe connected, rather than a short IN-OUT
 // shortcut that ignores the rest of an apparently complex 7x7 board.
 const trial=campaignScramble(solvedBoard,seed^0x729aa07b,
   mode.startsWith('weave')?180:145,20);
 const p=rotatePuzzle({mode:'daily',day,dailyVersion:2,size:7,seed,
   networkType:mode,freeObjective:'all',requireAllFlow:true,timerMs:null,
   ...trial,solvedBoard,initialMoves:trial.solutionMoves.length},
   orientationForRandom(seed));
 if(!evaluate(p.solvedBoard).solved||evaluate(p.board).solved)
   throw Error('Daily v2 board failed validation');
 return p;
}
// Daily v3 is a new UTC cutover, leaving every v1/v2 board intact.
const DAILY_V3_START='2026-11-30';
function dailyV3(day){
 const offset=Math.floor((Date.parse(day+'T00:00:00Z')-Date.parse(DAILY_V3_START+'T00:00:00Z'))/86400000);
 const tier=offset%2===0?'advanced':'expert';
 // Four-day cycle: both objectives occur at both difficulties.
 const objective=['any','all','all','any'][offset%4];
 const base=hashSeed('gridclub-pipe-daily-v3:'+day);
 for(let attempt=0;attempt<16;attempt++){
   const seed=(base+Math.imul(attempt,2654435761))>>>0;
   const p=freePlay(7,seed,objective,tier);
   if(evaluate(p.board).solved||!evaluate(p.solvedBoard).solved||hasShortWin(p.board,2))continue;
   return {...p,mode:'daily',day,dailyVersion:3,timerMs:null};
 }
 throw Error('Daily v3 board failed validation');
}
// Daily v4: accessible rotation, independent of Free Play difficulty.
const DAILY_V4_START='2026-12-09';
const DAILY_V4_ROTATION=Object.freeze([[5,'beginner','any'],[6,'apprentice','all'],[6,'apprentice','any'],[5,'beginner','all'],[6,'apprentice','any'],[7,'advanced','any'],[6,'apprentice','all']]);
// Proposed cutover; release must deploy matching browser and verifier before this UTC date.
const DAILY_V5_START='2026-12-14';
const DAILY_V5_ROTATION=Object.freeze([[6,'apprentice','all'],[6,'apprentice','any'],[7,'advanced','all'],[6,'apprentice','all'],[7,'advanced','any'],[6,'apprentice','all'],[7,'advanced','all']]);
function dailySpec(day){
 if(day>=DAILY_V5_START){const [size,tier,objective]=DAILY_V5_ROTATION[Math.floor((Date.parse(day+'T00:00:00Z')-Date.parse(DAILY_V5_START+'T00:00:00Z'))/86400000)%7];return {size,tier,objective};}
 if(day>=DAILY_V4_START){const [size,tier,objective]=DAILY_V4_ROTATION[Math.floor((Date.parse(day+'T00:00:00Z')-Date.parse(DAILY_V4_START+'T00:00:00Z'))/86400000)%7];return {size,tier,objective};}
 if(day>=DAILY_V3_START){const offset=Math.floor((Date.parse(day+'T00:00:00Z')-Date.parse(DAILY_V3_START+'T00:00:00Z'))/86400000);return {size:7,tier:offset%2===0?'advanced':'expert',objective:['any','all','all','any'][offset%4]};}
 if(day>=DAILY_V2_START)return {size:7,objective:'all'};
 const days=Math.floor(Date.parse(day+'T00:00:00Z')/86400000);return {size:[5,6,7,6,7,5,7][(days%7+7)%7],objective:'any'};
}
function dailyV4(day){
 const {size,tier,objective}=dailySpec(day),all=objective==='all',base=hashSeed('gridclub-pipe-daily-v4:'+day);
 const steps=size===5?12:size===6?22:32;
 for(let attempt=0;attempt<32;attempt++){
   const seed=(base+Math.imul(attempt,2654435761))>>>0;
   try{
     const solvedBoard=network({size,mode:size===7?'multiple':size===6&&seed%3===0?'stagger':'path',seed,complexity:size===5?1:2,fixedCount:size===5?0:1,walls:size===7?1:0,decoys:all?0:size===5?1:2,blocks:size===7?1:0,requireAllFlow:all});
     const trial=scramble(solvedBoard,seed^0x5137af83,steps);
     if(evaluate(trial.board).solved||!evaluate(solvedBoard).solved||hasShortWin(trial.board,2))continue;
     const wrong=solvedBoard.filter((t,i)=>t.kind==='pipe'&&!t.decoy&&(trial.board[i].kind!=='pipe'||trial.board[i].mask!==t.mask)).length;
     if(wrong<(size===5?2:3)||wrong>(size===5?5:size===6?8:11))continue;
     return rotatePuzzle({mode:'daily',day,dailyVersion:4,size,seed,freeTier:tier,freeObjective:objective,requireAllFlow:all,timerMs:null,...trial,solvedBoard,initialMoves:trial.solutionMoves.length},orientationForRandom(seed));
   }catch(_){}
 }
 throw Error('Daily v4 board failed validation');
}
// Intermediate daily: no 5×5 introductory puzzles, more displaced
// essential pipes and longer routes, without importing Expert congestion.
function dailyV5(day){
 const {size,tier,objective}=dailySpec(day),all=objective==='all',base=hashSeed('gridclub-pipe-daily-v5:'+day);
 for(let attempt=0;attempt<48;attempt++){
   const seed=(base+Math.imul(attempt,2654435761))>>>0;
   try{
     const mode=size===6?(seed%3===0?'stagger':'path'):(seed%2?'multiple':'advancedFree');
     const solvedBoard=network({size,mode,seed,complexity:3,fixedCount:size===6?1:2,walls:size===7?1:0,decoys:all?0:2,blocks:size===7?2:1,requireAllFlow:all});
     const trial=scramble(solvedBoard,seed^0x5137af83,size===6?36:52);
     if(evaluate(trial.board).solved||!evaluate(solvedBoard).solved||hasShortWin(trial.board,3))continue;
     const required=solvedBoard.filter(t=>t.kind==='pipe'&&!t.fixed&&!t.decoy).length;
     const wrong=solvedBoard.filter((t,i)=>t.kind==='pipe'&&!t.fixed&&!t.decoy&&(trial.board[i].kind!=='pipe'||trial.board[i].mask!==t.mask)).length;
     if(required<(size===6?7:10)||wrong<(size===6?5:8))continue;
     return rotatePuzzle({mode:'daily',day,dailyVersion:5,size,seed,freeTier:tier,freeObjective:objective,requireAllFlow:all,timerMs:null,...trial,solvedBoard,initialMoves:trial.solutionMoves.length,difficultyMetrics:{requiredPipes:required,displacedPipes:wrong}},orientationForRandom(seed));
   }catch(_){}
 }
 throw Error('Daily v5 board failed validation');
}
function daily(day){
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||
   Number.isNaN(Date.parse(day+'T00:00:00Z')))throw Error('Invalid UTC day');
 if(dailyCache.has(day)){
   const cached=dailyCache.get(day);
   return {...cached,board:clone(cached.board),solvedBoard:clone(cached.solvedBoard),
     solutionMoves:cached.solutionMoves.map(m=>({...m}))};
 }
 if(day>=DAILY_V5_START){
   const p=dailyV5(day);dailyCache.set(day,p);
   return {...p,board:clone(p.board),solvedBoard:clone(p.solvedBoard),solutionMoves:p.solutionMoves.map(m=>({...m}))};
 }
 if(day>=DAILY_V4_START){
   const p=dailyV4(day);dailyCache.set(day,p);
   return {...p,board:clone(p.board),solvedBoard:clone(p.solvedBoard),solutionMoves:p.solutionMoves.map(m=>({...m}))};
 }
 if(day>=DAILY_V3_START){
   const p=dailyV3(day);dailyCache.set(day,p);
   return {...p,board:clone(p.board),solvedBoard:clone(p.solvedBoard),solutionMoves:p.solutionMoves.map(m=>({...m}))};
 }
 if(day>=DAILY_V2_START){
   const p=dailyV2(day);dailyCache.set(day,p);
   return {...p,board:clone(p.board),solvedBoard:clone(p.solvedBoard),
     solutionMoves:p.solutionMoves.map(m=>({...m}))};
 }
 const days=Math.floor(Date.parse(day+'T00:00:00Z')/86400000);
 const size=[5,6,7,6,7,5,7][(days%7+7)%7];
 const base=hashSeed('gridclub-pipe-daily-v094:'+day+':'+size);
 let p=null;
 for(let attempt=0;attempt<10;attempt++){
   const seed=(base+Math.imul(attempt,2654435761))>>>0;
   p=random(size,seed,true);
   if(!hasShortWin(p.board,4))break;
 }
 const result={...p,mode:'daily',day,dailyVersion:1,timerMs:null};dailyCache.set(day,result);
 return {...result,board:clone(result.board),solvedBoard:clone(result.solvedBoard),
   solutionMoves:result.solutionMoves.map(m=>({...m}))};
}
// Fresh Expert Free Play uses densely-connected, serpentine networks instead
// of the old ~11-cell strip. Both known solution and board remain reproducible.
function expertRandom(seed,version=4){
 const size=7;
 let best=null;
 for(let attempt=0;attempt<16;attempt++){
   const designSeed=(seed+Math.imul(attempt,2654435761))>>>0;
   const mode=designSeed%2?'weaveA':'weaveB';
   try{
     // Six movable blank blocks compete for the few true gaps. Almost all
     // remaining pipes belong to a 29-31-cell working network.
     const solvedBoard=network({size,mode,seed:designSeed,complexity:3,
       fixedCount:2,walls:2,decoys:0,blocks:6,requireAllFlow:true});
     const raw=scramble(solvedBoard,designSeed^0x4f4b1133,version===3?170:100);
     // The marked essential elbow is deliberately transported from far
     // across the grid. Reverse slides supply a valid complete solution.
     const scrambled=stretchCorner(raw,mode==='weaveA'?id(1,1,size):id(5,0,size));
     const solutionFlow=evaluate(solvedBoard).flow;
     const needed=solutionFlow.filter(i=>solvedBoard[i].kind==='pipe'&&!solvedBoard[i].fixed);
     const displaced=needed.filter(i=>scrambled.board[i].kind!=='pipe'||
       scrambled.board[i].mask!==solvedBoard[i].mask||scrambled.board[i].fixed);
     const target=solvedBoard.findIndex(t=>t.transportPiece);
     const initial=scrambled.board.findIndex(t=>t.transportPiece);
     const separation=Math.abs(at(target,size).x-at(initial,size).x)+
       Math.abs(at(target,size).y-at(initial,size).y);
     const score=3*displaced.length+separation;
     const candidate={mode:'random',size,seed,timerMs:null,level:null,stage:null,
       ...scrambled,solvedBoard,initialMoves:scrambled.solutionMoves.length,
       networkType:mode,randomLayoutVersion:version,requireAllFlow:true,
       difficultyMetrics:{flowCells:solutionFlow.length,requiredPipes:needed.length,
         displacedPipes:displaced.length,transportDistance:separation,attempt}};
     if(!best||score>best.score)best={puzzle:candidate,score};
     if(displaced.length>=14&&separation>=8)
       return rotatePuzzle(candidate,orientationForRandom(seed));
   }catch(_){/* Retry with another deterministic authored layout. */}
 }
 // A scored fallback is retained for pathological seeds rather than leaving
 // a blank board. Typical candidates pass the stricter thresholds immediately.
 if(!best)throw Error('Unable to prepare Expert puzzle');
 return rotatePuzzle(best.puzzle,orientationForRandom(seed));
}
function random(size,seed,legacy=false){if(![5,6,7].includes(size))throw Error('Unknown Random difficulty');
 seed=Number.isFinite(seed)?seed>>>0:((Date.now()^Math.floor(Math.random()*0xffffffff))>>>0);
 // v1 is the server-owned ranked Daily generator. v2 remains available for
 // previously saved Free Play boards. New Expert Free Play is version 3.
 if(size===7&&legacy!==true&&legacy!==2)return expertRandom(seed,legacy===3?3:4);
 const variety=seed%6,mode=size===7?'loop':'path';
 const options={size,mode,seed,complexity:1+variety%3,fixedCount:size===5?0:size===6?1+variety%3:2+variety%4,
   walls:size===5?0:size===6?variety%3:1+variety%3,
   decoys:size===5?variety%3:size===6?2+variety%4:13+2*variety,
   blocks:size===7?1+variety%4:0};
 const solvedBoard=network(options),scrambled=scramble(solvedBoard,seed^0x4f4b1133,14+size*6+variety*6);
 const candidate={mode:'random',size,seed,timerMs:null,level:null,stage:null,...scrambled,solvedBoard,
   initialMoves:scrambled.solutionMoves.length,networkType:mode,
   randomLayoutVersion:legacy===true?1:legacy===2?2:3};
 return legacy===true?candidate:rotatePuzzle(candidate,orientationForRandom(seed));
}
// Free Play alone offers two explicit win objectives. Ranked Daily and
// numbered Level boards continue to use their own audited rules.
function advancedRandom(seed){
 const size=7;
 let best=null;
 for(let attempt=0;attempt<14;attempt++){
   const candidateSeed=(seed+Math.imul(attempt,2654435761))>>>0;
   try{
     const solvedBoard=network({size,mode:'advancedFree',seed:candidateSeed,
       fixedCount:2,walls:2,decoys:2,blocks:3});
     const scrambled=scramble(solvedBoard,candidateSeed^0x5137af83,85);
     const flow=evaluate(solvedBoard).flow;
     const needed=flow.filter(i=>solvedBoard[i].kind==='pipe'&&!solvedBoard[i].fixed);
     const displaced=needed.filter(i=>scrambled.board[i].kind!=='pipe'||
       scrambled.board[i].mask!==solvedBoard[i].mask||scrambled.board[i].fixed);
     const candidate={mode:'random',size,seed,timerMs:null,level:null,stage:null,
       ...scrambled,solvedBoard,networkType:'advancedFree',
       randomLayoutVersion:6,difficultyMetrics:{
         flowCells:flow.length,displacedPipes:displaced.length,
         requiredPipes:needed.length,attempt
       }};
     if(!best||displaced.length>best.displaced)best={candidate,displaced:displaced.length};
     if(flow.length>=21&&displaced.length>=10)
       return rotatePuzzle(candidate,orientationForRandom(seed));
   }catch(_){/* Try another reproducible seed. */}
 }
 if(!best)throw Error('Unable to create Advanced Free Play');
 return rotatePuzzle(best.candidate,orientationForRandom(seed));
}
function freePlay(size,seed,objective='all',tier=size===5?'beginner':size===6?'apprentice':'expert'){
 if(![5,6,7].includes(size)||!['all','any'].includes(objective)||
   !['beginner','apprentice','advanced','expert'].includes(tier)||
   (size===5&&tier!=='beginner')||(size===6&&tier!=='apprentice')||
   (size===7&&!['advanced','expert'].includes(tier)))
   throw Error('Unknown Free Play goal');
 const original=tier==='advanced'?advancedRandom(seed):random(size,seed,false);
 // Expert/All is exactly the original v3 challenge, including the distant
 // marked pipe, so existing results remain directly comparable.
 if(tier==='expert'&&objective==='all')
   return {...original,freeObjective:'all',freeTier:tier};
 const board=clone(original.board),solvedBoard=clone(original.solvedBoard);
 for(const current of [board,solvedBoard])for(const tile of current){
   if(tile.kind==='source'){
     if(objective==='all')tile.requireAllFlow=true;
     else delete tile.requireAllFlow;
   }
   // "Use all pipes" means ALL visible pipes, not just some invisible
   // subset. Repurpose optional decoy pipes as movable blank blocks in
   // both the generated and solved boards. Movement remains reversible.
   if(objective==='all'&&tile.kind==='pipe'&&tile.decoy){
     tile.kind='block';tile.mask=0;tile.fixed=false;
     delete tile.decoy;
   }
   // In "Use any pipes", connecting IN to OUT without leaking is the entire
   // objective: no secretly compulsory marked piece or target location.
   if(objective==='any'){
     delete tile.transportPiece;
     delete tile.transportTarget;
   }
 }
 const puzzle={...original,board,solvedBoard,freeObjective:objective,freeTier:tier,
   requireAllFlow:objective==='all',randomLayoutVersion:tier==='advanced'?6:5};
 if(!evaluate(solvedBoard).solved)throw Error('Free Play goal has no valid completion');
 return puzzle;
}
function validateBoard(b){const size=sizeOf(b);return !!size&&b.every(t=>t&&['empty','wall','block','pipe','source','sink'].includes(t.kind)&&Number.isInteger(t.mask)&&t.mask>=0&&t.mask<=15&&typeof t.fixed==='boolean'&&(t.kind==='pipe'||t.kind==='source'||t.kind==='sink'||t.mask===0))&&[1,2].includes(b.filter(t=>t.kind==='source').length)&&[1,2].includes(b.filter(t=>t.kind==='sink').length);}
return Object.freeze({SIZE,MAX_LEVEL,MOVE_CAPS_V9,MOVE_CAPS_V10,TIMED_TRIALS_V10,DAILY_V2_START,DAILY_V3_START,DAILY_V4_START,DAILY_V5_START,dailySpec,N,E,S,W,DIRECTIONS,STAGES,stageCount,objectiveForLevel,sizeOf,at,id,adjacent,direction,clone,rng,get,random,freePlay,daily,hashSeed,stageOf,timerFor,moveLimitFor,move,canMove,straightSlidePath,legalMoves,evaluate,traceLeak,validateBoard,signature});
});
