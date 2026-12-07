/* Opt-in account and server-wallet adapters. Never replaces GridClubCredits (prototype).
 * Load only in isolated staging until account-switch and game migration checks pass.
 */
(function(root){
  'use strict';
  const PENDING='griddi-account-oauth-v1';
  const providers=new Set(['google','apple']);
  function unwrap(result){if(result.error)throw result.error;return result.data;}
  function create({getClient,redirectTo,storage}){
    if(typeof getClient!=='function'||!storage)throw Error('Account adapter configuration required');
    const callback=new URL(redirectTo);
    if(root.location&&callback.origin!==root.location.origin)throw Error('Callback must be same-origin');
    if(callback.search||callback.hash||!['https:','http:'].includes(callback.protocol)||
       (callback.protocol==='http:'&&!['localhost','127.0.0.1'].includes(callback.hostname)))throw Error('Invalid callback URL');
    const client=()=>{const c=getClient();if(!c)throw Error('Account backend unavailable');return c;};
    const session=async()=>unwrap(await client().auth.getSession()).session;
    async function identity(){
      const s=await session();
      if(!s)return {kind:'signed-out',playerId:null};
      const {user}=unwrap(await client().auth.getUser(s.access_token));
      if(!user||user.id!==s.user.id)throw Error('Session changed');
      const registered=user.is_anonymous===false;
      const google=registered&&Array.isArray(user.identities)?user.identities.find(i=>i.provider==='google'):null;
      const apple=registered&&Array.isArray(user.identities)?user.identities.find(i=>i.provider==='apple'):null;
      const provider=google?'google':apple?'apple':registered&&['google','apple'].includes(user.app_metadata?.provider)?user.app_metadata.provider:null;
      // Linked identity data may contain a name absent from user_metadata.
      const firstName=metadata=>[metadata?.given_name,metadata?.full_name,metadata?.name]
        .find(value=>typeof value==='string'&&value.trim())?.trim().split(/\s+/)[0].slice(0,32)||'';
      const name=registered?(firstName(user.user_metadata)||firstName((google||apple)?.identity_data)):'';
      const rawEmail=(google||apple)?.identity_data?.email||((provider&&user.email_confirmed_at)?user.email:'');
      const accountEmail=registered&&typeof rawEmail==='string'?rawEmail.slice(0,254):'';
      return {kind:registered?'account':'guest',playerId:user.id,firstName:name,provider,accountEmail};
    }
    async function start(provider,mode){
      if(!providers.has(provider)||!['link','sign-in'].includes(mode))throw Error('Invalid sign-in request');
      if(storage.getItem(PENDING))throw Error('Another sign-in is pending');
      const who=await identity();
      if(mode==='link'&&who.kind!=='guest')throw Error('Guest session required');
      if(mode==='sign-in'&&who.kind==='account')throw Error('Sign out explicitly before switching accounts');
      if(storage.getItem(PENDING))throw Error('Another sign-in is pending');
      const intent={mode,playerId:who.playerId,provider,createdAt:Date.now()};
      storage.setItem(PENDING,JSON.stringify(intent));
      try{
        const options={redirectTo:callback.href,skipBrowserRedirect:true,...(provider==='google'?{queryParams:{prompt:'select_account'}}:{})};
        const data=unwrap(await (mode==='link'?client().auth.linkIdentity({provider,options}):client().auth.signInWithOAuth({provider,options})));
        if(!data.url)throw Error('No provider redirect');
        const target=new URL(data.url);
        if(target.protocol!=='https:'&&!(target.protocol==='http:'&&['localhost','127.0.0.1'].includes(target.hostname)))throw Error('Unsafe provider redirect');
        return data.url;
      }catch(e){storage.removeItem(PENDING);throw e;}
    }
    async function finish(url){
      const u=new URL(url);
      if(u.origin!==callback.origin||u.pathname!==callback.pathname)throw Error('Unexpected callback');
      const raw=storage.getItem(PENDING);
      if(!raw)throw Error('No pending sign-in in this tab');
      storage.removeItem(PENDING);
      const intent=JSON.parse(raw);
      if(Date.now()-intent.createdAt>10*60*1000||Date.now()<intent.createdAt)throw Error('Sign-in expired');
      if(u.searchParams.has('error')||u.searchParams.has('error_code')||u.hash){
        const err=u.searchParams.get('error_code')||new URLSearchParams(u.hash.slice(1)).get('error_code')||'';
        if(['identity_already_exists','identity_already_linked','email_exists','user_already_exists'].includes(err)){
          const e=Error('This Google account already belongs to Griddi. Choose Sign in with Google instead. No guest credits were transferred.');e.code='existing_account';throw e;
        }
        throw Error('Google sign-in was cancelled or could not be completed. Please try again.');
      }
      const code=u.searchParams.get('code');
      if(!code)throw Error('Missing authorization code');
      const before=await identity();
      if((intent.mode==='link'&&(before.playerId!==intent.playerId))||
         (intent.mode==='sign-in'&&(before.kind==='account'||before.playerId!==intent.playerId)))throw Error('Account changed during sign-in');
      unwrap(await client().auth.exchangeCodeForSession(code));
      const after=await identity();
      if(after.kind!=='account'||(intent.mode==='link'&&after.playerId!==intent.playerId)){
        await client().auth.signOut({scope:'local'});
        throw Error('Identity mismatch; no account data was transferred');
      }
      return after;
    }
    async function signOut(){
      storage.removeItem(PENDING);
      unwrap(await client().auth.signOut({scope:'local'}));
    }
    async function rpc(name,args={}){
      const before=await identity();
      if(before.kind!=='account')throw Error('Registered account required');
      const data=unwrap(await client().rpc(name,{...args,p_expected_player:before.playerId}));
      const after=await identity();
      if(after.kind!=='account'||after.playerId!==before.playerId)throw Error('Account changed; discard response');
      return data;
    }
    async function deleteAccount(confirmation){
      if(confirmation!=='DELETE MY ACCOUNT')throw Error('Explicit confirmation required');
      const who=await identity();
      if(who.kind!=='account')throw Error('Registered account required');
      const result=unwrap(await client().functions.invoke('account-delete',{body:{confirm:confirmation,expectedPlayer:who.playerId}}));
      if(!result?.ok)throw Error('Account deletion could not be confirmed');
      try{if((await session())?.user.id===who.playerId)await signOut();}catch(_){/* deletion succeeded; caller must clear local data */}
      return {deleted:true,clearLocalData:true};
    }
    const accounts=Object.freeze({identity,start,finish,signOut,deleteAccount,cancel:()=>storage.removeItem(PENDING),
      profile:()=>rpc('gc_account_profile'),setDisplayName:name=>rpc('gc_account_set_name',{p_name:name})});
    const credits=Object.freeze({kind:'server',balance:async()=> (await accounts.profile()).balance,
      history:(before=null,limit=25)=>rpc('gc_credit_history',{p_before:before,p_limit:limit}),
      claimDaily:(game,day)=>rpc('gc_credit_claim_daily',{p_game:game,p_day:day}),
      claimZeroLevel:level=>rpc('gc_credit_claim_zero_level',{p_level:level}),
      claimZeroDaily:day=>rpc('gc_credit_claim_zero_daily',{p_day:day}),
      spend:(product,operationId)=>rpc('gc_credit_spend',{p_product:product,p_operation:operationId}),
      quoteArcade:()=>rpc('gc_arcade_quote'),
      enterArcade:operationId=>rpc('gc_arcade_enter',{p_operation:operationId})});
    return Object.freeze({accounts,credits});
  }
  root.GridAccountServices=Object.freeze({create});
  if(typeof module==='object'&&module.exports)module.exports=root.GridAccountServices;
})(globalThis);
