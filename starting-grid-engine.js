/* Starting Grid: deterministic, DOM-independent rules. */
(function(root){const cars=Object.freeze([{"id":"club","name":"Go Kart","speed":65,"turn":1.65,"color":"#75e6c4","price":0,"description":"Forgiving starter car"},{"id":"sport","name":"Sport","speed":78,"turn":1.85,"color":"#7ba9e9","price":40,"description":"Balanced speed and agility"},{"id":"gt","name":"GT","speed":92,"turn":2.05,"color":"#edaa66","price":70,"description":"Fast, more demanding"},{"id":"formula","name":"Formula","speed":110,"turn":2.4,"color":"#c1a0e9","price":100,"description":"Fastest, precise steering"}].map(Object.freeze)),circuits=Object.freeze([{"id":"beginner","name":"Beginner Circuit","half":32,"description":"Gentle corners","qualify":20000},{"id":"coastal","name":"Coastal Circuit","half":30,"description":"Sweeping curves","qualify":22000},{"id":"alpine","name":"Alpine Circuit","half":27,"description":"Tighter technical bends","qualify":25000},{"id":"grand-prix","name":"Grand Prix Circuit","half":28,"description":"Changing radius and technical bends","qualify":null}].map(Object.freeze));
const gearing=Object.freeze({club:Object.freeze([65]),sport:Object.freeze([70,95]),gt:Object.freeze([50,92,120]),formula:Object.freeze([55,110,150])});
const startGears=Object.freeze({club:1,sport:1,gt:2,formula:2});
const rulesFor=id=>id==='club'?'starting-grid-1':'starting-grid-gears-1';
function makeEngine(circuit,vehicle,laps){
  'use strict';
  const RULES=rulesFor(vehicle.id), W=360,H=500, N=240, HALF=circuit.half, RADIUS=11, HZ=60, SPEED=vehicle.speed, TURN=vehicle.turn, PENALTY=300, LIMIT=90*HZ, RACE_LIMIT=LIMIT*laps;
  const gears=gearing[vehicle.id],startGear=startGears[vehicle.id],maxGear=gears.length;
  const legacy=circuit.id==='beginner'&&vehicle.id==='club';
  const TAU=2*Math.PI, clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const track=Object.freeze(Array.from({length:N},(_,i)=>{
    const t=TAU*i/N;
    let x=180+112*Math.sin(t),y=250-168*Math.cos(t);
    if(circuit.id==='coastal'){x=180+(105+19*Math.cos(t))*Math.sin(t);y=250-167*Math.cos(t)+13*Math.sin(2*t);}
    if(circuit.id==='alpine'){x=180+(101+22*Math.cos(2*t))*Math.sin(t);y=250-164*Math.cos(t)+15*Math.cos(2*t);}
    if(circuit.id==='grand-prix'){x=180+(102+22*Math.sin(2*t))*Math.sin(t);y=250-163*Math.cos(t)+17*Math.sin(3*t);}
    return Object.freeze({x,y});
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
    const p=track[0],a=legacy?0:Math.atan2(track[1].y-p.y,track[1].x-p.x);
    return {x:p.x,y:p.y,a,gear:startGear,speed:gears[startGear-1],ticks:0,progress:0,last:0,bumps:0,cooldown:0,status:'racing',lapStart:0,lapBumps:0,lapRecords:[],samples:[[0,p.x,p.y,a]]};
  }
  function shift(s,delta){
    if(s.status!=='racing'||maxGear===1||![-1,1].includes(delta))return false;
    const next=clamp(s.gear+delta,1,maxGear);
    if(next===s.gear)return false;
    s.gear=next;return true;
  }
  function step(s,steer){
    if(s.status!=='racing')return s;
    s.ticks++;s.cooldown=Math.max(0,s.cooldown-1);
    s.a=wrap(s.a+clamp(Number.isFinite(steer)?steer:0,-1,1)*TURN/HZ);
    const target=gears[s.gear-1],rate=target>s.speed?90:150;
    s.speed+=clamp(target-s.speed,-rate/HZ,rate/HZ);
    s.x+=Math.cos(s.a)*s.speed/HZ;s.y+=Math.sin(s.a)*s.speed/HZ;
    let p=nearest(s.x,s.y);
    if(p.d>HALF-RADIUS){
      // Recover to a point just inside the road, tangent pointing in travel direction.
      const scale=(HALF-RADIUS-2)/p.d;
      s.x=p.x+(s.x-p.x)*scale;s.y=p.y+(s.y-p.y)*scale;
      s.a=Math.cos(s.a-p.heading)>=0?p.heading:wrap(p.heading+Math.PI);
      if(maxGear>1){s.gear=1;s.speed=gears[0];}
      if(!s.cooldown){s.bumps++;s.cooldown=18;}
      p=nearest(s.x,s.y);
    }
    let delta=p.p-s.last;
    if(delta>N/2)delta-=N;if(delta< -N/2)delta+=N;
    // Continuous signed distance around a non-self-intersecting track: reversing
    // subtracts progress and crossing the start line early cannot finish a lap.
    if(Math.abs(delta)<=4)s.progress+=delta;
    s.last=p.p;
    const crossed=s.progress>=(s.lapRecords.length+1)*N;
    const lapTick=s.ticks-s.lapStart;
    if(lapTick%3===0||crossed||lapTick>=LIMIT)s.samples.push([lapTick,s.x,s.y,s.a]);
    if(crossed){
      const raw=Math.round(lapTick*1000/HZ),bumps=s.bumps-s.lapBumps;
      s.lapRecords.push({rules:RULES,circuitId:circuit.id,carId:vehicle.id,raw,bumps,score:raw+bumps*PENALTY,samples:s.samples});
      if(s.lapRecords.length===laps)s.status='finished';
      else {s.lapStart=s.ticks;s.lapBumps=s.bumps;s.samples=[[0,s.x,s.y,s.a]];}
    }else if(lapTick>=LIMIT||s.ticks>=RACE_LIMIT)s.status='timeout';
    return s;
  }
  const elapsedMs=s=>Math.round(s.ticks*1000/HZ);
  const scoreMs=s=>elapsedMs(s)+s.bumps*PENALTY;
  function validBest(b){
    if(!b||(!legacy&&(b.circuitId!==circuit.id||b.carId!==vehicle.id))||(legacy&&((b.circuitId&&b.circuitId!==circuit.id)||(b.carId&&b.carId!==vehicle.id)))||b.rules!==RULES||!Number.isInteger(b.raw)||b.raw<1000||b.raw>90000||!Number.isInteger(b.bumps)||b.bumps<0||b.bumps>LIMIT||b.score!==b.raw+b.bumps*PENALTY||!Array.isArray(b.samples)||b.samples.length<2||b.samples.length>1802)return false;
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
    return s.lapRecords.reduce((best,lap)=>!best||lap.score<best.score?lap:best,null);
  }
  function raceRecord(s){
    if(s.status!=='finished'||s.lapRecords.length!==laps)return null;
    return {rules:RULES,circuitId:circuit.id,carId:vehicle.id,laps,raw:elapsedMs(s),bumps:s.bumps,score:scoreMs(s),splits:s.lapRecords.map(l=>({raw:l.raw,bumps:l.bumps,score:l.score}))};
  }
  function validRace(b){
    if(!b||b.rules!==RULES||b.circuitId!==circuit.id||b.carId!==vehicle.id||b.laps!==laps||!Number.isInteger(b.raw)||b.raw<1000*laps||b.raw>90000*laps||!Number.isInteger(b.bumps)||b.bumps<0||b.score!==b.raw+b.bumps*PENALTY||!Array.isArray(b.splits)||b.splits.length!==laps)return false;
    if(!b.splits.every(l=>l&&Number.isInteger(l.raw)&&l.raw>=1000&&l.raw<=90000&&Number.isInteger(l.bumps)&&l.bumps>=0&&l.bumps<=LIMIT&&l.score===l.raw+l.bumps*PENALTY))return false;
    return b.splits.reduce((a,l)=>a+l.bumps,0)===b.bumps&&Math.abs(b.splits.reduce((a,l)=>a+l.raw,0)-b.raw)<=laps;
  }
  return Object.freeze({RULES,W,H,N,HALF,HZ,PENALTY,LIMIT,RACE_LIMIT,laps,circuit,vehicle,gears,startGear,maxGear,track,nearest,create,shift,step,elapsedMs,scoreMs,validBest,ghost,record,raceRecord,validRace});
}
const raceLaps=Object.freeze({beginner:1,coastal:2,alpine:3,'grand-prix':4});
const createFor=(c,v,lapCount=1)=>{const circuit=circuits.find(x=>x.id===c),vehicle=cars.find(x=>x.id===v);if(!circuit||!vehicle)throw Error('Unknown race configuration');if(!Number.isInteger(lapCount)||lapCount<1||lapCount>4)throw Error('Invalid lap count');return makeEngine(circuit,vehicle,lapCount);};
const api=Object.freeze({...createFor('beginner','club'),cars,circuits,createFor,raceLaps,gearing,rulesFor,createRaceFor:(c,v)=>createFor(c,v,raceLaps[c])});if(typeof module==='object'&&module.exports)module.exports=api;else root.StartingGridEngine=api;})(globalThis);
