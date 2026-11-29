/* Blocks Out prototype: geometry-based extraction, discrete collision-safe slides. */
(function(root){'use strict';
const dirs=[[1,0],[-1,0],[0,1],[0,-1]],copy=a=>a.map(b=>b&&({...b,c:b.c.map(p=>p.slice())})),rect=(w,h)=>Array.from({length:w*h},(_,i)=>[i%w,Math.floor(i/w)]);
const piece=(x,y,w,h,m='free',target=true,color='')=>({x,y,c:rect(w,h),m,target,color});
const dimensions={beginner:4,easy:5,medium:6};
const inside=(p,x,y)=>x>=0&&x<p.n&&y>=0&&y<p.n&&!(p.walls||[]).some(w=>w[0]===x&&w[1]===y);
const cells=b=>b.c.map(([x,y])=>[x+b.x,y+b.y]);
const occ=(s,i)=>new Set(s.flatMap((b,j)=>b&&j!==i?cells(b).map(p=>p.join(',')):[]));
const allowed=(b,dx,dy)=>b&&((b.m==='free')||(b.m==='h'&&dy===0)||(b.m==='v'&&dx===0));
function actions(p,s,i,dx,dy){
 const b=s[i];if(!allowed(b,dx,dy)||Math.abs(dx)+Math.abs(dy)!==1)return [];
 const occupied=occ(s,i),out=[],old=cells(b),side=dx===1?'right':dx===-1?'left':dy===1?'bottom':'top';
 for(let k=1;k<=p.n;k++){
  const next=old.map(([x,y])=>[x+dx*k,y+dy*k]);
  if(next.some(([x,y])=>x<0||y<0||x>=p.n||y>=p.n)){
   const cross=next.filter(([x,y])=>x<0||y<0||x>=p.n||y>=p.n);
   const footprint=old.map(q=>dx?q[1]:q[0]);
   const gate=p.exits.find(e=>e.side===side&&(!e.color||e.color===b.color)&&footprint.every(v=>v>=e.start&&v<e.start+e.width));
   if(b.target&&gate&&cross.every(([x,y])=>dx?y>=0&&y<p.n:x>=0&&x<p.n)){let clear=true;for(let t=k;t<=p.n*2;t++){const remaining=old.map(([x,y])=>[x+dx*t,y+dy*t]).filter(([x,y])=>x>=0&&y>=0&&x<p.n&&y<p.n);if(!remaining.length)break;if(remaining.some(([x,y])=>!inside(p,x,y)||occupied.has(x+','+y))){clear=false;break;}}if(clear)out.push({i,dx,dy,k,out:true});}
   break;
  }
  if(next.some(([x,y])=>!inside(p,x,y)||occupied.has(x+','+y)))break;
  out.push({i,dx,dy,k,out:false});
 }
 return out;
}
function rotate(p,s,i,turn=1){
 const b=s[i];if(!b||b.m!=='pivot'||!b.pivot||Math.abs(turn)!==1)return null;
 const [px,py]=b.pivot,occupied=occ(s,i);
 const c=b.c.map(([x,y])=>[px-turn*(y-py),py+turn*(x-px)]);
 // Conservative sweep envelope: every grid cell in each arm's swept bounding box must be clear.
 for(let j=0;j<c.length;j++){const [x,y]=b.c[j],[u,v]=c[j];for(let a=Math.min(x,u,px);a<=Math.max(x,u,px);a++)for(let d=Math.min(y,v,py);d<=Math.max(y,v,py);d++){const X=a+b.x,Y=d+b.y;if(!inside(p,X,Y)||occupied.has(X+','+Y))return null;}}
 return {i,turn,c};
}
function apply(s,a){const n=s.slice(),b=s[a.i];n[a.i]=a.out?null:a.turn?{...b,c:a.c}:{...b,x:b.x+a.dx*a.k,y:b.y+a.dy*a.k};return n;}
const won=s=>!s.some(b=>b&&b.target),key=s=>s.map(b=>b?b.x+','+b.y+(b.m==='pivot'?':'+b.c.map(c=>c.join(',')).join(';'):''):'-').join('|');
function valid(p,s){const seen=new Set();return s.every(b=>!b||cells(b).every(([x,y])=>{const k=x+','+y;if(!inside(p,x,y)||seen.has(k))return false;seen.add(k);return true;}));}
function solve(p,s=p.blocks,limit=40000){
 if(!valid(p,s))return null;
 const nodes=[{s,prev:-1,a:null,depth:0}],seen=new Set([key(s)]);
 for(let q=0;q<nodes.length&&q<limit;q++){
  const node=nodes[q];if(won(node.s)){const path=[];for(let j=q;nodes[j].prev>=0;j=nodes[j].prev)path.push(nodes[j].a);return path.reverse();}
  for(let i=0;i<node.s.length;i++){const b=node.s[i];if(!b)continue;const moves=dirs.flatMap(([dx,dy])=>actions(p,node.s,i,dx,dy));if(b.m==='pivot')for(const t of [-1,1]){const r=rotate(p,node.s,i,t);if(r)moves.push(r);}
   for(const a of moves){const next=apply(node.s,a),k=key(next);if(seen.has(k))continue;seen.add(k);nodes.push({s:next,prev:q,a,depth:node.depth+1});if(nodes.length>=limit)return null;}
  }
 }
 return null;
}
const gate=(side,start,width)=>({side,start,width});
const bank={
 beginner:[
 {n:4,exits:[gate('right',1,1),gate('bottom',1,2)],blocks:[piece(0,0,2,1),piece(1,1,1,2),piece(2,1,2,1),piece(0,2,1,2,'free',false)]},
 {n:4,exits:[gate('top',1,1),gate('left',2,2)],blocks:[piece(0,0,1,2),piece(1,1,2,1),piece(2,2,2,1),piece(1,3,2,1,'free',false)]},
 {n:4,exits:[gate('right',0,2),gate('bottom',2,1)],blocks:[piece(0,0,1,2),piece(1,2,2,1),piece(3,1,1,2),piece(1,0,2,1,'free',false)]}
 ],
 easy:[
 {n:5,exits:[gate('right',2,1),gate('bottom',1,1),gate('top',3,2)],blocks:[piece(0,2,2,1,'h'),piece(1,0,1,2,'v'),piece(3,3,2,1),piece(2,1,1,2,'v',false),piece(3,1,2,1,'h',false)]},
 {n:5,exits:[gate('left',1,1),gate('top',2,1),gate('bottom',3,2)],blocks:[piece(3,1,2,1,'h'),piece(2,3,1,2,'v'),piece(0,3,2,1),piece(1,0,1,2,'v',false),piece(2,2,2,1,'h',false)]},
 {n:5,exits:[gate('right',3,1),gate('top',1,1),gate('left',0,2)],blocks:[piece(0,3,2,1,'h'),piece(1,1,1,2,'v'),piece(3,1,1,2),piece(2,2,1,2,'v',false),piece(0,0,2,1,'h',false)]}
 ],
 medium:[
 {n:6,exits:[gate('right',2,1),gate('bottom',1,1),gate('top',3,2)],blocks:[piece(0,2,2,1,'h'),piece(1,0,1,2,'v'),piece(3,4,2,2),piece(2,1,1,3,'v',false),piece(3,1,2,1,'h',false),piece(5,3,1,1,'fixed',false)]},
 {n:6,exits:[gate('left',3,1),gate('top',2,1),gate('bottom',3,2)],blocks:[piece(4,3,2,1,'h'),piece(2,4,1,2,'v'),piece(0,0,2,2),piece(3,2,1,2,'v',false),piece(1,2,2,1,'h',false),piece(0,4,1,1,'fixed',false)]},
 {n:6,exits:[gate('right',4,1),gate('top',1,1),gate('left',0,2)],blocks:[piece(0,4,3,1,'h'),piece(1,1,1,2,'v'),piece(4,0,2,2),piece(3,2,1,3,'v',false),piece(0,0,2,1,'h',false),piece(5,3,1,1,'fixed',false)]}
 ]};
function transform(p,turn,flip){
 const n=p.n,point=(x,y)=>{if(flip)x=n-1-x;for(let t=0;t<turn;t++)[x,y]=[n-1-y,x];return [x,y];};
 const blocks=p.blocks.map(b=>{const a=cells(b).map(([x,y])=>point(x,y)),x=Math.min(...a.map(v=>v[0])),y=Math.min(...a.map(v=>v[1]));return {...b,x,y,m:turn%2&&b.m==='h'?'v':turn%2&&b.m==='v'?'h':b.m,c:a.map(([u,v])=>[u-x,v-y])};});
 const exits=p.exits.map(e=>{const a=Array.from({length:e.width},(_,i)=>{const k=e.start+i;return point(e.side==='left'?-1:e.side==='right'?n:k,e.side==='top'?-1:e.side==='bottom'?n:k);});const [x,y]=a[0],side=x<0?'left':x>=n?'right':y<0?'top':'bottom';return {...e,side,start:Math.min(...a.map(q=>side==='left'||side==='right'?q[1]:q[0]))};});
 return {n,blocks,exits};
}
function generate(mode,variant){const list=bank[mode]||bank.beginner;const v=((variant%24)+24)%24;const p=transform(list[v%3],Math.floor(v/3)%4,v>=12);return {...p,mode,variant:v};}
root.BlocksOutEngine=Object.freeze({dimensions,bank,generate,copy,actions,rotate,apply,won,valid,solve,cells,key});
})(globalThis);