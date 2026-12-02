/* Shared one-tap reward presentation. Credits are committed before this UI runs. */
(function(root){'use strict';
const DURATION_MS=1200;
const create=(tag,klass,text)=>{const el=document.createElement(tag);el.className=klass;if(text!==undefined)el.textContent=text;return el;};
function show(target,settings={}){
 const host=typeof target==='string'?document.getElementById(target):target;if(!host)return;
 host._vaultDispose?.();host._vaultDispose=null;host.replaceChildren();const earned=Math.max(0,Math.floor(Number(settings.earned)||0));host.hidden=!earned;if(!earned)return;
 const wallet=typeof settings.wallet==='string'?document.getElementById(settings.wallet):settings.wallet;
 const balance=()=>Number(settings.getBalance?.()??settings.balance)||0;
 const from=Math.max(0,balance()-earned),reduced=!!root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const title=create('div','vaultEarned','◉ +'+earned+' Club Credits'),button=create('button','vaultHold','Fill vault');button.type='button';button.setAttribute('aria-label','Collect '+earned+' Club Credits');
 host.append(title,button);if(wallet)wallet.textContent='◉ '+from;
 let raf=0,done=false,active=false,coins=[],timeouts=[];
 function finish(){if(done)return;done=true;if(raf)root.cancelAnimationFrame(raf);for(const c of coins)c.remove();for(const t of timeouts)clearTimeout(t);if(wallet)wallet.textContent='◉ '+balance();host.hidden=true;document.removeEventListener('visibilitychange',visibility);settings.onCollected?.();}
 function visibility(){if(document.hidden&&active)finish();}
 function spawn(){if(!wallet||reduced)return;const a=button.getBoundingClientRect(),b=wallet.getBoundingClientRect();if(!a.width||!b.width)return;const c=create('span','gcVaultCoin','◉');c.setAttribute('aria-hidden','true');c.style.left=(a.left+a.width/2)+'px';c.style.top=(a.top+a.height/2)+'px';c.style.setProperty('--gc-vault-x',(b.left+b.width/2-a.left-a.width/2)+'px');c.style.setProperty('--gc-vault-y',(b.top+b.height/2-a.top-a.height/2)+'px');document.body.append(c);coins.push(c);timeouts.push(setTimeout(()=>c.remove(),700));}
 button.onclick=()=>{if(done||active)return;active=true;button.disabled=true;button.textContent='Filling vault…';if(reduced){finish();return;}const start=performance.now();let shown=0;function frame(now){if(done)return;const p=Math.min(1,(now-start)/DURATION_MS),n=Math.floor(p*earned);while(shown<n){shown++;spawn();}if(wallet)wallet.textContent='◉ '+(from+n);if(p<1)raf=root.requestAnimationFrame(frame);else finish();}raf=root.requestAnimationFrame(frame);};
 document.addEventListener('visibilitychange',visibility);host._vaultDispose=finish;
}
root.GridClubVault=Object.freeze({show,DURATION_MS});
})(globalThis);
