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
