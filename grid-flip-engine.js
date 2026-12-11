/* Grid Flip v1: standalone, topology-driven puzzle engine. No accounts or wallet. */
(function(root){'use strict';
const VERSION=1, bit=d=>1<<d, count=x=>{let n=0;while(x){x&=x-1;n++;}return n;};
function square(size){
 if(!Number.isInteger(size)||size<2||size>5)throw Error('Square size must be 2–5');
 const offsets=[[-1,0],[0,1],[1,0],[0,-1]],n=size*size;
 return {kind:'square',size,directions:4,opposite:[2,3,0,1],neighbors:Array.from({length:n},(_,i)=>offsets.map(([dr,dc])=>{const r=Math.floor(i/size)+dr,c=i%size+dc;return r>=0&&r<size&&c>=0&&c<size?r*size+c:-1;}))};
}
function validate(p){
 const t=p.topology,d=t.directions,n=t.neighbors.length,full=(1<<d)-1;
 if(!Number.isInteger(d)||d<3||d>6||t.opposite.length!==d||p.start.length!==n||p.targets.length!==n)throw Error('Invalid puzzle shape');
 for(let i=0;i<n;i++){if(!Number.isInteger(p.start[i])||p.start[i]<0||p.start[i]>full||!Number.isInteger(p.targets[i])||p.targets[i]<0||p.targets[i]>d||t.neighbors[i].length!==d)throw Error('Invalid cell');for(let k=0;k<d;k++){const j=t.neighbors[i][k],o=t.opposite[k];if(!Number.isInteger(o)||o<0||o>=d||t.opposite[o]!==k||!Number.isInteger(j)||j< -1||j>=n||j===i||j>=0&&t.neighbors[j][o]!==i)throw Error('Invalid adjacency');}}
 if(p.start.reduce((a,m)=>a+count(m),0)!==p.targets.reduce((a,b)=>a+b,0))throw Error('Piece total mismatch');return p;
}
const rotateMask=(m,d,steps=1)=>((m<<steps)|(m>>(d-steps)))&((1<<d)-1);
function apply(p,s,a){
 const t=p.topology,d=t.directions,i=a.cell,k=a.dir;
 if(!Number.isInteger(i)||i<0||i>=s.length)return null;
 const m=s[i],out=s.slice();
 if(a.type==='rotate'){const r=rotateMask(m,d);if(r===m)return null;out[i]=r;return out;}
 if(a.type!=='flip'||!Number.isInteger(k)||k<0||k>=d||!(m&bit(k)))return null;
 const j=t.neighbors[i][k],o=t.opposite[k];if(j<0||(s[j]&bit(o)))return null;
 out[i]=m^bit(k);out[j]=s[j]|bit(o);return out;
}
function moves(p,s){const a=[],t=p.topology;for(let i=0;i<s.length;i++){const m=s[i];if(rotateMask(m,t.directions)!==m)a.push({type:'rotate',cell:i});for(let k=0;k<t.directions;k++){const j=t.neighbors[i][k];if((m&bit(k))&&j>=0&&!(s[j]&bit(t.opposite[k])))a.push({type:'flip',cell:i,dir:k});}}return a;}
const complete=(p,s)=>s.every((m,i)=>count(m)===p.targets[i]);
function replay(p,actions,state=p.start){let s=state.slice();for(const a of actions){const next=apply(p,s,a);if(!next)throw Error('Illegal proof action');s=next;}return s;}
function lowerBound(p,s){
 const diff=s.map((m,i)=>count(m)-p.targets[i]);let lb=diff.reduce((n,x)=>n+Math.max(0,x),0);
 // Each flip crosses exactly one row or column cut. Sum of net flow across all cuts is admissible.
 if(p.topology.kind==='square'){const n=p.topology.size;let horizontal=0,vertical=0,r=0,c=0;for(let k=0;k<n-1;k++){for(let j=0;j<n;j++){r+=diff[k*n+j];c+=diff[j*n+k];}horizontal+=Math.abs(r);vertical+=Math.abs(c);}lb=Math.max(lb,horizontal+vertical);}
 return lb;
}
// Without rotation, each pair of facing slots can only exchange its original
// single piece. A unit-capacity flow determines whether flips alone can meet
// all target counts. Failure proves at least one rotation is necessary.
function rotationRequired(p,s){
 const t=p.topology,n=s.length,source=n,sink=n+1,g=Array.from({length:n+2},()=>[]);
 function edge(a,b,c){const f={to:b,cap:c,rev:g[b].length},r={to:a,cap:0,rev:g[a].length};g[a].push(f);g[b].push(r);}
 let demand=0;
 for(let i=0;i<n;i++){const delta=count(s[i])-p.targets[i];if(delta>0){edge(source,i,delta);demand+=delta;}else if(delta<0)edge(i,sink,-delta);
 for(let d=0;d<t.directions;d++){const j=t.neighbors[i][d];if(j>=0&&(s[i]&bit(d))&&!(s[j]&bit(t.opposite[d])))edge(i,j,1);}}
 let flow=0;while(flow<demand){const parent=Array(n+2).fill(null),q=[source];parent[source]=[-1,-1];for(let k=0;k<q.length&&!parent[sink];k++){const a=q[k];for(let i=0;i<g[a].length;i++){const e=g[a][i];if(e.cap>0&&!parent[e.to]){parent[e.to]=[a,i];q.push(e.to);}}}if(!parent[sink])break;for(let b=sink;b!==source;){const [a,i]=parent[b],e=g[a][i];e.cap--;g[b][e.rev].cap++;b=a;}flow++;}
 return flow<demand;
}
const key=s=>String.fromCharCode(...s);
function solve(p,{maxNodes=60000,maxDepth=35,maxMs=450,upperBound=null}={}){
 validate(p);const start=p.start.slice(),startTime=Date.now();let nodes=0,aborted=false,reason=null,threshold=lowerBound(p,start)+(rotationRequired(p,start)?1:0),provedLower=threshold;const route=[];
 if(complete(p,start))return {status:'optimal',minimum:0,solution:[],nodes:0,lowerBound:0,elapsedMs:0};
 let found=null;const ancestors=new Set([key(start)]);
 function dfs(s,g,bound,seen){if(++nodes>maxNodes){aborted=true;reason='node budget';return Infinity;}if((nodes&127)===0&&Date.now()-startTime>=maxMs){aborted=true;reason='time budget';return Infinity;}
 const h=lowerBound(p,s),f=g+h;if(f>bound)return f;if(h===0&&complete(p,s)){found=route.slice();return -1;}
 const id=key(s),prev=seen.get(id);if(prev!==undefined&&prev<=g)return Infinity;seen.set(id,g);
 let nextBound=Infinity;const choices=moves(p,s).map(a=>{const next=apply(p,s,a);return {a,next,h:lowerBound(p,next)};}).sort((a,b)=>a.h-b.h||(a.a.type==='flip'?-1:1)-(b.a.type==='flip'?-1:1));
 for(const {a,next} of choices){const k=key(next);if(ancestors.has(k))continue;ancestors.add(k);route.push(a);const v=dfs(next,g+1,bound,seen);route.pop();ancestors.delete(k);if(v===-1)return -1;if(aborted)return Infinity;nextBound=Math.min(nextBound,v);}return nextBound;
 }
 const cap=Math.min(maxDepth,Number.isInteger(upperBound)?upperBound:maxDepth);
 while(threshold<=cap){const v=dfs(start,0,threshold,new Map());if(found)return {status:'optimal',minimum:found.length,solution:found,nodes,lowerBound:found.length,elapsedMs:Date.now()-startTime};if(aborted)break;if(!Number.isFinite(v)){provedLower=threshold+1;break;}provedLower=v;threshold=v;}
 return {status:'bounded',minimum:null,solution:null,nodes,lowerBound:provedLower,reason:reason||'depth budget',elapsedMs:Date.now()-startTime};
}
function rng(seed){let x=2166136261;for(const c of String(seed)){x^=c.charCodeAt(0);x=Math.imul(x,16777619);}if(!x)x=0x9e3779b9;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};}
const choose=(r,a)=>a[Math.floor(r()*a.length)];
const TIERS=Object.freeze({beginner:{size:3,steps:3,min:2,max:5,rotations:0,targets:[1,1,2,2]},easy:{size:3,steps:6,min:4,max:9,rotations:1,targets:[0,1,1,2,2,3,4]},medium:{size:4,steps:9,min:5,max:14,rotations:1,targets:[0,1,1,2,2,3,4]},hard:{size:4,steps:14,min:7,max:20,rotations:2,targets:[0,0,1,2,3,4,4]},expert:{size:5,steps:19,min:9,max:26,rotations:2,targets:[0,0,1,2,3,4,4]},fiendish:{size:5,steps:26,min:12,max:35,rotations:3,targets:[0,0,1,2,3,4,4]}});
function metrics(p,solution){let s=p.start.slice(),rotations=0,disruptions=0;const initial=lowerBound(p,s),legal=moves(p,s),direct=legal.filter(a=>lowerBound(p,apply(p,s,a))<initial).length;for(const a of solution){const next=apply(p,s,a);if(!next)throw Error('Invalid witness');if(a.type==='rotate')rotations++;for(let i=0;i<s.length;i++)if(count(s[i])===p.targets[i]&&count(next[i])!==p.targets[i])disruptions++;s=next;}return {length:solution.length,rotations,rotationRequired:rotationRequired(p,p.start),disruptions,transportLowerBound:initial,initialLegal:legal.length,initialProgressMoves:direct,initialCorrect:p.start.filter((m,i)=>count(m)===p.targets[i]).length};}
function candidate(tier,seed,attempt=0){
 const cfg=TIERS[tier];if(!cfg)throw Error('Unknown difficulty');const t=square(cfg.size),r=rng('gridflip-v1:'+tier+':'+seed+':'+attempt),d=t.directions;
 const targets=t.neighbors.map(()=>choose(r,cfg.targets)),goal=targets.map(n=>{let m=0;while(count(m)<n)m|=bit(Math.floor(r()*d));return m;});
 const p={version:VERSION,tier,seed:String(seed),topology:t,targets,start:goal.slice()},seen=new Set([key(goal)]);let s=goal.slice(),witness=[];
 for(let step=0;step<cfg.steps;step++){const choices=[];
 for(const a of moves(p,s)){let next,inverse;if(a.type==='flip'){next=apply(p,s,a);inverse={type:'flip',cell:t.neighbors[a.cell][a.dir],dir:t.opposite[a.dir]};}
 else{next=s.slice();next[a.cell]=rotateMask(s[a.cell],d,d-1);inverse=a;}
 if(!seen.has(key(next)))choices.push({next,inverse,weight:a.type==='flip'?3:(tier==='beginner'?0:2)});}
 const weighted=choices.flatMap(c=>Array(c.weight).fill(c));if(!weighted.length)break;const selected=choose(r,weighted);s=selected.next;seen.add(key(s));witness.unshift(selected.inverse);}
 p.start=s;p.witness=witness;validate(p);return p;
}
function generate(tier,seed,{attempts=128,maxNodes=24000,exactRequired=false}={}){
 const cfg=TIERS[tier];if(!cfg)throw Error('Unknown difficulty');let best=null;
 // Candidate selection is deterministic: node budgets only, never wall time.
 for(let i=0;i<attempts;i++){const p=candidate(tier,seed,i);if(complete(p,p.start))continue;const lb=lowerBound(p,p.start);if(lb<cfg.min||cfg.rotations>0&&!rotationRequired(p,p.start))continue;
 const result=solve(p,{maxNodes,maxMs:Infinity,maxDepth:Math.min(cfg.max,p.witness.length),upperBound:p.witness.length});
 const path=result.solution||p.witness,m=metrics(p,path);
 if(!complete(p,replay(p,path))||m.length<cfg.min||m.length>cfg.max||m.rotations<cfg.rotations)continue;
 if(exactRequired&&result.status!=='optimal')continue;
 p.assessment={...m,minimum:result.minimum,lowerBound:result.lowerBound,status:result.status,nodes:result.nodes};p.witness=path;
 if(result.status==='optimal')return p;if(!best||result.lowerBound>best.assessment.lowerBound||result.lowerBound===best.assessment.lowerBound&&m.disruptions>best.assessment.disruptions)best=p;
 // On large grids a verified upper bound and admissible lower bound are acceptable, never labelled minimum.
 if(best&&i>=3&&cfg.size>=4)return best;
 }if(best)return best;throw Error('No suitable puzzle within generation budget');
}
function manual(size,targets,start){return validate({version:VERSION,tier:'tutorial',topology:square(size),targets:targets.slice(),start:start.slice()});}
function tutorials(){
 const a=manual(3,[1,1,0,0,0,0,0,0,0],[0,10,0,0,0,0,0,0,0]);a.label='First flip';a.witness=[{type:'flip',cell:1,dir:3}];
 const b=manual(3,[0,0,0,0,0,1,0,0,0],[0,0,0,0,1,0,0,0,0]);b.label='Turn and flip';b.witness=[{type:'rotate',cell:4},{type:'flip',cell:4,dir:1}];
 const c=manual(4,[0,0,0,0,0,1,0,1,0,0,0,0,0,0,0,0],[0,0,0,0,0,3,0,0,0,0,0,0,0,0,0,0]);c.label='Pass through';c.witness=[{type:'flip',cell:5,dir:1},{type:'rotate',cell:6},{type:'rotate',cell:6},{type:'flip',cell:6,dir:1}];
 return [a,b,c].map(p=>{const r=solve(p,{maxMs:Infinity});p.assessment={...metrics(p,r.solution||p.witness),minimum:r.minimum,lowerBound:r.lowerBound,status:r.status};return p;});
}
const api=Object.freeze({VERSION,TIERS,square,validate,count,rotateMask,apply,moves,complete,replay,lowerBound,rotationRequired,solve,generate,candidate,metrics,manual,tutorials});
root.GridFlipEngine=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);


/* Grid Flip v2: colour-aware slots and reversible restrictions. */
(function(root){'use strict';
const V1=root.GridFlipEngine,TIERS=Object.freeze({
 beginner:{size:3,steps:5,colors:1,slots:0,walls:0,fixed:0,locks:0,min:3},
 easy:{size:3,steps:10,colors:1,slots:0,walls:0,fixed:0,locks:0,min:5},
 medium:{size:4,steps:18,colors:1,slots:2,walls:2,fixed:0,locks:0,min:7},
 hard:{size:4,steps:24,colors:2,slots:2,walls:3,fixed:0,pair:false,locks:1,min:9},
 expert:{size:5,steps:34,colors:2,slots:4,walls:5,fixed:0,pair:true,locks:3,min:12},
 fiendish:{size:4,steps:34,colors:2,slots:2,walls:2,fixed:0,pair:true,locks:1,min:9,freeze:true}
});
const slot=(m,d)=>(m>>>(3*d))&7,put=(m,d,v)=>(m&~(7<<(3*d)))|(v<<(3*d)),colour=v=>v===0?0:(v-1)%2+1,fixed=v=>v===3||v===4,keyPiece=v=>v===5||v===6;
const UNLOCKED=4096,unlocked=s=>!!(s[0]&UNLOCKED),lockedPiece=(p,s,v)=>fixed(v)&&(!p.keyPair||!unlocked(s)),frozen=(p,s,i)=>!!p.freezeMatched&&matched(p,s,i),canRotate=(p,s,i)=>!frozen(p,s,i)&&!p.locks[i]&&!p.blocked[i]&&!(p.keyPair&&!unlocked(s)&&[0,1,2,3].some(d=>fixed(slot(s[i],d))));
function contact(p,s){return s.some((m,i)=>[0,1,2,3].some(d=>{const j=p.topology.neighbors[i][d];return fixed(slot(m,d))&&j>=0&&!(p.walls[i]&(1<<d))&&keyPiece(slot(s[j],(d+2)%4));}));}
function release(p,s){if(p.keyPair&&!unlocked(s)&&contact(p,s))s[0]|=UNLOCKED;return s;}
const counts=m=>{const a=[0,0];for(let d=0;d<4;d++){const c=colour(slot(m,d));if(c)a[c-1]++;}return a;};
const equal=(a,b)=>a[0]===b[0]&&a[1]===b[1],matched=(p,s,i)=>equal(counts(s[i]),p.targets[i]),complete=(p,s)=>(!p.keyPair||unlocked(s))&&s.every((_,i)=>matched(p,s,i));
const rotate=(m,k=1)=>{let n=0;for(let d=0;d<4;d++)n=put(n,(d+k)%4,slot(m,d));return n;};
function apply(p,s,a){
 const i=a.cell,d=a.dir;if(!Number.isInteger(i)||i<0||i>=s.length)return null;
 const m=s[i],out=s.slice();
 if(a.type==='rotate'){if(!canRotate(p,s,i))return null;const n=rotate(m)|(m&UNLOCKED);if(n===m)return null;out[i]=n;return release(p,out);}
 if(a.type!=='flip'||!Number.isInteger(d)||d<0||d>3)return null;
 const v=slot(m,d),j=p.topology.neighbors[i][d],o=(d+2)%4;
 if(!v||frozen(p,s,i)||lockedPiece(p,s,v)||j<0||frozen(p,s,j)||(p.walls[i]&(1<<d))||(p.blocked[j]&(1<<o))||slot(s[j],o))return null;
 out[i]=put(m,d,0);out[j]=put(s[j],o,v);return release(p,out);
}
function actions(p,s){const a=[];for(let i=0;i<s.length;i++){for(const x of [{type:'rotate',cell:i},...Array.from({length:4},(_,dir)=>({type:'flip',cell:i,dir}))])if(apply(p,s,x))a.push(x);}return a;}
const key=s=>s.join(',');
function replay(p,path,s=p.start){s=s.slice();for(const a of path){s=apply(p,s,a);if(!s)throw Error('Illegal witness');}return s;}
function validate(p){
 const t=p.topology,n=t.size*t.size;
 if(t.kind!=='square'||n!==p.start.length||![p.targets,p.blocked,p.walls,p.locks].every(a=>a.length===n))throw Error('Invalid puzzle');
 const total=[0,0],target=[0,0];for(let i=0;i<n;i++){if(!Number.isInteger(p.start[i])||p.start[i]<0||p.start[i]>4095||!Number.isInteger(p.blocked[i])||p.blocked[i]<0||p.blocked[i]>15||!Number.isInteger(p.walls[i])||p.walls[i]<0||p.walls[i]>15||typeof p.locks[i]!=='boolean'||p.targets[i].length!==2||p.targets[i].some(x=>!Number.isInteger(x)||x<0))throw Error('Invalid cell');let capacity=4;for(let d=0;d<4;d++){const v=slot(p.start[i],d);if(v>(p.keyPair?6:4))throw Error('Invalid piece');if(p.blocked[i]&(1<<d)){capacity--;if(v)throw Error('Occupied blocked slot');}const j=t.neighbors[i][d];if((p.walls[i]&(1<<d))&&(j<0||!(p.walls[j]&(1<<((d+2)%4)))))throw Error('Asymmetric wall');}const c=counts(p.start[i]);for(let k=0;k<2;k++){total[k]+=c[k];target[k]+=p.targets[i][k];}if(p.targets[i][0]+p.targets[i][1]>capacity)throw Error('Impossible target');}
 if(!equal(total,target))throw Error('Nonconserved colour totals');if(p.keyPair){const vals=p.start.flatMap(m=>[0,1,2,3].map(d=>slot(m,d)));if(vals.filter(fixed).length!==1||vals.filter(keyPiece).length!==1||contact(p,p.start))throw Error('Invalid initial lock and key');}return p;
}
function rng(seed){let x=2166136261;for(const c of String(seed)){x^=c.charCodeAt(0);x=Math.imul(x,16777619);}if(!x)x=1;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};}
function shuffle(r,a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function lowerBound(p,s){const n=p.topology.size;let total=0;for(let c=0;c<2;c++){const diff=s.map((m,i)=>counts(m)[c]-p.targets[i][c]);let row=0,col=0,dist=0;for(let k=0;k<n-1;k++){for(let j=0;j<n;j++){row+=diff[k*n+j];col+=diff[j*n+k];}dist+=Math.abs(row)+Math.abs(col);}total+=Math.max(dist,diff.reduce((a,x)=>a+Math.max(0,x),0));}return total;}
function candidate(tier,seed,attempt){
 const cfg=TIERS[tier],r=rng('gridflip-v2:'+tier+':'+seed+':'+attempt),t=V1.square(cfg.size),n=t.neighbors.length,ids=Array.from({length:n},(_,i)=>i),blocked=ids.map(()=>0),walls=ids.map(()=>0),locks=ids.map(()=>false);
 for(const i of shuffle(r,ids).slice(0,cfg.slots))blocked[i]=1<<Math.floor(r()*4);
 const edges=ids.flatMap(i=>[1,2].filter(d=>t.neighbors[i][d]>=0).map(d=>[i,d]));
 for(const [i,d] of shuffle(r,edges).slice(0,cfg.walls)){const j=t.neighbors[i][d];walls[i]|=1<<d;walls[j]|=1<<((d+2)%4);}
 for(const i of shuffle(r,ids.filter(i=>!blocked[i])).slice(0,cfg.locks))locks[i]=true;
 const goal=ids.map(i=>{let m=0;const available=shuffle(r,[0,1,2,3].filter(d=>!(blocked[i]&(1<<d))));const qty=tier==='beginner'?1+Math.floor(r()*2):Math.floor(r()*(available.length+1));for(const d of available.slice(0,qty))m=put(m,d,cfg.colors===2&&r()<.45?2:1);return m;});
 const pieces=ids.flatMap(i=>[0,1,2,3].filter(d=>slot(goal[i],d)).map(d=>[i,d]));
 for(const [i,d] of shuffle(r,pieces).slice(0,cfg.fixed))goal[i]=put(goal[i],d,slot(goal[i],d)+2);
 const p={version:2,tier,seed:String(seed),topology:t,blocked,walls,locks,targets:goal.map(counts),start:goal.slice()};const strict={...p,freezeMatched:!!cfg.freeze};
 let s=goal.slice(),witness=[],seen=new Set([key(s)]);
 for(let step=0;step<cfg.steps;step++){
 const choices=[];for(const a of actions(p,s)){let prev,inverse;if(a.type==='flip'){prev=apply(p,s,a);inverse={type:'flip',cell:t.neighbors[a.cell][a.dir],dir:(a.dir+2)%4};}else{if(tier==='beginner')continue;prev=s.slice();prev[a.cell]=rotate(s[a.cell],3);inverse=a;}
 if(seen.has(key(prev))||key(apply(strict,prev,inverse)||[])!==key(s))continue;
 // Prefer displacement early; allow rotations and redistribution later.
 const lb=lowerBound(p,prev),progress=lb-lowerBound(p,s),weight=a.type==='flip'?3:2;choices.push({prev,inverse,weight:weight+(progress>0?12:0)});}
 if(!choices.length)break;const pool=choices.flatMap(x=>Array(x.weight).fill(x)),x=pool[Math.floor(r()*pool.length)];s=x.prev;seen.add(key(s));witness.unshift(x.inverse);}
 p.start=s;p.witness=witness;if(cfg.freeze)p.freezeMatched=true;validate(p);
 const first=witness.findIndex((_,i)=>complete(p,replay(p,witness.slice(0,i+1))));if(first>=0)p.witness=witness.slice(0,first+1);
 return p;
}
function decorate(p){const slots=p.start.flatMap((m,i)=>[0,1,2,3].filter(d=>slot(m,d)).map(d=>[i,d]));const locks=slots.filter(([i,d])=>p.targets[i][colour(slot(p.start[i],d))-1]===0);for(const [i,d] of locks)for(const [j,k] of slots){if(i===j)continue;const start=p.start.slice();start[i]=put(start[i],d,slot(start[i],d)+2);start[j]=put(start[j],k,slot(start[j],k)+4);const q={...p,keyPair:true,start};if(contact(q,start))continue;let s=start;for(const a of q.witness){s=apply(q,s,a);if(!s)break;}if(s&&complete(q,s))return validate(q);}return null;}
function generate(tier,seed){const cfg=TIERS[tier];if(!cfg)throw Error('Unknown difficulty');let best=null,bestScore=-Infinity;
 for(let attempt=0;attempt<(cfg.pair?80:32);attempt++){let p=candidate(tier,seed,attempt);const lb=lowerBound(p,p.start),colourOnly=p.start.filter((m,i)=>{const a=counts(m),b=p.targets[i];return a[0]+a[1]===b[0]+b[1]&&!equal(a,b);}).length,rotations=p.witness.filter(a=>a.type==='rotate').length;
 if(complete(p,p.start)||!complete(p,replay(p,p.witness))||lb<cfg.min||cfg.colors===2&&(!colourOnly||!rotations))continue;
 if(cfg.pair){p=decorate(p);if(!p)continue;}const score=lb*3+colourOnly*4+rotations;if(score>bestScore){best=p;bestScore=score;}if(lb>=cfg.min+2&&(!cfg.colors||cfg.colors===1||colourOnly>=2)&&rotations>=Math.floor(cfg.steps/7))break;}
 if(!best)throw Error('No suitable puzzle; try again');return best;
}
function tutorial(){const list=V1.tutorials().map(q=>validate({version:2,tier:'tutorial',label:q.label,topology:q.topology,blocked:q.start.map(()=>0),walls:q.start.map(()=>0),locks:q.start.map(()=>false),targets:q.targets.map(n=>[n,0]),start:q.start.map(m=>{let a=0;for(let d=0;d<4;d++)if(m&(1<<d))a=put(a,d,1);return a;}),witness:q.witness}));const topology=V1.square(3),start=Array(9).fill(0),targets=Array.from({length:9},()=>[0,0]);start[4]=put(0,1,3);start[5]=put(0,2,6);targets[5]=[1,1];const p=validate({version:2,tier:'tutorial',label:'Lock and key',topology,start,targets,blocked:Array(9).fill(0),walls:Array(9).fill(0),locks:Array(9).fill(false),keyPair:true,witness:[{type:'rotate',cell:5},{type:'rotate',cell:5},{type:'flip',cell:4,dir:1}]});list.push(p);return list;}
function searchFrozen(p,s,{maxNodes=12000,maxDepth=60,maxMs=180}={}){const start=Date.now(),seen=new Map();let nodes=0,aborted=false;const rank=x=>lowerBound(p,x),route=[];function dfs(x,depth){if(++nodes>maxNodes||Date.now()-start>maxMs){aborted=true;return false;}if(complete(p,x))return true;if(depth===0||rank(x)>depth)return false;const id=key(x);if((seen.get(id)??-1)>=depth)return false;seen.set(id,depth);const choices=actions(p,x).map(a=>({a,next:apply(p,x,a)})).sort((a,b)=>rank(a.next)-rank(b.next));for(const {a,next} of choices){route.push(a);if(dfs(next,depth-1))return true;route.pop();if(aborted)return false;}return false;}return dfs(s,maxDepth)?route.slice():[];}
function hintPlan(p,s,trail){
 const boardKey=s=>key(s.map((m,i)=>i===0?m&4095:m)),exact=new Map(),relaxed=new Map();let at=p.start.slice();
 for(let i=0;i<p.witness.length;i++){exact.set(key(at),i);relaxed.set(boardKey(at),i);at=apply(p,at,p.witness[i]);}
 const index=s=>exact.get(key(s))??(unlocked(s)?relaxed.get(boardKey(s)):undefined);
 if(complete(p,s))return [];const direct=index(s);if(direct!==undefined)return p.witness.slice(direct);if(p.freezeMatched)return searchFrozen(p,s);
 let prev=p.start.slice(),last=0,offset=0;for(let i=0;i<trail.length;i++){prev=apply(p,prev,trail[i]);if(!prev)throw Error('Invalid hint history');const hit=index(prev);if(hit!==undefined){last=i+1;offset=hit;}}
 if(key(prev)!==key(s))throw Error('Hint history does not match current board');
 const route=[];for(const a of trail.slice(last).reverse()){if(a.type==='rotate')route.push(a,a,a);else route.push({type:'flip',cell:p.topology.neighbors[a.cell][a.dir],dir:(a.dir+2)%4});}
 return route.concat(p.witness.slice(offset));
}
root.GridFlipAdvancedEngine=Object.freeze({TIERS,slot,put,colour,fixed,keyPiece,unlocked,lockedPiece,frozen,canRotate,contact,counts,matched,complete,apply,actions,replay,validate,generate,tutorial,lowerBound,key,hintPlan});
})(typeof globalThis!=='undefined'?globalThis:this);
