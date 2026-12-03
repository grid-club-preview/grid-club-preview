/* Shared one-tap presentation. The ledger is credited before showing the vault. */
(function(root){'use strict';
const DURATION_MS=1200,FLIGHT_MS=520,MAX_COINS=12;
const create=(tag,klass,text)=>{const el=document.createElement(tag);el.className=klass;if(text!==undefined)el.textContent=text;return el;};
function batches(earned){const n=Math.min(MAX_COINS,earned);return Array.from({length:n},(_,i)=>({amount:Math.floor((i+1)*earned/n)-Math.floor(i*earned/n),launch:n===1?0:Math.round(i*(DURATION_MS-FLIGHT_MS)/(n-1))}));}
function show(target,settings={}){
 const host=typeof target==='string'?document.getElementById(target):target;if(!host)return;
 host._vaultDispose?.();host.replaceChildren();
 const earned=Math.max(0,Math.floor(Number(settings.earned)||0));host.hidden=!earned;if(!earned)return;
 const wallet=typeof settings.wallet==='string'?document.getElementById(settings.wallet):settings.wallet;
 const balance=()=>Number(settings.getBalance?.()??settings.balance)||0;
 const from=Math.max(0,balance()-earned),reduced=!!root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const primary=typeof settings.primary==='string'?document.getElementById(settings.primary):settings.primary;
 const title=create('div','vaultEarned','◉ +'+earned+' Club Credits'),button=primary||create('button','vaultCollect','Collect Credits');
 const original=primary?{label:settings.nextLabel||button.textContent,click:button.onclick,disabled:!!button.disabled,aria:button.getAttribute?.('aria-label')}:null;
 button.type='button';button.textContent='Collect Credits';button.setAttribute('aria-label','Collect '+earned+' Club Credits');
 if(primary){host.append(title);button.disabled=false;}else host.append(title,button);
 if(wallet)wallet.textContent='◉ '+from;
 let raf=0,done=false,active=false,layer=null,coins=[];
 const plan=batches(earned);
 function finish(dispose=false){if(done)return;done=true;host._vaultDispose=null;if(raf)root.cancelAnimationFrame(raf);for(const c of coins)c.remove();if(layer){try{layer.hidePopover?.();}catch(_){}layer.remove();}if(wallet)wallet.textContent='◉ '+balance();
 if(primary){button.onclick=original.click;button.textContent=original.label;button.disabled=original.disabled;if(original.aria==null)button.removeAttribute?.('aria-label');else button.setAttribute('aria-label',original.aria);title.textContent='Credits collected ✓';}
 host.hidden=!primary||dispose;document.removeEventListener('visibilitychange',visibility);
 // Leaving a level reward untouched must not mark its persisted collection complete.
 if(!primary||active)settings.onCollected?.();
 }
 function visibility(){if(document.hidden&&active)finish();}
 function surface(){const modal=host.closest?.('dialog[open]');if(!modal)return document.body;
 // A normal body child sits behind a native modal. A manual popover is above it.
 if(!layer){const el=create('div','gcVaultFlightLayer');el.setAttribute('popover','manual');el.setAttribute('aria-hidden','true');if(typeof el.showPopover==='function'){document.body.append(el);try{el.showPopover();layer=el;}catch(_){el.remove();}}}
 return layer||modal;}
 function spawn(){if(!wallet||reduced)return;const a=button.getBoundingClientRect(),b=wallet.getBoundingClientRect();if(!a.width||!b.width)return;const c=create('span','gcVaultCoin','◉');c.setAttribute('aria-hidden','true');c.style.left=(a.left+a.width/2)+'px';c.style.top=(a.top+a.height/2)+'px';c.style.setProperty('--gc-vault-x',(b.left+b.width/2-a.left-a.width/2)+'px');c.style.setProperty('--gc-vault-y',(b.top+b.height/2-a.top-a.height/2)+'px');surface().append(c);coins.push(c);}
 button.onclick=()=>{if(done||active||settings.canCollect?.()===false)return;active=true;button.disabled=true;button.textContent='Collecting credits…';settings.onStart?.();if(reduced){finish();return;}const start=performance.now();let launched=0,arrived=0,shown=0;
 function frame(now){if(done)return;const t=Math.max(0,now-start);while(launched<plan.length&&t>=plan[launched].launch){spawn();launched++;}while(arrived<plan.length&&t>=plan[arrived].launch+FLIGHT_MS){shown+=plan[arrived].amount;arrived++;}if(wallet)wallet.textContent='◉ '+(from+shown);if(t<DURATION_MS)raf=root.requestAnimationFrame(frame);else finish();}
 raf=root.requestAnimationFrame(frame);};
 document.addEventListener('visibilitychange',visibility);host._vaultDispose=()=>finish(true);
}
root.GridClubVault=Object.freeze({show,DURATION_MS,batches});
})(globalThis);
