/* Shared Just Play access layer. Beta policy is deliberately unrestricted.
   A future authenticated provider supplies per-game entitlement snapshots and
   start authorization. No subscription or quota is enabled in this release. */
(function(root,doc){
'use strict';
const configs={
 dotTrails:{panel:'randomScreen',query:'[data-size]',key:b=>({5:'beginner',7:'medium',9:'hard',11:'expert'})[b.dataset.size]},
 pipeShift:{panel:'pipe-random',query:'[data-pipe-tier]',key:b=>b.dataset.pipeTier},
 wordRescue:{panel:'wrFreePicker',query:'[data-free-mode]',key:b=>b.dataset.freeMode},
 zeroDown:{panel:'gzDifficultyPicker',query:'[data-free-mode]',key:b=>b.dataset.freeMode},
 blocksOut:{panel:'boPicker',query:'[data-mode]',key:b=>b.dataset.mode},
 wordsDown:{panel:'wdPicker',query:'[data-wd-tier]',key:b=>b.dataset.wdTier}
};
let provider=null,scope=null,providerEpoch=0;const records=new Map(),pending=new Map();
const identity=()=>root.GridAccountBetaLocked?null:root.GridAccountPinnedPlayer||null;
const panel=g=>doc.getElementById(configs[g]?.panel);
const normalize=(g,k)=>g==='dotTrails'?({5:'beginner',7:'medium',9:'hard',11:'expert'})[k]||String(k):String(k);
const current=g=>{const p=panel(g);return !!p&&!p.hidden&&!p.closest('[hidden]');};
function record(g){if(scope!==identity()){scope=identity();records.clear();pending.clear();providerEpoch++;}if(!records.has(g))records.set(g,{epoch:0,status:'idle',snapshot:null});return records.get(g);}
function configure(next){if(next!==null&&(!next||typeof next.fetchSnapshot!=='function'||typeof next.authorizeStart!=='function'))throw Error('Invalid Just Play entitlement provider');provider=next;providerEpoch++;records.clear();pending.clear();for(const g of Object.keys(configs))if(current(g))void open(g);}
function enabled(){return !!provider;}
function info(g,key){if(!provider)return {state:'available',message:''};const r=record(g);if(r.status==='loading')return {state:'checking',message:'Checking access…'};if(r.status!=='ready')return {state:'unavailable',message:'Reconnect to check access'};if(r.snapshot.expiresAt<=Date.now())return {state:'unavailable',message:'Refresh to check access'};const x=r.snapshot.choices[normalize(g,key)];return x||{state:'unavailable',message:'Access unavailable'};}
function allowed(x){return x.state==='available'||(x.state==='limited'&&x.remaining>0);}
function paint(g){const p=panel(g),cfg=configs[g];if(!p||!cfg)return;const r=record(g),status=p.querySelector('.gcAccessStatus');if(status){status.hidden=!provider||r.status==='ready'||r.status==='idle';status.textContent=r.status==='loading'?'Checking membership access…':r.status==='error'?'Could not confirm your access. Your account and progress are unchanged.':'';}const retry=p.querySelector('.gcAccessRetry');if(retry)retry.hidden=!provider||r.status!=='error';for(const b of p.querySelectorAll(cfg.query)){b.querySelector('.gcAccessNote')?.remove();delete b.dataset.accessState;if(b.dataset.accessBlocked==='true'){if(!b.disabled)b.removeAttribute('aria-disabled');}b.removeAttribute('data-access-blocked');if(!provider)continue;const x=info(g,cfg.key(b));b.dataset.accessState=x.state;if(!allowed(x)){b.dataset.accessBlocked='true';b.setAttribute('aria-disabled','true');}const msg=x.message||(x.state==='limited'?x.remaining+' remaining today':'');if(msg){const note=doc.createElement('small');note.className='gcAccessNote';note.textContent=msg;b.append(note);}}}
function deadline(p){let timer;return Promise.race([Promise.resolve(p),new Promise((_,reject)=>{timer=root.setTimeout(()=>reject(Error('Access check timed out')),10000);})]).finally(()=>root.clearTimeout(timer));}
function validSnapshot(s,id){if(!s||s.playerId!==id||typeof s.membership!=='string'||!Number.isFinite(s.expiresAt)||s.expiresAt<=Date.now()||!s.choices||typeof s.choices!=='object')throw Error('Unconfirmed entitlement');const choices=Object.create(null);for(const [k,v] of Object.entries(s.choices)){if(!v||!['available','limited','exhausted','membership','unavailable'].includes(v.state)||(v.state==='limited'&&(!Number.isInteger(v.remaining)||v.remaining<0)))throw Error('Invalid entitlement choice');choices[k]={state:v.state,remaining:v.remaining,message:typeof v.message==='string'?v.message.slice(0,180):''};}return {playerId:id,membership:s.membership,expiresAt:s.expiresAt,choices};}
async function open(g,context){const p=panel(g);if(!p)return;const r=record(g);if(context!==undefined)r.context=context;const seq=++r.epoch,gen=providerEpoch,id=identity(),source=provider;if(!source){r.status='idle';r.snapshot=null;paint(g);return;}r.status='loading';paint(g);try{if(!id)throw Error('Identity unavailable');const s=await deadline(source.fetchSnapshot({playerId:id,game:g,context:r.context||{}}));if(gen!==providerEpoch||id!==identity()||records.get(g)!==r||seq!==r.epoch||!current(g))return;r.snapshot=validSnapshot(s,id);r.status='ready';}catch(_){if(gen!==providerEpoch||id!==identity()||records.get(g)!==r||seq!==r.epoch||!current(g))return;r.status='error';r.snapshot=null;}paint(g);}
function leave(g){const r=record(g);r.epoch++;r.status='idle';r.snapshot=null;r.context=null;pending.delete(g);}
function notice(g,message){if(current(g)){const p=panel(g),r=record(g);r.status='error';r.snapshot=null;paint(g);const s=p.querySelector('.gcAccessStatus');if(s)s.textContent=message;}else root.alert?.(message);}
async function authorize(g,difficulty,context={}){
 if(!provider)return !root.GridAccountBetaLocked;
 const id=identity(),source=provider,r=record(g),seq=r.epoch,gen=providerEpoch;if(!id){notice(g,'Reconnect to confirm your account.');return false;}if(pending.has(g))return false;
 const requestId=root.crypto?.randomUUID?.()||String(Date.now())+':'+g;
 const token={};pending.set(g,token);
 const still=()=>gen===providerEpoch&&id===identity()&&records.get(g)===r&&r.epoch===seq&&pending.get(g)===token;
 try{const result=await deadline(source.authorizeStart({playerId:id,game:g,difficulty:normalize(g,difficulty),context,requestId}));if(!still())return false;if(!result||result.playerId!==id||result.allowed!==true){notice(g,result?.playerId===id&&typeof result.message==='string'?result.message:'Could not confirm access. Please try again.');return false;}return true;}catch(_){if(still())notice(g,'Could not confirm access. Your saved progress is unchanged.');return false;}finally{if(pending.get(g)===token)pending.delete(g);}
}
for(const g of Object.keys(configs)){const p=panel(g);if(!p)continue;p.querySelector('.gcAccessRetry')?.addEventListener('click',()=>void open(g));p.addEventListener('click',e=>{const b=e.target.closest?.(configs[g].query);if(!b||!provider)return;if(!allowed(info(g,configs[g].key(b)))){e.preventDefault();e.stopImmediatePropagation();if(record(g).status==='ready'&&record(g).snapshot.expiresAt<=Date.now())void open(g);}},true);}
doc.addEventListener('visibilitychange',()=>{if(!doc.hidden&&provider)for(const g of Object.keys(configs))if(current(g))void open(g);});
root.addEventListener('online',()=>{if(provider)for(const g of Object.keys(configs))if(current(g))void open(g);});
root.GridJustPlayAccess=Object.freeze({configure,enabled,open,leave,info,authorize});
})(globalThis,document);
