
const VERSION='bayan-v7';
const SHELL=[ './','./index.html','./search.html','./favorites.html','./assets/style.css','./assets/app.js','./data/titles.json','./offline.html','./manifest.webmanifest' ];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(VERSION).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()).catch(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET') return;
  const url=new URL(req.url);
  if(url.origin!==location.origin) return;
  if(req.mode==='navigate'){
    e.respondWith(fetch(req).then(r=>{ const cp=r.clone(); caches.open(VERSION).then(c=>c.put(req,cp)); return r; })
      .catch(()=>caches.match(req,{ignoreVary:true}).then(m=>m||caches.match(req.url,{ignoreVary:true})).then(m=>m||caches.match('./offline.html'))));
    return;
  }
  e.respondWith(caches.match(req,{ignoreVary:true}).then(m=>{
    const net=fetch(req).then(r=>{ if(r && r.status===200){ const cp=r.clone(); caches.open(VERSION).then(c=>c.put(req,cp)); } return r; }).catch(()=>m);
    return m||net;
  }));
});
