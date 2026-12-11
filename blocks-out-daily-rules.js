/* Blocks Out Daily: versioned bank rules, shared by offline certification and future server replay. No solution paths in public bank. */
(function(root){'use strict';
const QUOTAS=Object.freeze({medium:65,hard:75,expert:35,fiendish:25}),REWARDS=Object.freeze({medium:10,hard:15,expert:15,fiendish:25}),TOTAL=200,ORIENTATIONS=4,CYCLE=TOTAL*ORIENTATIONS;
const modes=Object.keys(QUOTAS),msDay=86400000;
function schedule(){const used=Object.fromEntries(modes.map(k=>[k,0])),out=[];for(let i=0;i<TOTAL;i++){const mode=modes.filter(k=>used[k]<QUOTAS[k]).sort((a,b)=>((i+1)*QUOTAS[b]/TOTAL-used[b])-((i+1)*QUOTAS[a]/TOTAL-used[a]))[0];out.push({mode,index:used[mode]++});}return out;}
const sequence=schedule();
function geometryKey(E,p){return JSON.stringify([E.width(p),E.height(p),(p.walls||[]).map(c=>c.join(',')).sort(),p.exits.map(g=>JSON.stringify([g.side,g.start,g.width,g.color||''])).sort(),p.blocks.map(b=>JSON.stringify([b.x,b.y,b.c.map(c=>c.join(',')).sort(),b.m,b.target,b.color||'',b.special||'',b.pair||0,b.releaseMode||'',b.face||null,b.port||null,b.pivot||null,b.turn||0,b.weight||1])).sort()]);}
function orientations(E,p){const seen=new Set(),out=[];for(const k of [0,1,4,5,2,3,6,7]){const q=E.transform(p,k%4,k>=4),key=geometryKey(E,q);if(!seen.has(key)&&E.validStart(q)){seen.add(key);out.push(k);}if(out.length===4)break;}return out;}
function validateBank(E,bank){const ids=new Set(Object.values(E.bank).flat().map(E.puzzleId));for(const mode of modes){const rows=bank[mode];if(!Array.isArray(rows)||rows.length!==QUOTAS[mode])throw Error('Incomplete dedicated '+mode+' bank');for(const r of rows){if(!r.puzzle||r.id!==E.puzzleId(r.puzzle)||ids.has(r.id)||!E.validStart(r.puzzle)||!Number.isInteger(r.minimum)||r.minimum<=0)throw Error('Invalid or duplicate daily puzzle');ids.add(r.id);if(orientations(E,r.puzzle).length!==4)throw Error('Four distinct orientations required');}}return true;}
function slot(day,epoch){const parse=d=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(d))throw Error('UTC date required');const v=Date.parse(d+'T00:00:00Z');if(!Number.isFinite(v)||new Date(v).toISOString().slice(0,10)!==d)throw Error('Invalid UTC date');return v;};const offset=(parse(day)-parse(epoch))/msDay;if(offset<0)throw Error('Challenge before launch');const index=offset%CYCLE,pass=Math.floor(index/TOTAL);return {...sequence[index%TOTAL],pass,cycle:Math.floor(offset/CYCLE)};}
// Daily v2 uses a curated, balanced subset of the existing certified bank.
// Keep historical dates and the original bank intact.
const DAILY_V2_START='2026-12-14',V2_PER_TIER=40,V2_TOTAL=V2_PER_TIER*2;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
function dailyFamily(p){
 const targets=p.blocks.filter(b=>b.target),dims=[p.w||p.n,p.h||p.n].sort((a,b)=>a-b);
 const specials=[...new Set(p.blocks.map(b=>b.special).filter(Boolean))].sort();
 if(specials.length)return 'special:'+specials.join('+');
 if(p.walls?.length)return 'walls';
 if(targets.length>1)return 'multiple-targets';
 if(targets[0]?.c.length===4&&dims.join('x')==='4x5'&&p.blocks.every(b=>b.target||b.c.length<=2))return 'classic';
 if(targets[0]?.c.length===3)return 'triomino-target';
 return 'other:'+dims.join('x')+':'+targets[0]?.c.length;
}
const v2Cache=new WeakMap();
function dailyV2Sequence(E,bank){
 if(v2Cache.has(bank))return v2Cache.get(bank);
 const groups={};
 for(const mode of ['medium','hard']){
   const byFamily=new Map(),seen=new Map(),selected=[];
   bank[mode].forEach((r,index)=>{const family=dailyFamily(r.puzzle),detail=E.familyId(r.puzzle);if(!byFamily.has(family))byFamily.set(family,[]);byFamily.get(family).push({mode,index,family,detail,id:r.id});});
   const counts=new Map();
   while(selected.length<V2_PER_TIER){
     const keys=[...byFamily.keys()].filter(k=>byFamily.get(k).length).sort((a,b)=>(counts.get(a)||0)-(counts.get(b)||0)||cmp(a,b));
     if(!keys.length)throw Error('Incomplete balanced daily bank');
     const family=keys[0],pool=byFamily.get(family);
     pool.sort((a,b)=>(seen.get(a.detail)||0)-(seen.get(b.detail)||0)||cmp(a.id,b.id));
     const row=pool.shift();selected.push(row);counts.set(family,(counts.get(family)||0)+1);seen.set(row.detail,(seen.get(row.detail)||0)+1);
   }
   groups[mode]=selected;
 }
 const out=[];let last='',lastDetail='';
 for(let i=0;i<V2_TOTAL;i++){
   const mode=i%2===0?'medium':'hard',pool=groups[mode],remaining=new Map();
   for(const r of pool)remaining.set(r.family,(remaining.get(r.family)||0)+1);
   const eligible=pool.filter(r=>r.family!==last&&r.detail!==lastDetail&&(i!==V2_TOTAL-1||r.family!==out[0].family&&r.detail!==out[0].detail));
   const candidates=eligible.length?eligible:pool;
   candidates.sort((a,b)=>remaining.get(b.family)-remaining.get(a.family)||cmp(a.family,b.family)||cmp(a.id,b.id));
   const row=candidates[0];pool.splice(pool.indexOf(row),1);out.push(row);last=row.family;lastDetail=row.detail;
 }
 v2Cache.set(bank,out);return out;
}
function dailyV2Slot(E,bank,day){
 const offset=(Date.parse(day+'T00:00:00Z')-Date.parse(DAILY_V2_START+'T00:00:00Z'))/msDay;
 if(!Number.isInteger(offset)||offset<0)throw Error('Invalid v2 daily date');
 const index=offset%(V2_TOTAL*ORIENTATIONS);
 return {...dailyV2Sequence(E,bank)[index%V2_TOTAL],pass:Math.floor(index/V2_TOTAL),cycle:Math.floor(offset/(V2_TOTAL*ORIENTATIONS))};
}
function puzzleFor(E,bank,day,epoch){const legacy=slot(day,epoch),x=day>=DAILY_V2_START?dailyV2Slot(E,bank,day):legacy,r=bank[x.mode]?.[x.index];if(!r)throw Error('Dedicated bank unavailable');const k=orientations(E,r.puzzle)[x.pass];if(k===undefined)throw Error('Uncertified orientation');// Preserve the already-live 2026-12-05 challenge and its rewards. Reclassify subsequent occurrences without changing any board or orientation.
const mode=r.id==='bo-3fac3ce8fdf4b328'&&day>'2026-12-05'?'fiendish':x.mode;return {...E.transform(r.puzzle,k%4,k>=4),mode,id:r.id,orientation:k,reward:REWARDS[mode],day};}
function replay(E,p,events){if(!Array.isArray(events)||events.length>20000)throw Error('Invalid trace');let state=E.copy(p.blocks),history=[],moves=0,restarts=0;for(const e of events){if(E.won(state))throw Error('Moves after completion');if(e?.type==='restart'){state=E.copy(p.blocks);history=[];restarts++;continue;}if(e?.type==='undo'){if(!history.length)throw Error('Invalid undo');state=history.pop();moves++;continue;}if(e?.type!=='slide'||!Number.isInteger(e.i)||!Number.isInteger(e.dx)||!Number.isInteger(e.dy)||Math.abs(e.dx)+Math.abs(e.dy)!==1||!Number.isInteger(e.k)||e.k<1||typeof e.out!=='boolean')throw Error('Invalid slide');const a=E.actions(p,state,e.i,e.dx,e.dy).find(a=>a.k===e.k&&a.out===e.out);if(!a)throw Error('Illegal move');history.push(E.copy(state));state=E.apply(state,a,p);moves++;}if(!E.won(state))throw Error('Incomplete puzzle');return {moves,restarts};}
const api=Object.freeze({QUOTAS,REWARDS,TOTAL,CYCLE,DAILY_V2_START,V2_TOTAL,dailyFamily,dailyV2Sequence,schedule,orientations,validateBank,slot,puzzleFor,replay});if(typeof module==='object'&&module.exports)module.exports=api;root.BlocksOutDailyRules=api;
})(globalThis);
