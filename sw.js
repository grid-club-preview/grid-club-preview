/* Griddi v0.10.11 · single-button vault progression */
const CACHE='gridclub-pwa-v0.10.11';
const APP_FILES=[
  './','./index.html','./my-griddi.html','./account-beta.css?v=0.10.11',
  './backend-config.js?v=0.10.11','./account-beta-config.js?v=0.10.11','./player-storage.js?v=0.10.11','./preview-migration.js?v=0.10.11','./accounts-credits.js?v=0.10.11','./account-beta-core.js?v=0.10.11','./account-beta-runtime.js?v=0.10.11',
  './starting-grid.html','./starting-grid.css?v=0.10.11','./starting-grid-engine.js?v=0.10.11','./starting-grid.js?v=0.10.11',
  './puzzle.js?v=0.10.11',
  './levels.js?v=0.10.11',
  './win-messages.js?v=0.10.11',
  './daily-journey.js?v=0.10.11',
  './club-credits.js?v=0.10.11',
  './game-prepare.js?v=0.10.11',
  './game.js?v=0.10.11',
  './pipe-shift.css?v=0.9.92',
  './vault-reward.css?v=0.10.11',
  './dot-daily.css?v=0.9.25',
  './home-roadmap.css?v=0.9.26',
  './word-rescue.css?v=0.10.11',
  './word-rescue-lexicon.js?v=0.10.11',
  './word-rescue-engine.js?v=0.10.11',
  './word-rescue.js?v=0.10.11',
  './grid-zero.css?v=0.9.106',
  './grid-zero-engine.js?v=0.10.11',
  './zero-campaign-rules.js?v=0.10.11',
  './zero-down-levels.js?v=0.10.11',
  './zero-down-daily-rules.js?v=0.10.11',
  './zero-down-daily.js?v=0.10.11',
  './grid-zero.js?v=0.10.11',
  './edge-navigation.js?v=0.10.11',
  './blocks-out-engine.js?v=0.10.11',
  './blocks-out.js?v=0.10.11',
  './blocks-out.css?v=0.9.109',
  './vault-reward.js?v=0.10.11',
  './pipe-engine.js?v=0.10.11',
  './pipe-shift.js?v=0.10.11',
  './stats-utils.js?v=0.10.11',
  './ranked.js?v=0.10.11',
  './backend-config.js?v=0.10.11',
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
