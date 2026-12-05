/* Authoritative wallet transport. No fallback to device credit for a server transaction.
 * Legacy beta ledger stays in place until the per-game cutover is certified.
 */
(function(root){
'use strict';
function create(who,client){
 if(who?.kind!=='account'||!who.playerId||!client)return null;
 let state=null,closed=false;const current=()=>!closed&&!root.GridAccountBetaLocked&&root.GridAccountPinnedPlayer===who.playerId;
 async function rpc(action,args={}){
  if(!current())throw Error('Account changed.');
  const {data:sessionData,error:sessionError}=await client.auth.getSession();
  if(sessionError||sessionData.session?.user?.id!==who.playerId||sessionData.session.user.is_anonymous!==false)throw Error('Account changed.');
  const {data,error}=await client.rpc('gc_wallet',{p_player:who.playerId,p_action:action,p_args:args});
  if(!current())throw Error('Account changed.');
  if(error)throw Error(error.message||'Server wallet unavailable.');
  if(!data)throw Error('Wallet response missing.');
  if(action!=='history')state=data;
  return data;
 }
 const profile=()=>rpc('profile');
 const enabled=()=>state?.enabled===true&&state?.activated===true;
 const history=()=>rpc('history');
 async function claimDaily(game,day){if(!enabled())throw Error('Server wallet migration required.');return rpc('claim_daily',{game,day});}
 async function spend(product,operationId,attemptId=null){if(!enabled())throw Error('Server wallet migration required.');return rpc('spend',{product,id:operationId,...(attemptId===null?{}:{attempt_id:attemptId})});}
 // Intentionally not claiming automatically while the legacy game ledger still awards credits.
 return Object.freeze({profile,history,claimDaily,spend,enabled,state:()=>state,stop(){closed=true;}});
}
root.GridAuthoritativeWallet=Object.freeze({create});
if(typeof module==='object'&&module.exports)module.exports=root.GridAuthoritativeWallet;
})(globalThis);
