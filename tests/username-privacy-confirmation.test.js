/* Username privacy confirmation: execute the real loadUsername and modal functions with an isolated DOM and RPC harness. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../account-beta-runtime.js'),'utf8'),markup=fs.readFileSync(path.join(__dirname,'../my-griddi.html'),'utf8');
const start=source.indexOf('async function loadUsername('),end=source.indexOf('async function oauthReady()',start);
assert.ok(start>=0&&end>start);assert.ok(markup.includes('Your Griddi username will be visible to other players in leaderboards, multiplayer games and challenges. Choose a username that does not reveal personal information.'));assert.ok(markup.includes('Save new username?'));assert.ok(markup.includes('&lt; Go back'));assert.ok(markup.includes('Save &gt;'));
async function test(){
 const nodes=new Map();
 function $(id){if(!nodes.has(id)){const listeners=new Map();nodes.set(id,{value:'',textContent:'',hidden:false,disabled:false,open:false,focused:false,onclick:null,focus(){this.focused=true;},showModal(){this.open=true;},close(){this.open=false;listeners.get('close')?.();},addEventListener(name,fn){listeners.set(name,fn);},removeEventListener(name,fn){if(listeners.get(name)===fn)listeners.delete(name);},cancel(){listeners.get('cancel')?.({preventDefault(){}});}});}return nodes.get(id);}
 let current='Original',player='player-a',calls=[],failure=null,busy=false;
 const root={GridAccountBetaLocked:false,GridAccountBetaClient:{rpc:async(name,args)=>{assert.equal(args.p_expected_player,'player-a');if(name==='gc_public_profile')return {data:{username:current}};calls.push(args.p_name);if(failure)return {error:Error(failure)};current=args.p_name||'Generated';return {data:{username:current}};}}};
 const beta={who:async()=>({playerId:player})},show=(id,on)=>{$(id).hidden=!on;},run=fn=>async()=>{if(busy)return;busy=true;try{await fn();}finally{busy=false;}};
 const load=new Function('$','root','beta','show','run','offline',source.slice(start,end)+';return loadUsername;')($,root,beta,show,run,false);
 await load({playerId:'player-a',kind:'account'});
 const input=$('accountBetaName'),save=$('accountBetaSaveName'),dialog=$('accountBetaUsernameConfirm'),back=$('accountBetaUsernameBack'),yes=$('accountBetaUsernameSave');
 await save.onclick();assert.equal(calls.length,0);assert.equal(dialog.open,false);
 input.value='1';await save.onclick();assert.equal(calls.length,0);assert.equal(dialog.open,false);
 input.value='NewName';let request=save.onclick();assert.equal(dialog.open,true);assert.equal(calls.length,0);await save.onclick();back.onclick();await request;assert.equal(input.value,'NewName');assert.equal(input.focused,true);assert.equal(calls.length,0);
 request=save.onclick();dialog.cancel();await request;assert.equal(calls.length,0);
 request=save.onclick();dialog.close();await request;assert.equal(calls.length,0);
 request=save.onclick();const confirm= yes.onclick;confirm();confirm();await request;assert.deepEqual(calls,['NewName']);assert.equal($('accountBetaAlias').textContent,'NewName');
 input.value='NextName';request=save.onclick();player='player-b';yes.onclick();await request;assert.equal(calls.length,1);assert.equal($('accountBetaNameStatus').textContent,'Account changed');player='player-a';
 input.value='NextName';request=save.onclick();root.GridAccountBetaLocked=true;yes.onclick();await request;assert.equal(calls.length,1);root.GridAccountBetaLocked=false;
 failure='That username is already taken';request=save.onclick();yes.onclick();await request;assert.equal($('accountBetaNameStatus').textContent,failure);assert.equal(input.value,'NextName');failure=null;
 await $('accountBetaRandomName').onclick();assert.equal(calls.at(-1),null);assert.equal($('accountBetaAlias').textContent,'Generated');
 console.log('Username confirmation checks passed: unchanged, invalid, back, Escape, close, double-submit, account switch, lock, server error and generator');
}
test().catch(e=>{console.error(e);process.exitCode=1;});