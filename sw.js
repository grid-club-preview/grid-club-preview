/* Griddi v0.10.13 · shared Daily Challenge results */
const CACHE='gridclub-pwa-v0.10.13';
const APP_FILES=[
  './','./index.html','./my-griddi.html','./account-beta.css?v=0.10.13',
  './backend-config.js?v=0.10.13','./account-beta-config.js?v=0.10.13','./player-storage.js?v=0.10.13','./preview-migration.js?v=0.10.13','./accounts-credits.js?v=0.10.13','./account-beta-core.js?v=0.10.13','./account-beta-runtime.js?v=0.10.13',
  './starting-grid.html','./starting-grid.css?v=0.10.13','./starting-grid-engine.js?v=0.10.13','./starting-grid.js?v=0.10.13',
  './puzzle.js?v=0.10.13',
  './levels.js?v=0.10.13',
  './win-messages.js?v=0.10.13',
  './daily-journey.js?v=0.10.13',
  './club-credits.js?v=0.10.13',
  './game-prepare.js?v=0.10.13',
  './game.js?v=0.10.13',
  './pipe-shift.css?v=0.9.92',
  './vault-reward.css?v=0.10.13',
  './dot-daily.css?v=0.9.25',
  './home-roadmap.css?v=0.9.26',
  './word-rescue.css?v=0.10.13',
  './word-rescue-lexicon.js?v=0.10.13',
  './word-rescue-engine.js?v=0.10.13',
  './word-rescue.js?v=0.10.13',
  './grid-zero.css?v=0.10.13',
  './grid-zero-engine.js?v=0.10.13',
  './zero-campaign-rules.js?v=0.10.13',
  './zero-down-levels.js?v=0.10.13',
  './zero-down-daily-rules.js?v=0.10.13',
  './zero-down-daily.js?v=0.10.13',
  './grid-zero.js?v=0.10.13',
  './edge-navigation.js?v=0.10.13',
  './blocks-out-engine.js?v=0.10.13',
  './blocks-out.js?v=0.10.13',
  './blocks-out.css?v=0.9.109',
  './vault-reward.js?v=0.10.13',
  './pipe-engine.js?v=0.10.13',
  './pipe-shift.js?v=0.10.13',
  './stats-utils.js?v=0.10.13',
  './ranked.js?v=0.10.13',
  './backend-config.js?v=0.10.13',
  './manifest.webmanifest',
  './icons/griddi-192.png','./icons/griddi-512.png','./icons/griddi-touch.png','./icons/griddi-mark.svg','./icons/griddi-concept2-mint.svg','./icons/griddi-icon.svg'
];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(c=>c.addAll([...new Set(APP_FILES)])).then(()=>self.skipWaiting()));
});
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
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const response=await fetch(event.request);
      if(response.ok)cache.put(event.request,response.clone());
      return response;
    }catch(_){return (await cache.match(event.request))||Response.error();}
  })());
});
