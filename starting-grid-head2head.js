/* Standard-circuit Head2Head: deterministic control trace and full-race ghost. */
(function(root){
'use strict';
const VERSION='sg-head2head-1';
function recorder(){
 const commands=[];let pending=[];
 return {shift(delta){if(![-1,1].includes(delta)||pending.length>=8)throw Error('Invalid shift');pending.push(delta);},
 step(steer){if(![-1,0,1].includes(steer))throw Error('Invalid steer');const last=commands.at(-1);
 if(!pending.length&&last&&last.steer===steer&&last.ticks<21600)last.ticks++;
 else {commands.push({ticks:1,steer,shifts:pending});pending=[];}},
 commands(){return commands.map(c=>({ticks:c.ticks,steer:c.steer,shifts:[...c.shifts]}));}};
}
function verify(E,circuit,car,rules,commands){
 const engine=E.createRaceFor(circuit,car,rules),s=engine.create();
 if(rules!==engine.RULES||!Array.isArray(commands)||commands.length<1||commands.length>engine.RACE_LIMIT)throw Error('Invalid race trace');
 let ticks=0;
 for(const c of commands){
  if(!c||!Number.isInteger(c.ticks)||c.ticks<1||ticks+c.ticks>engine.RACE_LIMIT||![-1,0,1].includes(c.steer)||!Array.isArray(c.shifts)||c.shifts.length>8||c.shifts.some(x=>![-1,1].includes(x)))throw Error('Invalid race controls');
  if(s.status!=='racing')throw Error('Controls after finish');
  for(const delta of c.shifts){const old=s.gear;engine.shift(s,delta);if(s.gear===old)throw Error('Invalid gear change');}
  for(let i=0;i<c.ticks;i++){if(s.status!=='racing')throw Error('Controls after finish');engine.step(s,c.steer);ticks++;}
 }
 if(s.status!=='finished')throw Error('Race incomplete');
 const race=engine.raceRecord(s);if(!engine.validRace(race))throw Error('Invalid race result');
 // Quantized 20Hz positions, enough for local interpolation; no client-provided scores or poses.
 const laps=s.lapRecords.map(l=>({raw:l.raw,score:l.score,bumps:l.bumps,samples:l.samples.map(([t,x,y,a])=>[t,Math.round(x*100)/100,Math.round(y*100)/100,Math.round(a*10000)/10000])}));
 return {version:VERSION,race,ticks,fastestLap:engine.record(s).score,laps};
}
function pose(E,verified,tick,existingEngine=null){
 if(!verified||verified.version!==VERSION||!Number.isFinite(tick)||tick<0)return null;
 const engine=existingEngine||E.createRaceFor(verified.race.circuitId,verified.race.carId,verified.race.rules);
 if(engine.circuit.id!==verified.race.circuitId||engine.vehicle.id!==verified.race.carId)return null;
 if(engine.RULES!==verified.race.rules)return null;
 let offset=0;
 for(const lap of verified.laps){const last=lap.samples.at(-1)[0];if(tick<=offset+last)return engine.ghost(lap,tick-offset);offset+=last;}
 return null;
}
const api=Object.freeze({VERSION,recorder,verify,pose});
if(typeof module==='object'&&module.exports)module.exports=api;else root.GridHead2Head=api;
})(globalThis);
