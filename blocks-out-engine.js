/* Blocks Out prototype: geometry-based extraction, discrete collision-safe slides. */
(function(root){'use strict';
const dirs=[[1,0],[-1,0],[0,1],[0,-1]],copy=a=>a.map(b=>b&&({...b,c:b.c.map(p=>p.slice())})),rect=(w,h)=>Array.from({length:w*h},(_,i)=>[i%w,Math.floor(i/w)]);
const piece=(x,y,w,h,m='free',target=true,color='')=>({x,y,c:rect(w,h),m,target,color});
const dimensions={beginner:4,easy:5,medium:5};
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
   if(b.target&&!b.special&&gate&&cross.every(([x,y])=>dx?y>=0&&y<p.n:x>=0&&x<p.n)){let clear=true;for(let t=k;t<=p.n*2;t++){const remaining=old.map(([x,y])=>[x+dx*t,y+dy*t]).filter(([x,y])=>x>=0&&y>=0&&x<p.n&&y<p.n);if(!remaining.length)break;if(remaining.some(([x,y])=>!inside(p,x,y)||occupied.has(x+','+y))){clear=false;break;}}if(clear)out.push({i,dx,dy,k,out:true});}
   break;
  }
  if(next.some(([x,y])=>!inside(p,x,y)||occupied.has(x+','+y)))break;
  out.push({i,dx,dy,k,out:false});
 }
 return out;
}
function rotationArea(p,s,i,turn=1,ignore=-1){
 const b=s[i];if(!b||b.m!=='pivot'||!b.pivot||Math.abs(turn)!==1)return null;
 const [px,py]=b.pivot,occupied=occ(s.map((q,j)=>j===ignore?null:q),i),original=new Set(cells(b).map(q=>q.join(','))),area=new Map();
 const c=b.c.map(([x,y])=>[px-turn*(y-py),py+turn*(x-px)]);
 for(let j=0;j<c.length;j++){const [x,y]=b.c[j],[u,v]=c[j];for(let a=Math.min(x,u,px);a<=Math.max(x,u,px);a++)for(let d=Math.min(y,v,py);d<=Math.max(y,v,py);d++){const X=a+b.x,Y=d+b.y,k=X+','+Y;if(!original.has(k))area.set(k,[X,Y]);}}
 const required=[...area.values()],blocked=required.filter(([x,y])=>!inside(p,x,y)||occupied.has(x+','+y));
 return {c,required,blocked};
}
function rotate(p,s,i,turn=1){const r=rotationArea(p,s,i,turn);return r&&!r.blocked.length?{i,turn,c:r.c}:null;}
function motorContact(m,b){return m.pivot&&cells(b).some(([x,y])=>Math.abs(x-m.x-m.pivot[0])+Math.abs(y-m.y-m.pivot[1])===1);}
const adjacent=(a,b)=>cells(a).some(([x,y])=>cells(b).some(([u,v])=>Math.abs(x-u)+Math.abs(y-v)===1));
const aligned=(a,b)=>!!(a.face&&b.face&&a.port&&b.port&&a.face[0]===-b.face[0]&&a.face[1]===-b.face[1]&&a.x+a.port[0]+a.face[0]===b.x+b.port[0]&&a.y+a.port[1]+a.face[1]===b.y+b.port[1]);
function resolve(p,s){let n=s.slice();for(let i=0;i<n.length;i++){const a=n[i];if(!a?.special)continue;for(let j=i+1;j<n.length;j++){const b=n[j];if(!b?.special||a.pair!==b.pair||!adjacent(a,b))continue;const types=[a.special,b.special];
 if(types.includes('motor')&&types.includes('battery')){const mi=a.special==='motor'?i:j,bi=mi===i?j:i,m=n[mi],battery=n[bi];if(!motorContact(m,battery))continue;const r=rotationArea(p,n,mi,m.turn||1,bi);if(!r||r.blocked.length)continue;const minX=Math.min(...r.c.map(q=>q[0])),minY=Math.min(...r.c.map(q=>q[1]));n[mi]={...m,x:m.x+minX,y:m.y+minY,c:r.c.map(([x,y])=>[x-minX,y-minY]),pivot:[m.pivot[0]-minX,m.pivot[1]-minY],special:null,m:'fixed',powered:true};n[bi]=null;break;}
 if(types.includes('lock')&&types.includes('key')||types.includes('ice')&&types.includes('heat')){for(const k of [i,j]){const q=n[k];n[k]={...q,special:null,m:q.releaseMode||q.m};}break;}
 if(types.every(t=>t==='magnet')&&aligned(a,b)){const all=[...cells(a),...cells(b)],x=Math.min(...all.map(c=>c[0])),y=Math.min(...all.map(c=>c[1]));n[i]={...a,x,y,c:all.map(([u,v])=>[u-x,v-y]),m:'free',special:null,weight:(a.weight||1)+(b.weight||1)};n[j]=null;break;}
 }}return n;}
function apply(s,a,p){const n=s.slice(),b=s[a.i];n[a.i]=a.out?null:a.turn?{...b,c:a.c}:{...b,x:b.x+a.dx*a.k,y:b.y+a.dy*a.k};return p?resolve(p,n):n;}
const won=s=>!s.some(b=>b&&(b.target||b.special)),key=s=>s.map(b=>b?b.x+','+b.y+':'+(b.special||'')+':'+b.m+':'+b.c.map(c=>c.join(',')).join(';'):'-').join('|');
function valid(p,s){const seen=new Set();return s.every(b=>!b||cells(b).every(([x,y])=>{const k=x+','+y;if(!inside(p,x,y)||seen.has(k))return false;seen.add(k);return true;}));}
function search(p,s=p.blocks,limit=40000){
 if(!valid(p,s))return {path:null,exhausted:true};
 const nodes=[{s,prev:-1,a:null,depth:0}],seen=new Set([key(s)]);
 for(let q=0;q<nodes.length&&q<limit;q++){
  const node=nodes[q];if(won(node.s)){const path=[];for(let j=q;nodes[j].prev>=0;j=nodes[j].prev)path.push(nodes[j].a);return {path:path.reverse(),exhausted:false};}
  for(let i=0;i<node.s.length;i++){const b=node.s[i];if(!b)continue;const moves=dirs.flatMap(([dx,dy])=>actions(p,node.s,i,dx,dy));if(b.m==='pivot'&&!b.special)for(const t of [-1,1]){const r=rotate(p,node.s,i,t);if(r)moves.push(r);}
   for(const a of moves){const next=apply(node.s,a,p),k=key(next);if(seen.has(k))continue;seen.add(k);nodes.push({s:next,prev:q,a,depth:node.depth+1});if(nodes.length>=limit)return {path:null,exhausted:false};}
  }
 }
 return {path:null,exhausted:true};
}
function solve(p,s=p.blocks,limit=40000){return search(p,s,limit).path;}
const gate=(side,start,width)=>({side,start,width});
const bank={"beginner":[{"n":4,"exits":[{"side":"right","start":2,"width":1}],"blocks":[{"x":0,"y":1,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""},{"x":2,"y":0,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""},{"x":0,"y":2,"c":[[0,0],[0,1]],"m":"free","target":false,"color":""},{"x":2,"y":1,"c":[[0,0],[1,0],[0,1],[1,1]],"m":"free","target":false,"color":""},{"x":1,"y":3,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""}]},{"n":4,"exits":[{"side":"right","start":2,"width":1}],"blocks":[{"x":1,"y":1,"c":[[0,0],[1,0],[2,0]],"m":"free","target":true,"color":""},{"x":0,"y":1,"c":[[0,0],[0,1]],"m":"free","target":false,"color":""},{"x":2,"y":3,"c":[[0,0]],"m":"free","target":true,"color":""},{"x":1,"y":2,"c":[[0,0],[0,1]],"m":"free","target":false,"color":""},{"x":0,"y":0,"c":[[0,0],[1,0],[2,0]],"m":"free","target":true,"color":""},{"x":2,"y":2,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""}]},{"n":4,"exits":[{"side":"right","start":1,"width":1}],"blocks":[{"x":1,"y":1,"c":[[0,0],[0,1]],"m":"free","target":false,"color":""},{"x":1,"y":0,"c":[[0,0],[1,0],[2,0]],"m":"free","target":true,"color":""},{"x":2,"y":2,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""},{"x":0,"y":0,"c":[[0,0],[0,1]],"m":"free","target":false,"color":""},{"x":2,"y":1,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""},{"x":2,"y":3,"c":[[0,0]],"m":"free","target":true,"color":""}]},{"n":4,"exits":[{"side":"right","start":2,"width":1}],"blocks":[{"x":3,"y":0,"c":[[0,0],[0,1]],"m":"free","target":false,"color":""},{"x":0,"y":1,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""},{"x":0,"y":3,"c":[[0,0],[1,0],[2,0]],"m":"free","target":true,"color":""},{"x":1,"y":0,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""},{"x":2,"y":2,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""},{"x":2,"y":1,"c":[[0,0]],"m":"free","target":false,"color":""}]}],"easy":[{"n":5,"exits":[{"side":"right","start":0,"width":2}],"blocks":[{"x":2,"y":2,"c":[[0,0],[1,0],[0,1],[1,1]],"m":"free","target":true,"color":""},{"x":2,"y":4,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""},{"x":0,"y":0,"c":[[0,0],[0,1]],"m":"free","target":true,"color":""},{"x":2,"y":1,"c":[[0,0],[1,0],[2,0]],"m":"h","target":true,"color":""},{"x":1,"y":2,"c":[[0,0],[0,1]],"m":"v","target":false,"color":""},{"x":4,"y":2,"c":[[0,0],[0,1],[0,2]],"m":"v","target":false,"color":""},{"x":3,"y":0,"c":[[0,0],[1,0]],"m":"h","target":true,"color":""},{"x":1,"y":0,"c":[[0,0],[1,0]],"m":"h","target":false,"color":""}]},{"n":5,"exits":[{"side":"right","start":3,"width":2}],"blocks":[{"x":2,"y":2,"c":[[0,0],[0,1]],"m":"free","target":true,"color":""},{"x":0,"y":3,"c":[[0,0],[1,0],[0,1],[1,1]],"m":"free","target":true,"color":""},{"x":4,"y":2,"c":[[0,0],[0,1],[0,2]],"m":"v","target":false,"color":""},{"x":1,"y":0,"c":[[0,0],[1,0],[2,0]],"m":"free","target":true,"color":""},{"x":0,"y":2,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""},{"x":0,"y":1,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""},{"x":3,"y":1,"c":[[0,0],[0,1],[0,2]],"m":"free","target":false,"color":""}]}],"medium":[{"n":5,"exits":[{"side":"right","start":3,"width":1}],"blocks":[{"x":2,"y":2,"c":[[0,0],[1,0],[0,1],[1,1]],"m":"free","target":false,"color":""},{"x":0,"y":3,"c":[[0,0],[1,0],[0,1],[1,1]],"m":"free","target":false,"color":""},{"x":0,"y":0,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""},{"x":2,"y":4,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""},{"x":0,"y":1,"c":[[0,0],[1,0],[0,1],[1,1]],"m":"free","target":false,"color":""},{"x":4,"y":3,"c":[[0,0],[0,1]],"m":"v","target":false,"color":""},{"x":2,"y":0,"c":[[0,0],[1,0],[2,0]],"m":"free","target":true,"color":""}]},{"n":5,"exits":[{"side":"right","start":0,"width":2}],"blocks":[{"x":2,"y":2,"c":[[0,0],[1,0],[0,1],[1,1]],"m":"free","target":true,"color":"","special":"key","pair":1},{"x":2,"y":4,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""},{"x":0,"y":0,"c":[[0,0],[0,1]],"m":"fixed","target":true,"color":"","special":"lock","pair":1,"releaseMode":"free"},{"x":2,"y":1,"c":[[0,0],[1,0],[2,0]],"m":"h","target":true,"color":""},{"x":1,"y":2,"c":[[0,0],[0,1]],"m":"v","target":false,"color":""},{"x":4,"y":2,"c":[[0,0],[0,1],[0,2]],"m":"v","target":false,"color":""},{"x":3,"y":0,"c":[[0,0],[1,0]],"m":"h","target":true,"color":""},{"x":1,"y":0,"c":[[0,0],[1,0]],"m":"h","target":false,"color":""}]},{"n":5,"exits":[{"side":"right","start":0,"width":2}],"blocks":[{"x":2,"y":2,"c":[[0,0],[1,0],[0,1],[1,1]],"m":"free","target":true,"color":""},{"x":2,"y":4,"c":[[0,0],[1,0]],"m":"free","target":true,"color":"","special":"key","pair":1},{"x":0,"y":0,"c":[[0,0],[0,1]],"m":"free","target":true,"color":""},{"x":2,"y":1,"c":[[0,0],[1,0],[2,0]],"m":"fixed","target":true,"color":"","special":"lock","pair":1,"releaseMode":"h"},{"x":1,"y":2,"c":[[0,0],[0,1]],"m":"v","target":false,"color":""},{"x":4,"y":2,"c":[[0,0],[0,1],[0,2]],"m":"v","target":false,"color":""},{"x":3,"y":0,"c":[[0,0],[1,0]],"m":"h","target":true,"color":""},{"x":1,"y":0,"c":[[0,0],[1,0]],"m":"h","target":false,"color":""}]},{"n":5,"exits":[{"side":"right","start":0,"width":2}],"blocks":[{"x":2,"y":2,"c":[[0,0],[1,0],[0,1],[1,1]],"m":"free","target":true,"color":"","special":"heat","pair":1},{"x":2,"y":4,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""},{"x":0,"y":0,"c":[[0,0],[0,1]],"m":"fixed","target":true,"color":"","special":"ice","pair":1,"releaseMode":"free"},{"x":2,"y":1,"c":[[0,0],[1,0],[2,0]],"m":"h","target":true,"color":""},{"x":1,"y":2,"c":[[0,0],[0,1]],"m":"v","target":false,"color":""},{"x":4,"y":2,"c":[[0,0],[0,1],[0,2]],"m":"v","target":false,"color":""},{"x":3,"y":0,"c":[[0,0],[1,0]],"m":"h","target":true,"color":""},{"x":1,"y":0,"c":[[0,0],[1,0]],"m":"h","target":false,"color":""}]},{"n":5,"exits":[{"side":"bottom","start":1,"width":2}],"blocks":[{"x":0,"y":1,"c":[[0,0],[0,1]],"m":"free","target":true,"color":"","special":"magnet","pair":1,"face":[0,1],"port":[0,1]},{"x":3,"y":0,"c":[[0,0],[1,0]],"m":"free","target":true,"color":"","special":"magnet","pair":1,"face":[0,-1],"port":[0,0]},{"x":1,"y":0,"c":[[0,0],[1,0],[0,1],[1,1]],"m":"free","target":true,"color":""},{"x":4,"y":2,"c":[[0,0],[0,1],[0,2]],"m":"v","target":false,"color":""}]},{"n":5,"exits":[{"side":"right","start":1,"width":2}],"blocks":[{"x":0,"y":0,"c":[[0,0],[1,0]],"m":"free","target":true,"color":"","special":"magnet","pair":1,"face":[1,0],"port":[1,0]},{"x":3,"y":3,"c":[[0,0],[0,1]],"m":"free","target":true,"color":"","special":"magnet","pair":1,"face":[-1,0],"port":[0,1]},{"x":1,"y":2,"c":[[0,0],[1,0],[0,1],[1,1]],"m":"free","target":true,"color":""},{"x":4,"y":0,"c":[[0,0],[0,1]],"m":"v","target":false,"color":""}]},{"n":5,"exits":[{"side":"bottom","start":1,"width":2}],"blocks":[{"x":0,"y":0,"c":[[0,0],[0,1]],"m":"free","target":true,"color":"","special":"magnet","pair":1,"face":[0,1],"port":[0,1]},{"x":3,"y":1,"c":[[0,0],[1,0]],"m":"free","target":true,"color":"","special":"magnet","pair":1,"face":[0,-1],"port":[0,0]},{"x":1,"y":2,"c":[[0,0],[1,0],[0,1],[1,1]],"m":"free","target":true,"color":""},{"x":4,"y":3,"c":[[0,0],[0,1]],"m":"v","target":false,"color":""}]},{"n":5,"exits":[{"side":"right","start":1,"width":2}],"blocks":[{"x":0,"y":0,"c":[[0,0],[1,0]],"m":"free","target":true,"color":"","special":"magnet","pair":1,"face":[1,0],"port":[1,0]},{"x":3,"y":3,"c":[[0,0],[0,1]],"m":"free","target":true,"color":"","special":"magnet","pair":1,"face":[-1,0],"port":[0,1]},{"x":1,"y":2,"c":[[0,0],[1,0],[0,1],[1,1]],"m":"free","target":true,"color":""},{"x":3,"y":0,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""}]},{"n":5,"exits":[{"side":"bottom","start":1,"width":2}],"blocks":[{"x":0,"y":1,"c":[[0,0],[0,1]],"m":"free","target":true,"color":"","special":"magnet","pair":1,"face":[0,1],"port":[0,1]},{"x":3,"y":0,"c":[[0,0],[1,0]],"m":"free","target":true,"color":"","special":"magnet","pair":1,"face":[0,-1],"port":[0,0]},{"x":1,"y":0,"c":[[0,0],[1,0],[0,1],[1,1]],"m":"free","target":true,"color":""},{"x":2,"y":3,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""},{"x":4,"y":2,"c":[[0,0],[0,1],[0,2]],"m":"v","target":false,"color":""}]},{"n":5,"exits":[{"side":"right","start":2,"width":1}],"blocks":[{"x":3,"y":1,"c":[[0,0],[0,1]],"m":"pivot","target":false,"color":"","special":"motor","pair":1,"pivot":[0,0],"turn":1},{"x":0,"y":0,"c":[[0,0]],"m":"free","target":false,"color":"","special":"battery","pair":1},{"x":0,"y":2,"c":[[0,0],[1,0]],"m":"h","target":true,"color":""},{"x":0,"y":3,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""},{"x":2,"y":1,"c":[[0,0]],"m":"free","target":false,"color":""}]},{"n":5,"exits":[{"side":"right","start":2,"width":1}],"blocks":[{"x":3,"y":0,"c":[[0,0],[0,1],[0,2]],"m":"pivot","target":false,"color":"","special":"motor","pair":1,"pivot":[0,1],"turn":1},{"x":0,"y":0,"c":[[0,0]],"m":"free","target":false,"color":"","special":"battery","pair":1},{"x":0,"y":2,"c":[[0,0],[1,0]],"m":"h","target":true,"color":""},{"x":0,"y":3,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""},{"x":4,"y":0,"c":[[0,0],[0,1]],"m":"v","target":false,"color":""}]},{"n":5,"exits":[{"side":"right","start":2,"width":1}],"blocks":[{"x":2,"y":1,"c":[[0,0],[0,1]],"m":"pivot","target":false,"color":"","special":"motor","pair":1,"pivot":[0,0],"turn":-1},{"x":0,"y":0,"c":[[0,0]],"m":"free","target":false,"color":"","special":"battery","pair":1},{"x":0,"y":2,"c":[[0,0],[1,0]],"m":"h","target":true,"color":""},{"x":0,"y":3,"c":[[0,0],[1,0]],"m":"free","target":true,"color":""},{"x":3,"y":1,"c":[[0,0]],"m":"free","target":false,"color":""}]}]};
function transform(p,turn,flip){
 const n=p.n,point=(x,y)=>{if(flip)x=n-1-x;for(let t=0;t<turn;t++)[x,y]=[n-1-y,x];return [x,y];};
 const vector=([x,y])=>{if(flip)x=-x;for(let t=0;t<turn;t++)[x,y]=[-y,x];return [x,y];};
 const blocks=p.blocks.map(b=>{const a=cells(b).map(([x,y])=>point(x,y)),x=Math.min(...a.map(v=>v[0])),y=Math.min(...a.map(v=>v[1]));return {...b,x,y,...(b.face?{face:vector(b.face)}:{}),...(b.port?{port:point(b.x+b.port[0],b.y+b.port[1]).map((v,i)=>v-(i===0?x:y))}:{}),...(b.pivot?{pivot:point(b.x+b.pivot[0],b.y+b.pivot[1]).map((v,i)=>v-(i===0?x:y)),turn:(b.turn||1)*(flip?-1:1)}:{}),...(b.releaseMode?{releaseMode:turn%2&&b.releaseMode==='h'?'v':turn%2&&b.releaseMode==='v'?'h':b.releaseMode}:{}),m:turn%2&&b.m==='h'?'v':turn%2&&b.m==='v'?'h':b.m,c:a.map(([u,v])=>[u-x,v-y])};});
 const exits=p.exits.map(e=>{const a=Array.from({length:e.width},(_,i)=>{const k=e.start+i;return point(e.side==='left'?-1:e.side==='right'?n:k,e.side==='top'?-1:e.side==='bottom'?n:k);});const [x,y]=a[0],side=x<0?'left':x>=n?'right':y<0?'top':'bottom';return {...e,side,start:Math.min(...a.map(q=>side==='left'||side==='right'?q[1]:q[0]))};});
 return {n,blocks,exits};
}
function generate(mode,variant){const list=bank[mode]||bank.beginner;const count=list.length*8,v=((variant%count)+count)%count;const p=transform(list[v%list.length],Math.floor(v/list.length)%4,v>=list.length*4);return {...p,mode,variant:v};}

/* Plan a continuous drag without ever allowing a diagonal or skipping an obstruction.
   A segment commits at a turn, reversal, exit, or release. */
function dragPlan(p,s,d,x,y,finish=false){
 const b=s[d.i];if(!b)return {end:true};
 const rx=x-d.x,ry=y-d.y;
 const allowedAxis=b.m==='h'?'x':b.m==='v'?'y':null;
 const eps=.12;
 if(!d.axis){
  if(Math.max(Math.abs(rx),Math.abs(ry))<eps)return {preview:null};
  d.axis=allowedAxis||(Math.abs(rx)>=Math.abs(ry)?'x':'y');
 }
 const along=d.axis==='x'?rx:ry,cross=d.axis==='x'?ry:rx;
 // Determine whether a turn is wanted relative to the most recent snapped position.
 // When a new event contains both legs, find the first legal segment before turning.
 const sign=Math.sign(along)||d.sign||1;
 const dx=d.axis==='x'?sign:0,dy=d.axis==='y'?sign:0;
 const legal=actions(p,s,d.i,dx,dy),raw=Math.abs(along);
 const a=legal.filter(m=>m.out?raw>=m.k-.15:raw>=m.k-.5).at(-1)||null;
 const max=legal.at(-1)?.k||0;
 if(a?.out)return {commit:a,end:true};
 // If the pointer starts back from a snapped cell, preserve the completed leg.
 if(d.a&&!d.a.out&&d.sign&&Math.sign(along-d.sign*d.a.k)===-d.sign&&Math.abs(along-d.sign*d.a.k)>=.65){
  return {commit:d.a,nextAxis:d.axis};
 }
 const snap=(a?.k||0)*sign;
 if(!allowedAxis&&Math.abs(cross)>=.5&&Math.abs(cross)>Math.min(1,Math.abs(along-snap))+.12){
  // Try the perpendicular leg at the legal snapped endpoint, not through a corner.
  const prior=a||d.a;
  if(prior&&!prior.out){
   const next=apply(s,prior,p),perp=Math.sign(cross),cx=d.axis==='x'?0:perp,cy=d.axis==='x'?perp:0;
   if(actions(p,next,d.i,cx,cy).length)return {commit:prior,nextAxis:d.axis==='x'?'y':'x'};
  }else{
   const perp=Math.sign(cross),cx=d.axis==='x'?0:perp,cy=d.axis==='x'?perp:0;
   if(actions(p,s,d.i,cx,cy).length){d.axis=d.axis==='x'?'y':'x';d.a=null;d.sign=0;return dragPlan(p,s,d,x,y,finish);}
  }
 }
 d.a=a;d.sign=sign;
 if(finish)return {commit:a,end:true};
 return {preview:{x:dx*Math.min(raw,max),y:dy*Math.min(raw,max)}};
}

function progress(s,history){const mass=v=>v.reduce((n,b)=>n+(b?.target?(b.weight||1):0),0);let out=0;for(let i=0;i<history.length;i++){if(mass(history[i])>mass(history[i+1]||s))out++;}const left=s.filter(b=>b?.target).length;return {out,total:out+left,left};}
root.BlocksOutEngine=Object.freeze({rotationArea,motorContact,progress,search,dragPlan,dimensions,bank,resolve,generate,copy,actions,rotate,apply,won,valid,solve,cells,key});
})(globalThis);