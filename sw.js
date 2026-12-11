/* Griddi v0.10.107 · Daily Challenge and Puzzle Deck polish */
const CACHE='gridclub-pwa-v0.10.107';
const APP_FILES=[
  './account-beta.css?v=0.10.107','./friends.js?v=0.10.107','./beta-wallet.js?v=0.10.107','./authoritative-wallet.js?v=0.10.107','./arcade-wallet-client.js?v=0.10.107','./puzzle-wallet-client.js?v=0.10.107','./beta-cutover-client.js?v=0.10.107','./challenge-hub.js?v=0.10.107','./challenge-trial.js?v=0.10.107','./challenge-friends.css?v=0.10.107','./challenge-friends.js?v=0.10.107',
  './backend-config.js?v=0.10.107','./account-beta-config.js?v=0.10.107','./player-storage.js?v=0.10.107','./preview-migration.js?v=0.10.107','./accounts-credits.js?v=0.10.107','./account-beta-core.js?v=0.10.107','./account-beta-runtime.js?v=0.10.107',
  './arcade-home.css?v=0.10.107','./arcade-home.js?v=0.10.107',
  './starting-grid.css?v=0.10.107','./starting-grid-engine.js?v=0.10.107','./starting-grid-head2head.js?v=0.10.107','./starting-grid.js?v=0.10.107',
  './towers.css?v=0.10.107','./towers-engine.js?v=0.10.107','./towers.js?v=0.10.107',
  './puzzle.js?v=0.10.107',
  './levels.js?v=0.10.107',
  './win-messages.js?v=0.10.107',
  './daily-journey.js?v=0.10.107',
  './club-credits.js?v=0.10.107',
  './game-prepare.js?v=0.10.107','./just-play-access.js?v=0.10.107',
  './game.js?v=0.10.107',
  './pipe-shift.css?v=0.9.92',
  './vault-reward.css?v=0.10.107',
  './dot-daily.css?v=0.9.25',
  './home-roadmap.css?v=0.10.107',
  './word-rescue.css?v=0.10.107',
  './word-rescue-lexicon.js?v=0.10.107',
  './word-rescue-engine.js?v=0.10.107',
  './word-rescue.js?v=0.10.107',
  './grid-zero.css?v=0.10.107',
  './grid-zero-engine.js?v=0.10.107',
  './zero-campaign-rules.js?v=0.10.107',
  './zero-down-levels.js?v=0.10.107',
  './zero-down-daily-rules.js?v=0.10.107',
  './zero-down-daily.js?v=0.10.107',
  './grid-zero.js?v=0.10.107',
  './words-down-engine.js?v=0.10.107','./words-down.js?v=0.10.107','./words-down.css?v=0.10.107','./edge-navigation.js?v=0.10.107',
  './blocks-out-engine.js?v=0.10.107',
  './blocks-out-daily-rules.js?v=0.10.107',
  './blocks-out-daily-bank.js?v=0.10.107',
  './blocks-out-daily.js?v=0.10.107',
  './blocks-out.js?v=0.10.107',
  './blocks-out.css?v=0.10.107',
  './vault-reward.js?v=0.10.107',
  './pipe-engine.js?v=0.10.107',
  './pipe-shift.js?v=0.10.107',
  './stats-utils.js?v=0.10.107',
  './ranked.js?v=0.10.107',
  './backend-config.js?v=0.10.107',
  './manifest.webmanifest',
  './icons/griddi-concept2-share.png','./icons/griddi-concept2-colour.svg','./icons/griddi-192.png','./icons/griddi-512.png','./icons/griddi-touch.png','./icons/griddi-mark.svg','./icons/griddi-concept2-mint.svg','./icons/griddi-icon.svg'
];
const VERSION=CACHE.split('-v')[1];
const DOCUMENTS=['./','./my-griddi.html','./arcade.html','./starting-grid.html','./towers.html','./challenge-friends.html','./grid-flip-prototype.html'];
const scopeURL=()=>new URL(self.registration.scope);
// Directory and index.html are aliases of one document, including release-test query strings.
function documentKey(u){
  const scope=scopeURL();
  if(u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return null;
  const name=u.pathname.slice(scope.pathname.length);
  if(name!==''&&name!=='index.html'&&!DOCUMENTS.includes('./'+name))return null;
  if(u.search&&!(name==='starting-grid.html'&&u.search==='?from=practice')&&(!/^\?v=\d+\.\d+\.\d+$/.test(u.search)||name==='my-griddi.html'))return null;
  return new URL(name===''||name==='index.html'?'./':'./'+name,scope).href;
}
function releaseURL(key){
  const u=new URL(key);u.searchParams.set('v',VERSION);return u.href;
}
async function documentVersion(response){
  if(!response.ok)return null;
  const html=await response.clone().text();
  return html.match(/account-beta-config\.js\?v=(\d+\.\d+\.\d+)/)?.[1]||null;
}
function newer(version){
  if(!version)return false;
  const a=version.split('.').map(Number),b=VERSION.split('.').map(Number);
  for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]>b[i];
  return false;
}
async function install(){
  const cache=await caches.open(CACHE);
  await Promise.all(DOCUMENTS.map(async path=>{
    const key=new URL(path,scopeURL()).href,response=await fetch(releaseURL(key),{cache:'no-store'});
    if(await documentVersion(response)!==VERSION)throw Error('Griddi release not yet consistent');
    await cache.put(key,response);
  }));
  await cache.addAll([...new Set(APP_FILES)].map(path=>new Request(new URL(path,scopeURL()).href,{cache:'reload'})));
  await self.skipWaiting();
}
self.addEventListener('install',event=>event.waitUntil(install()));
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(names=>Promise.all(names.filter(n=>n!==CACHE).map(n=>caches.delete(n))))
    .then(()=>self.clients.claim()));
});
self.addEventListener('message',event=>{if(event.data?.action==='griddi-version')event.ports?.[0]?.postMessage({version:CACHE.split('-v')[1]});});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const u=new URL(event.request.url);
  if(u.origin!==self.location.origin||!u.pathname.startsWith(new URL(self.registration.scope).pathname))return;
  // OAuth callbacks are never stored or served from cache.
  if(u.pathname.endsWith('/my-griddi.html')&&u.search){event.respondWith(fetch(event.request,{cache:'no-store'}));return;}
  const key=event.request.mode==='navigate'?documentKey(u):null;
  if(key){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      try{
        const response=await fetch(releaseURL(key),{cache:'no-store'});
        const version=await documentVersion(response);
        if(version===VERSION){await cache.put(key,response.clone());return response;}
        // A newer release may be served while this worker is being replaced.
        // Never replace this worker's offline document with a different release.
        if(newer(version))return response;
      }catch(_){}
      return (await cache.match(key))||Response.error();
    })());
    return;
  }
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const response=await fetch(event.request);
      if(response.ok)cache.put(event.request,response.clone());
      return response;
    }catch(_){return (await cache.match(event.request))||Response.error();}
  })());
});
