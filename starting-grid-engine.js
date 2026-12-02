/* Starting Grid: deterministic, DOM-independent rules. */
(function(root){const cars=Object.freeze([{"id":"club","name":"Go Kart","speed":65,"turn":1.65,"color":"#75e6c4","price":0,"description":"Forgiving starter car"},{"id":"sport","name":"Sport","speed":78,"turn":1.85,"color":"#7ba9e9","price":40,"description":"Balanced speed and agility"},{"id":"gt","name":"GT","speed":92,"turn":2.05,"color":"#edaa66","price":70,"description":"Fast, more demanding"},{"id":"formula","name":"Formula","speed":110,"turn":2.4,"color":"#c1a0e9","price":100,"description":"Fastest, precise steering"}].map(Object.freeze)),circuits=Object.freeze([{"id":"beginner","name":"Beginner Circuit","half":32,"description":"Gentle corners","qualify":20000},{"id":"coastal","name":"Coastal Circuit","half":31,"description":"Beachside straights and sweeping bends","qualify":26000},{"id":"river-run","name":"River Run","half":31,"description":"Two hump bridges over a winding river","qualify":29000},{"id":"desert-ride","name":"Desert Ride","half":30,"description":"Fast desert straights and a narrowing bend","qualify":30000},{"id":"alpine","name":"Alpine Circuit","half":29,"description":"Mountain chicane and narrow passes","qualify":34000},{"id":"city-streets","name":"City Streets","half":30,"description":"Urban blocks, narrow roads and tight turns","qualify":36000},{"id":"grand-prix","name":"Grand Prix Circuit","half":32,"description":"Long main straight and technical infield","qualify":null}].map(Object.freeze));
const gearing=Object.freeze({club:Object.freeze([65]),sport:Object.freeze([70,95]),gt:Object.freeze([50,92,120]),formula:Object.freeze([55,110,150])});
const startGears=Object.freeze({club:1,sport:1,gt:2,formula:2});
const rulesFor=(id,circuit='beginner')=>circuit==='beginner'?(id==='club'?'starting-grid-1':'starting-grid-gears-1'):'starting-grid-scenic-1';
const layouts={
 coastal:{w:432,h:600,points:[[90,85],[340,85],[340,460],[265,515],[90,515]],cut:76,narrow:[]},
 'river-run':{w:468,h:650,points:[[95,95],[365,95],[375,310],[310,420],[375,550],[95,550],[85,300]],cut:75,narrow:[[.35,.48,3]],bridges:true},
 'desert-ride':{w:468,h:650,points:[[100,90],[365,90],[375,365],[290,440],[330,550],[95,550],[85,280]],cut:77,narrow:[[.38,.57,4]]},
 alpine:{w:504,h:700,points:[[105,95],[395,95],[395,240],[315,335],[395,430],[390,600],[105,600],[95,340]],cut:82,narrow:[[.30,.54,4],[.77,.88,3]]},
 'city-streets':{w:504,h:700,points:[[105,95],[400,95],[400,260],[320,345],[400,430],[400,600],[100,600],[100,340]],cut:80,narrow:[[.28,.54,4],[.70,.86,3]]},
 'grand-prix':{w:576,h:800,points:[[105,95],[470,95],[470,285],[365,380],[470,475],[470,690],[100,690],[100,480],[190,385],[100,285]],cut:94,narrow:[[.25,.42,4],[.69,.86,3]]}
};
// Straight segments joined by quadratic, tangent-continuous corners; uniform arc-length samples.
function roundedTrack(layout){
 const v=layout.points,L=v.length,raw=[];
 const along=(a,b,d)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [a[0]+(b[0]-a[0])*d/l,a[1]+(b[1]-a[1])*d/l];};
 const corners=v.map((p,i)=>{const a=v[(i+L-1)%L],b=v[(i+1)%L],d=Math.min(layout.cut,Math.hypot(a[0]-p[0],a[1]-p[1])*.44,Math.hypot(b[0]-p[0],b[1]-p[1])*.44);return {p,in:along(p,a,d),out:along(p,b,d)};});
 for(let i=0;i<L;i++){const a=corners[i],b=corners[(i+1)%L];raw.push(a.out);for(let k=1;k<=12;k++){const t=k/12;raw.push([a.out[0]*(1-t)+b.in[0]*t,a.out[1]*(1-t)+b.in[1]*t]);}
 for(let k=1;k<=36;k++){const t=k/36,u=1-t;raw.push([u*u*b.in[0]+2*u*t*b.p[0]+t*t*b.out[0],u*u*b.in[1]+2*u*t*b.p[1]+t*t*b.out[1]]);}}
 const dist=[0];for(let i=1;i<raw.length;i++)dist.push(dist[i-1]+Math.hypot(raw[i][0]-raw[i-1][0],raw[i][1]-raw[i-1][1]));
 const total=dist.at(-1),n=Math.ceil(total/3.8),out=[];let j=1;
 for(let i=0;i<n;i++){const d=i*total/n;while(j<dist.length-1&&dist[j]<d)j++;const t=(d-dist[j-1])/(dist[j]-dist[j-1]||1);out.push({x:raw[j-1][0]*(1-t)+raw[j][0]*t,y:raw[j-1][1]*(1-t)+raw[j][1]*t});}
 return out;
}
function makeEngine(circuit,vehicle,laps){
  'use strict';
  const layout=layouts[circuit.id], RULES=rulesFor(vehicle.id,circuit.id), W=layout?.w||360,H=layout?.h||500, HALF=circuit.half, RADIUS=11, HZ=60, SPEED=vehicle.speed, TURN=vehicle.turn, PENALTY=300, LIMIT=90*HZ, RACE_LIMIT=LIMIT*laps;
  const gears=gearing[vehicle.id],startGear=startGears[vehicle.id],maxGear=gears.length;
  const legacy=circuit.id==='beginner'&&vehicle.id==='club';
  const TAU=2*Math.PI, clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const track=Object.freeze((layout?roundedTrack(layout):Array.from({length:240},(_,i)=>{const t=TAU*i/240;return {x:180+112*Math.sin(t),y:250-168*Math.cos(t)};})).map(Object.freeze));
  const N=track.length;
  const widthAt=p=>{let width=HALF;const f=((p%N+N)%N)/N;for(const [a,b,d] of layout?.narrow||[]){if(f>a&&f<b)width-=d*Math.sin(Math.PI*(f-a)/(b-a))**2;}return width;};
  const bridges=Object.freeze(layout?.bridges?track.map((p,i)=>({p,i})).filter(({p,i})=>{const q=track[(i+1)%N];return p.y<325&&q.y>=325||p.y>325&&q.y<=325;}).map(({i})=>i):[]);
  const terrainAt=(p,forward=true)=>{for(const i of bridges){let d=((p-i+N/2)%N+N)%N-N/2;if(!forward)d=-d;if(Math.abs(d)<12)return 1+(d<0?-.09:.06)*Math.sin(Math.PI*Math.abs(d)/12);}return 1;};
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
    const at=nearest(s.x,s.y),mult=terrainAt(at.p,Math.cos(s.a-at.heading)>=0);
    s.x+=Math.cos(s.a)*s.speed*mult/HZ;s.y+=Math.sin(s.a)*s.speed*mult/HZ;
    let p=nearest(s.x,s.y);
    const half=widthAt(p.p);
    if(p.d>half-RADIUS){
      // Recover to a point just inside the road, tangent pointing in travel direction.
      const scale=(half-RADIUS-2)/p.d;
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
  return Object.freeze({RULES,W,H,N,HALF,HZ,PENALTY,LIMIT,RACE_LIMIT,laps,circuit,vehicle,gears,startGear,maxGear,track,widthAt,terrainAt,bridges,nearest,create,shift,step,elapsedMs,scoreMs,validBest,ghost,record,raceRecord,validRace});
}
const raceLaps=Object.freeze({beginner:1,coastal:2,'river-run':2,'desert-ride':3,alpine:3,'city-streets':3,'grand-prix':4});
const createFor=(c,v,lapCount=1)=>{const circuit=circuits.find(x=>x.id===c),vehicle=cars.find(x=>x.id===v);if(!circuit||!vehicle)throw Error('Unknown race configuration');if(!Number.isInteger(lapCount)||lapCount<1||lapCount>4)throw Error('Invalid lap count');return makeEngine(circuit,vehicle,lapCount);};
const api=Object.freeze({...createFor('beginner','club'),cars,circuits,createFor,raceLaps,gearing,rulesFor,createRaceFor:(c,v)=>createFor(c,v,raceLaps[c])});if(typeof module==='object'&&module.exports)module.exports=api;else root.StartingGridEngine=api;})(globalThis);
