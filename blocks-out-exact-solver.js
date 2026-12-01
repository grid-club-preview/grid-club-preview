
// Offline exact A* for static geometry and lock/ice pairs. Every edge is one straight slide,
// as in the game. Ignore other pieces for a per-piece admissible distance lower bound.
// A proof is returned only when a winning state is popped; capped searches are inconclusive.
function exact(E,p,limit=150000,objective='all'){
 const W=E.width(p),H=E.height(p),N=W*H,B=p.blocks,L=B.length,OUT=N,dirs=[[1,0],[-1,0],[0,1],[0,-1]];
 if(B.some(b=>b.special&&!['lock','key','ice','heat'].includes(b.special)))return {unsupported:true};
 const pairs=[...new Set(B.filter(b=>b.special).map(b=>b.pair))].map(pair=>B.map((b,i)=>b.special&&b.pair===pair?i:-1).filter(i=>i>=0));
 const pairBit=B.map((b,i)=>b.special?1<<pairs.findIndex(a=>a.includes(i)):0);
 const mask=(x,y)=>1n<<BigInt(y*W+x);
 const opts=B.map((b,i)=>Array.from({length:N},(_,pos)=>{const x=pos%W,y=Math.floor(pos/W);let m=0n,a=0n;for(const [u,v] of b.c){const X=x+u,Y=y+v;if(X>=W||Y>=H||(p.walls||[]).some(q=>q[0]===X&&q[1]===Y))return null;m|=mask(X,Y);for(const [dx,dy] of dirs){const xx=X+dx,yy=Y+dy;if(xx>=0&&xx<W&&yy>=0&&yy<H)a|=mask(xx,yy);}}return {m,a};}));
 const trans=B.map((b,i)=>Array.from({length:N},(_,pos)=>{if(!opts[i][pos])return [];const q={...b,x:pos%W,y:Math.floor(pos/W),m:b.releaseMode||b.m,special:null};return dirs.flatMap(([dx,dy])=>E.actions(p,[q],0,dx,dy).map(a=>{let sweep=0n;for(let k=1;k<=(a.out?Math.max(W,H)*2:a.k);k++){for(const [x,y] of E.cells(q)){const X=x+dx*k,Y=y+dy*k;if(X>=0&&X<W&&Y>=0&&Y<H)sweep|=mask(X,Y);}}return {pos:a.out?OUT:pos+dx*a.k+dy*a.k*W,sweep,a:{...a,i}};}));}));
 const distances=B.map((b,i)=>{let d=Array(N+1).fill(1e5);d[OUT]=0;if(!b.target)return d.fill(0);let rev=Array.from({length:N+1},()=>[]);for(let j=0;j<N;j++)for(const a of trans[i][j])rev[a.pos].push(j);let q=[OUT];for(let h=0;h<q.length;h++)for(const j of rev[q[h]])if(d[j]===1e5){d[j]=d[q[h]]+1;q.push(j);}return d;});
 const groups=new Map();for(let i=0;i<L;i++){const b=B[i],k=b.special?'special:'+i:JSON.stringify([b.c.map(c=>c.join(',')).sort(),b.m,b.target,b.color||'',b.releaseMode||'']);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(i);}const gs=[...groups.values()];
 const h=s=>objective==='first'?(s.some((pos,i)=>B[i].target&&pos===OUT)?0:Math.min(...B.map((b,i)=>b.target?distances[i][s[i]]:Infinity))):s.reduce((n,pos,i)=>n+distances[i][pos],0),encode=(s,flags)=>String.fromCharCode(flags,...gs.flatMap(ids=>ids.map(i=>s[i]).sort((a,b)=>a-b)));
 const start=B.map(b=>b.y*W+b.x),flags=(1<<pairs.length)-1,first=h(start);if(first>=1e5)return {exhausted:true};
 const nodes=[{s:start,flags,g:0,prev:-1,a:null}],seen=new Map([[encode(start,flags),0]]),heap=[];
 function push(v){let i=heap.length;heap.push(v);while(i){let p=(i-1)>>1;if(heap[p][0]<=v[0])break;heap[i]=heap[p];i=p;}heap[i]=v;}
 function pop(){let v=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1][0]<heap[j][0])j++;if(heap[j][0]>=last[0])break;heap[i]=heap[j];i=j;}heap[i]=last;}return v[1];}
 push([first,0]);let expanded=0;
 while(heap.length){let idx=pop(),node=nodes[idx],{s,flags,g}=node;if(seen.get(encode(s,flags))!==g)continue;if(objective==='first'?B.some((b,i)=>b.target&&s[i]===OUT):!flags&&B.every((b,i)=>!b.target||s[i]===OUT)){let path=[];for(let j=idx;nodes[j].prev>=0;j=nodes[j].prev)path.push(nodes[j].a);return {path:path.reverse(),expanded,minimum:g};}if(++expanded>limit)return {capped:true,expanded};
 let occupied=0n;for(let i=0;i<L;i++)if(s[i]!==OUT)occupied|=opts[i][s[i]].m;
 for(let i=0;i<L;i++){if(s[i]===OUT||((flags&pairBit[i])&&(B[i].m==='fixed'||B[i].m==='pivot')))continue;let other=occupied^opts[i][s[i]].m;for(const t of trans[i][s[i]]){if((t.sweep&other)||((flags&pairBit[i])&&t.pos===OUT))continue;const n=s.slice();n[i]=t.pos;let nf=flags;for(let j=0;j<pairs.length;j++)if(nf&(1<<j)){const [a,b]=pairs[j];if(n[a]!==OUT&&n[b]!==OUT&&(opts[a][n[a]].a&opts[b][n[b]].m))nf&=~(1<<j);}
 const k=encode(n,nf),ng=g+1;if((seen.get(k)??Infinity)<=ng)continue;let hh=h(n);if(hh>=1e5)continue;seen.set(k,ng);nodes.push({s:n,flags:nf,g:ng,prev:idx,a:t.a});push([ng+hh,nodes.length-1]);}}
 }return {exhausted:true,expanded};
}

if(typeof module!=='undefined')module.exports=exact;
