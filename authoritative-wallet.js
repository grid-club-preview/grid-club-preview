/* Authoritative wallet transport. No fallback to device credit for a server transaction.
 * Legacy beta ledger stays in place until the per-game cutover is certified.
 */
(function(root){
'use strict';
function create(who,client){
 if(!['guest','account'].includes(who?.kind)||!who.playerId||!client)return null;
 let state=null,closed=false;const current=()=>!closed&&!root.GridAccountBetaLocked&&root.GridAccountPinnedPlayer===who.playerId;
 async function rpc(action,args={}){
  if(!current())throw Error('Account changed.');
  const {data:sessionData,error:sessionError}=await client.auth.getSession();
  if(sessionError||sessionData.session?.user?.id!==who.playerId||(sessionData.session.user.is_anonymous===true)!==(who.kind==='guest'))throw Error('Account changed.');
  const {data,error}=await client.rpc('gc_wallet',{p_player:who.playerId,p_action:action,p_args:args});
  if(!current())throw Error('Account changed.');
  if(error)throw Error(error.message||'Server wallet unavailable.');
  if(!data)throw Error('Wallet response missing.');
  if(action!=='history')adopt(data);
  return data;
 }
 function adopt(data){if(data&&typeof data==='object'&&(!state?.server_now||!data.server_now||Date.parse(data.server_now)>=Date.parse(state.server_now)))state=data;return state;}
 const profile=()=>rpc('profile');
 const enabled=()=>state?.enabled===true&&state?.activated===true;
 const history=()=>rpc('history');
 async function claimDaily(game,day){if(!enabled())throw Error('Server wallet migration required.');return rpc('claim_daily',{game,day});}
 async function spend(product,operationId,attemptId=null,expectedCost=null){if(!enabled())throw Error('Server wallet migration required.');return rpc('spend',{product,id:operationId,...(attemptId===null?{}:{attempt_id:attemptId}),...(expectedCost===null?{}:{expected_cost:expectedCost})});}
 // Intentionally not claiming automatically while the legacy game ledger still awards credits.
 return Object.freeze({profile,history,claimDaily,spend,adopt,enabled,state:()=>state,stop(){closed=true;}});
}
root.GridAuthoritativeWallet=Object.freeze({create});
if(typeof module==='object'&&module.exports)module.exports=root.GridAuthoritativeWallet;
})(globalThis);
