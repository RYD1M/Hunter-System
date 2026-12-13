// Hunter System service worker: works offline, updates in the background.
// Bump VERSION whenever app files change so phones pick up the new version.
const VERSION='hunter-v15.2.0';
const SHELL=['./','index.html','css/app.css','js/sync.js','js/prayer.js','js/reminders.js','js/insights.js','js/setup.js','js/app.js','js/fx.js','js/icons.js','js/intro.js','js/pwa.js',
  'manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/favicon-64.png'];
const FONT_CACHE='hunter-fonts';

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(VERSION).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==VERSION&&k!==FONT_CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET')return;
  // Sync traffic always goes to the network.
  if(u.hostname==='api.github.com'||u.hostname.endsWith('githubusercontent.com'))return;
  // Fonts: use the saved copy, refresh it in the background.
  if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){
    e.respondWith(caches.open(FONT_CACHE).then(async c=>{
      const hit=await c.match(e.request);
      const net=fetch(e.request).then(r=>{if(r.ok||r.type==='opaque')c.put(e.request,r.clone());return r;}).catch(()=>hit);
      return hit||net;
    }));
    return;
  }
  if(u.origin!==location.origin)return;
  // App files: network first (so updates show up), saved copy when offline.
  e.respondWith(fetch(e.request).then(r=>{
    if(r.ok){const copy=r.clone();caches.open(VERSION).then(c=>c.put(e.request,copy));}
    return r;
  }).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))));
});
// Tapping a reminder opens (or focuses) the app.
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
    const c=list.find(w=>'focus' in w);return c?c.focus():self.clients.openWindow('./');
  }));
});
