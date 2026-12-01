/* Starting Grid: deterministic, DOM-independent rules. */
(function(root){const api=(function makeEngine(){
  'use strict';
  const RULES='starting-grid-1', W=360,H=500, N=240, HALF=32, RADIUS=11, HZ=60, SPEED=65, TURN=1.65, PENALTY=300, LIMIT=90*HZ;
  const TAU=2*Math.PI, clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const track=Object.freeze(Array.from({length:N},(_,i)=>{
    const t=TAU*i/N;
    return Object.freeze({x:180+112*Math.sin(t),y:250-168*Math.cos(t)});
  }));
  function nearest(x,y){
    let best={d:Infinity};
    for(let i=0;i<N;i++){
      const a=track[i],b=track[(i+1)%N],dx=b.x-a.x,dy=b.y-a.y;
      const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy),0,1);
      const px=a.x+t*dx,py=a.y+t*dy,d=(x-px)**2+(y-py)**2;
      if(d<best.d)best={d,x:px,y:py,p:(i+t)%N,heading:Math.atan2(dy,dx)};
    }
    best.d=Math.sqrt(best.d);return best;
  }
  function create(){
    const p=track[0];
    return {x:p.x,y:p.y,a:0,ticks:0,progress:0,last:0,bumps:0,cooldown:0,status:'racing',samples:[[0,p.x,p.y,0]]};
  }
  function step(s,steer){
    if(s.status!=='racing')return s;
    s.ticks++;s.cooldown=Math.max(0,s.cooldown-1);
    s.a=wrap(s.a+clamp(Number.isFinite(steer)?steer:0,-1,1)*TURN/HZ);
    s.x+=Math.cos(s.a)*SPEED/HZ;s.y+=Math.sin(s.a)*SPEED/HZ;
    let p=nearest(s.x,s.y);
    if(p.d>HALF-RADIUS){
      // Recover to a point just inside the road, tangent pointing in travel direction.
      const scale=(HALF-RADIUS-2)/p.d;
      s.x=p.x+(s.x-p.x)*scale;s.y=p.y+(s.y-p.y)*scale;
      s.a=Math.cos(s.a-p.heading)>=0?p.heading:wrap(p.heading+Math.PI);
      if(!s.cooldown){s.bumps++;s.cooldown=18;}
      p=nearest(s.x,s.y);
    }
    let delta=p.p-s.last;
    if(delta>N/2)delta-=N;if(delta< -N/2)delta+=N;
    // Continuous signed distance around a non-self-intersecting track: reversing
    // subtracts progress and crossing the start line early cannot finish a lap.
    if(Math.abs(delta)<=4)s.progress+=delta;
    s.last=p.p;
    if(s.progress>=N)s.status='finished';
    else if(s.ticks>=LIMIT)s.status='timeout';
    if(s.ticks%3===0||s.status!=='racing')s.samples.push([s.ticks,s.x,s.y,s.a]);
    return s;
  }
  const elapsedMs=s=>Math.round(s.ticks*1000/HZ);
  const scoreMs=s=>elapsedMs(s)+s.bumps*PENALTY;
  function validBest(b){
    if(!b||b.rules!==RULES||!Number.isInteger(b.raw)||b.raw<1000||b.raw>90000||!Number.isInteger(b.bumps)||b.bumps<0||b.bumps>LIMIT||b.score!==b.raw+b.bumps*PENALTY||!Array.isArray(b.samples)||b.samples.length<2||b.samples.length>1802)return false;
    let last=-1;
    for(const f of b.samples){if(!Array.isArray(f)||f.length!==4||!f.every(Number.isFinite)||!Number.isInteger(f[0])||f[0]<=last||f[0]>LIMIT||f[1]<0||f[1]>W||f[2]<0||f[2]>H||Math.abs(f[3])>Math.PI+.001)return false;last=f[0];}
    return b.samples[0][0]===0&&Math.round(last*1000/HZ)===b.raw;
  }
  function ghost(b,tick){
    if(!b||tick>b.samples[b.samples.length-1][0])return null;
    const a=b.samples;let lo=0,hi=a.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(a[m][0]<=tick)lo=m;else hi=m;}
    const f=a[lo],g=a[hi],t=clamp((tick-f[0])/(g[0]-f[0]),0,1);
    return {x:f[1]+(g[1]-f[1])*t,y:f[2]+(g[2]-f[2])*t,a:wrap(f[3]+wrap(g[3]-f[3])*t)};
  }
  function record(s){
    if(s.status!=='finished')return null;
    return {rules:RULES,raw:elapsedMs(s),bumps:s.bumps,score:scoreMs(s),samples:s.samples.map(f=>f.slice())};
  }
  return Object.freeze({RULES,W,H,N,HALF,HZ,PENALTY,LIMIT,track,nearest,create,step,elapsedMs,scoreMs,validBest,ghost,record});
})();if(typeof module==='object'&&module.exports)module.exports=api;else root.StartingGridEngine=api;})(globalThis);
