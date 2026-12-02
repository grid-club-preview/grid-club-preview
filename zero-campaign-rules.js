/* Zero Down campaign v1: shared stage catalogue and deterministic replay. */
(function(root){'use strict';const E=root.GridZeroEngine;
const B='beginner',M='medium',H='hard',X='expert',F='fiendish';
const stage=(mode,hidden=0,seconds=0)=>({mode,hidden,seconds});
const LEVELS=[
 ['First Steps',[stage(B),stage(B,1),stage(B,0,60)]],
 ['Hidden Potential',[stage(B,2),stage(M),stage(B,0,55)]],
 ['Finding Balance',[stage(M),stage(M),stage(M,0,100)]],
 ['Think Ahead',[stage(M,1),stage(M,1),stage(M,0,90)]],
 ['Against the Clock',[stage(M,2),stage(B,0,45),stage(M,0,80)]],
 ['Higher Stakes',[stage(H),stage(M,0,80),stage(M,2,100)]],
 ['The Hard Way',[stage(H),stage(H,1),stage(H,0,240)]],
 ['Calculated Risk',[stage(H,3),stage(X),stage(H,0,220)]],
 ['Expert Territory',[stage(X),stage(X,2),stage(X,0,300)]],
 ['No Easy Answers',[stage(X,1),stage(X,2),stage(X,0,200)]],
 ['The Final Countdown',[stage(F),stage(F),stage(X,0,180),stage(X,0,150),stage(F,0,150)]]
];
const STAGES=LEVELS.flatMap(([name,stages],l)=>stages.map((s,i)=>({...s,level:l+1,number:i+1,id:(l+1)+':'+(i+1)})));
function puzzleFor(s,attempt=0){
 let seed=2166136261;for(const ch of 'zero-campaign-v1:'+s.id+':'+attempt)seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;
 const p=E.generate(seed||1,s.mode);
 if(s.mode===F)return p;
 const hidden=[];let x=(seed^0xc2b2ae35)>>>0||1;
 const rnd=()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};
 const indices=Array.from({length:p.numbers.length-4},(_,i)=>i+4);
 while(indices.length&&hidden.length<s.hidden){const i=indices.splice(Math.floor(rnd()*indices.length),1)[0];if(hidden.every(h=>Math.abs(h.index-i)>=4))hidden.push({index:i,reveal:1+Math.floor(rnd()*3)});}
 // At least 18 numbers are generated; spaced fallback guarantees exact count.
 if(hidden.length!==s.hidden){hidden.length=0;for(let i=0;i<s.hidden;i++)hidden.push({index:4+i*4,reveal:1+Math.floor(rnd()*3)});}
 return {...p,hidden};
}

function replay(stage,attempt,cells){if(!Array.isArray(cells)||cells.length>1000||!Number.isInteger(attempt)||attempt<0||attempt>1000)throw Error('Invalid stage trace');const p=puzzleFor(stage,attempt),s=E.fresh(p);for(const cell of cells){if(!E.place(p,s,0,cell))throw Error('Illegal stage move');}if(E.status(s)!=='won')throw Error('Stage not solved');return true;}
root.GridZeroCampaignRules=Object.freeze({LEVELS,STAGES,puzzleFor,replay});if(typeof module==='object'&&module.exports)module.exports=root.GridZeroCampaignRules;
})(globalThis);
