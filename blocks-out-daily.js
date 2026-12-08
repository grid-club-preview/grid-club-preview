/* Blocks Out Daily local controller. Bank must pass the full dedicated-bank gate. */
(function(root){'use strict';
const KEY='griddi-blocks-daily-v1',today=()=>new Date().toISOString().slice(0,10);
function create({E,D,config,storage,ranked,clock=Date.now,day=today,credits}){
 let ready=false;try{if(config?.enabled===true){D.validateBank(E,config.bank);D.slot(day(),config.epoch);ready=true;}}catch(_){}
 function read(){try{return JSON.parse(storage.getItem(KEY)||'{}')||{};}catch(_){return {};}}
 function write(d,r){try{const records=read();records[d]=r;const json=JSON.stringify(records);storage.setItem(KEY,json);return storage.getItem(KEY)===json;}catch(_){return false;}}
 function puzzle(d=day()){if(!ready)throw Error('Daily Challenge not yet available');return D.puzzleFor(E,config.bank,d,config.epoch);}
 const receipt=d=>'club:blocks-daily-v1:'+d;
 function get(d=day()){return read()[d]||null;}
 async function start(d=day()){
   if(d!==day())throw Error('Daily Challenge has ended');const p=puzzle(d),prior=get(d);
   if(prior?.completed&&!prior.collected)return {p,r:prior,practice:false};
   if(prior?.completed)return {p,r:{day:d,boardId:p.id,orientation:p.orientation,state:E.copy(p.blocks),history:[],events:[],moves:0,startedAt:clock(),elapsed:0},practice:true};
   if(prior){if(prior.boardId!==p.id||prior.orientation!==p.orientation||!E.valid(p,prior.state))throw Error('Saved challenge board unavailable');return {p,r:prior,practice:false};}
   let remote=null;
   if(ranked?.configured&&root.navigator?.onLine!==false)try{remote=await ranked.call('blocks_daily_start',{day:d,boardId:p.id,orientation:p.orientation});}catch(_){}
   if(d!==day())throw Error('Daily Challenge has ended');
   if(remote?.completed){const r={day:d,boardId:p.id,orientation:p.orientation,completed:true,collected:true,verified:true,moves:remote.moves,elapsed:remote.elapsedMs,startedAt:clock(),state:E.copy(p.blocks),history:[],events:[]};write(d,r);return {p,r:{day:d,boardId:p.id,orientation:p.orientation,state:E.copy(p.blocks),history:[],events:[],moves:0,startedAt:clock(),elapsed:0},practice:true};}
   const r={day:d,boardId:p.id,orientation:p.orientation,state:E.copy(p.blocks),history:[],events:[],moves:0,startedAt:clock(),elapsed:0,attemptId:remote?.attemptId||null,verified:false,completed:false};
   if(!write(d,r))throw Error('Unable to save the daily attempt');return {p,r,practice:false};
 }
 function save(r,practice=false){return practice||write(r.day,r);}
 function finish(r,p,practice=false){if(!E.won(r.state))throw Error('Puzzle incomplete');if(practice)return {earned:0,practice:true};if(!r.completed){const proof=D.replay(E,p,r.events);if(proof.moves!==r.moves)throw Error('Move trace mismatch');r.completed=true;r.elapsed=Math.max(0,clock()-r.startedAt);if(!write(r.day,r))throw Error('Unable to save completion');}if(r.collected||credits.serverMode?.()||credits.weeklyMode?.(r.day))return {earned:0};const a=credits.award(receipt(r.day),p.reward,'blocks-daily');const earned=a?.awarded||credits.rewardReceipt(receipt(r.day))||0;if(!earned)throw Error('Unable to save reward');return {earned};}
 function collect(r){r.collected=true;return write(r.day,r);}
 async function submit(r){if(!r.completed||r.verified||!r.attemptId||r.day!==day())return r;const res=await ranked.call('blocks_daily_submit',{day:r.day,attemptId:r.attemptId,boardId:r.boardId,orientation:r.orientation,events:r.events});if(res.verified&&Number.isInteger(res.moves)&&res.moves===r.moves){r.verified=true;r.elapsed=res.elapsedMs;write(r.day,r);if(res.walletReward)Object.defineProperty(r,'walletReward',{value:res.walletReward,writable:true,configurable:true,enumerable:false});}return r;}
 return Object.freeze({ready,get,puzzle,start,save,finish,collect,submit});
}
root.BlocksOutDaily=Object.freeze({create,KEY});if(typeof module==='object'&&module.exports)module.exports=root.BlocksOutDaily;
})(globalThis);
