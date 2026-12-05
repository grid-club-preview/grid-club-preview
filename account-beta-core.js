/* Explicitly pinned preview or isolated staging. No wallet RPCs or implicit merge. */
(function(root){
'use strict';
const PROD='cpzwyqcuaqtfonlhubrx';
const validUUID=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
function validate(c,origin,pathname){
 if(!c||c.origin!==origin)throw Error('Wrong staging origin');
 const host=new URL(c.origin);
 if(host.origin!==c.origin||(host.protocol!=='https:'&&!(host.protocol==='http:'&&['localhost','127.0.0.1'].includes(host.hostname))))throw Error('Dedicated test origin required');
 const u=new URL(c.supabaseUrl);
 const local=['localhost','127.0.0.1'].includes(u.hostname)&&u.protocol==='http:'&&u.port==='54321';
 if(c.mode==='preview'){
   if(c.origin!=='https://grid-club-preview.github.io'||c.supabaseUrl!=='https://'+PROD+'.supabase.co'||!/^\/grid-club-preview\/(?:index\.html|arcade\.html|starting-grid\.html|towers\.html|my-griddi\.html|challenge-friends\.html)?$/.test(pathname||''))throw Error('Invalid public preview location or project');
 }else{
   if(c.mode&&c.mode!=='staging')throw Error('Unknown account environment');
   if(host.hostname==='grid-club-preview.github.io'||(!local&&!(u.protocol==='https:'&&/^[a-z0-9]+\.supabase\.co$/.test(u.hostname)&&u.hostname!==PROD+'.supabase.co')))throw Error('Use an isolated Supabase project, never production');
 }
 if(u.origin!==c.supabaseUrl||typeof c.publishableKey!=='string'||!c.publishableKey||c.publishableKey.startsWith('sb_secret_'))throw Error('Invalid staging public configuration');
 if(!c.publishableKey.startsWith('sb_publishable_')){
   let role;try{role=JSON.parse(atob(c.publishableKey.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role;}catch(_){}
   if(role!=='anon')throw Error('Only publishable or anon keys accepted');
 }
 return c;
}
function create({client,config,localStorage,sessionStorage,location,servicesFactory,storageFactory}){
 validate(config,location.origin,location.pathname);
 const services=servicesFactory.create({getClient:()=>client,redirectTo:new URL('my-griddi.html',location.href).href,storage:sessionStorage});
 const project=config.supabaseUrl;
 const scope=id=>storageFactory.create(localStorage,project,id);
 let pending=null;
 async function who(){const x=await services.accounts.identity();if(x.playerId&&!validUUID(x.playerId))throw Error('Invalid player identity');return x;}
 async function ensureGuest(){
   if(pending)return pending;
   pending=(async()=>{
     const before=await who();if(before.playerId)return before;
     const result=await client.auth.signInAnonymously();if(result.error)throw result.error;
     const after=await who();if(after.kind!=='guest'||after.playerId!==result.data.user.id)throw Error('Guest identity changed');
     return after;
   })().finally(()=>pending=null);
   return pending;
 }
 async function startGoogle(mode){
   if(mode==='existing'){
     // Preserve the guest session until a successful PKCE exchange. OAuth sign-in is not identity linking.
     return services.accounts.start('google','sign-in');
   }
   if(mode!=='convert')throw Error('Unknown sign-in mode');
   return services.accounts.start('google','link');
 }
 function watch(id,onChange){
   let active=true;
   const subscription=client.auth.onAuthStateChange((_event,session)=>{
     if(active&&session?.user?.id!==id){active=false;onChange();}
   });
   return ()=>{active=false;subscription.data.subscription.unsubscribe();};
 }
 async function signOutToGuest(){await services.accounts.signOut();return ensureGuest();}
 return Object.freeze({who,ensureGuest,startGoogle,finish:services.accounts.finish,cancel:services.accounts.cancel,signOutToGuest,scope,watch});
}
root.GridAccountBetaCore=Object.freeze({validate,create});
if(typeof module==='object'&&module.exports)module.exports=root.GridAccountBetaCore;
})(globalThis);
