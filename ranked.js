/* Grid Club v0.4b.2 optional ranked daily challenge integration. Offline remains fully playable. */
(() => {
  'use strict';
  const cfg=window.GRIDCLUB_BACKEND||{};
  const ready=!!(cfg.supabaseUrl && cfg.publishableKey);
  let client=null, pendingAuth=null;
  function getClient(){
    if(!ready || !window.supabase?.createClient)return null;
    if(window.GridAccountBetaActive)return window.GridAccountBetaClient||null;
    if(!client)client=window.supabase.createClient(cfg.supabaseUrl,cfg.publishableKey,
      {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,flowType:'pkce'}});
    return client;
  }
  async function establishSession(){
    const sb=getClient();if(!sb)throw new Error('Leaderboard backend is not configured or unavailable');
    let {data:{session},error}=await sb.auth.getSession();
    if(error)throw error;
    if(!session&&(window.GridAccountLabActive||window.GridAccountBetaActive))throw new Error('Return to Accounts to sign in');
    if(!session){
      const r=await sb.auth.signInAnonymously(); if(r.error)throw r.error;
      session=r.data.session;
    }
    if(!session)throw new Error('No authenticated session');
    if((window.GridAccountLabActive||window.GridAccountBetaActive)&&session.user.id!==window.GridAccountPinnedPlayer)throw new Error('Account changed; return to Accounts');
    return sb;
  }
  function auth(){
    if(!pendingAuth)pendingAuth=establishSession().finally(()=>{pendingAuth=null;});
    return pendingAuth;
  }
  async function call(action,payload={}){
    const sb=await auth();
    let options={body:{action,...payload}};
    const pinned=window.GridAccountPinnedPlayer;
    if((window.GridAccountLabActive||window.GridAccountBetaActive)){
      const {data:{session},error}=await sb.auth.getSession();
      if(window.GridAccountBetaLocked||error||!session||session.user.id!==pinned)throw new Error('Account changed; return to Accounts');
      options={body:{action,...payload,expectedPlayer:pinned},headers:{Authorization:'Bearer '+session.access_token}};
    }
    const {data,error}=await sb.functions.invoke(action.startsWith('words_down_')?'words-down-api':action.startsWith('blocks_daily_')?'blocks-daily-api':'daily-api',options);
    if(error){
      let detail='';
      try {
        const body=await error.context?.clone?.().json?.();
        detail=body?.error||body?.message||'';
      } catch (_) { /* response may not be JSON */ }
      const code=error.context?.status;
      throw new Error(`${code?'HTTP '+code+' · ':''}${detail||error.message||'Function request failed'}`);
    }
    if(!data?.ok)throw new Error(data?.error||'Leaderboard request failed');
    if((window.GridAccountLabActive||window.GridAccountBetaActive)){
      const {data:{session},error}=await sb.auth.getSession();
      if(window.GridAccountBetaLocked||error||session?.user.id!==pinned)throw new Error('Account changed; discard ranked response');
      if(data.verified&&window.GridClubCredits?.serverMode?.()){const game=action==='zero_daily_submit'?'zero':action==='blocks_daily_submit'?'blocks':action==='submit'?'dot':action==='pipe_submit'?'pipe':action==='word_daily_submit'&&(data.completed===true||data.stages?.length===(payload.day>='2026-12-14'?1:3))?'word':null;if(game){const day=payload.day||new Date().toISOString().slice(0,10);if(game==='word'&&window.GridClubCredits.weeklyMode?.(day)){void Promise.resolve().then(()=>window.GridAuthoritativeWalletSession?.profile?.()).then(()=>window.GridClubDailyJourney?.renderWeeklyPanels?.()).catch(()=>{});}else data.walletReward=await window.GridClubCredits.verifiedDaily(game,day);}}
      if(action==='zero_daily_submit'&&data.verified&&!window.GridClubCredits?.weeklyMode?.(payload.day))window.GridSecureWallet?.queueZeroDaily(payload.day);
      if(data.verified){
        const game=action==='submit'?'dot':action==='pipe_submit'?'pipe':action==='word_daily_submit'&&(data.completed===true||data.stages?.length===(payload.day>='2026-12-14'?1:3))?'word':null;
        if(game&&!window.GridClubCredits?.weeklyMode?.(payload.day))window.GridSecureWallet?.queueReward(game,payload.day||new Date().toISOString().slice(0,10));
        if(action==='zero_level_submit'&&Number.isInteger(data.level))window.GridSecureWallet?.queueReward('zero-level',data.level);
      }
    }
    // Dot and Pipe may omit the player's own row outside the top ten.
    // Fetch the current verified public alias, never the Google account name.
    if(['stats','pipe_leaderboard'].includes(action)&&pinned&&window.GridAccountBetaActive){
      let timer;
      try{
        const profile=await Promise.race([sb.rpc('gc_public_profile',{p_expected_player:pinned}),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1500);})]);
        const {data:{session},error}=await sb.auth.getSession();
        if(window.GridAccountBetaLocked||error||session?.user.id!==pinned)throw new Error('Account changed; discard ranked response');
        if(typeof profile?.data?.username==='string')data.yourName=profile.data.username;
      }catch(e){if(window.GridAccountBetaLocked)throw e;}
      finally{clearTimeout(timer);}
    }
    return data;
  }
  window.GridRanked={configured:ready,call,getClient,ensureSession:auth};
})();
