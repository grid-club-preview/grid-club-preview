/* Griddi v0.9.119 · Starting Grid garage and circuit previews */
const CACHE='gridclub-pwa-v0.9.119';
const APP_FILES=[
  './','./index.html',
  './starting-grid.html','./starting-grid.css?v=0.9.119','./starting-grid-engine.js?v=0.9.116','./starting-grid.js?v=0.9.119',
  './puzzle.js?v=0.9.66',
  './levels.js?v=0.9.84',
  './win-messages.js?v=0.9.105',
  './daily-journey.js?v=0.9.92',
  './club-credits.js?v=0.9.114',
  './game-prepare.js?v=0.9.92',
  './game.js?v=0.9.106',
  './pipe-shift.css?v=0.9.92',
  './vault-reward.css?v=0.9.25',
  './dot-daily.css?v=0.9.25',
  './home-roadmap.css?v=0.9.26',
  './word-rescue.css?v=0.9.108',
  './word-rescue-lexicon.js?v=0.9.30',
  './word-rescue-engine.js?v=0.9.72',
  './word-rescue.js?v=0.9.108',
  './grid-zero.css?v=0.9.106',
  './grid-zero-engine.js?v=0.9.82',
  './zero-down-levels.js?v=0.9.92',
  './zero-down-daily-rules.js?v=0.9.88',
  './zero-down-daily.js?v=0.9.92',
  './grid-zero.js?v=0.9.97',
  './edge-navigation.js?v=0.9.102',
  './blocks-out-engine.js?v=0.9.117',
  './blocks-out.js?v=0.9.111',
  './blocks-out.css?v=0.9.109',
  './vault-reward.js?v=0.9.25',
  './pipe-engine.js?v=0.9.33',
  './pipe-shift.js?v=0.9.98',
  './stats-utils.js?v=0.9.73',
  './ranked.js?v=0.7.0',
  './backend-config.js?v=0.7.0',
  './manifest.webmanifest',
  './icons/griddi-192.png','./icons/griddi-512.png','./icons/griddi-touch.png','./icons/griddi-mark.svg','./icons/griddi-icon.svg'
];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(c=>c.addAll(APP_FILES)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(names=>Promise.all(names.filter(n=>n!==CACHE).map(n=>caches.delete(n))))
    .then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const u=new URL(event.request.url);
  if(u.origin!==self.location.origin||!u.pathname.startsWith(new URL(self.registration.scope).pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const response=await fetch(event.request);
      if(response.ok)cache.put(event.request,response.clone());
      return response;
    }catch(_){return (await cache.match(event.request))||Response.error();}
  })());
});
