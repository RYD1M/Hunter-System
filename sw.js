// Hunter System service worker: works offline, updates in the background.
// When app files change, bump VERSION here and the ?v= numbers in index.html.
const VERSION='hunter-v18.1.2';
const SHELL=['./','index.html','css/app.css','js/prayer.js','js/reminders.js','js/insights.js','js/setup.js','js/builder.js','js/sound.js','js/today.js','js/panels.js','js/theme.js','js/app.js','js/scene.js','js/fx.js','js/icons.js','js/intro.js','js/pwa.js',
  ...'tab open add focus shut warn done start clear undo del skip fail'.split(' ').map(n=>'sounds/'+n+'.wav'), // sounds too, or the app opens offline but stays silent
  ...'boot wipe pray step level rank win close bad lost'.split(' ').map(n=>'sounds/'+n+'.mp3'),
  'manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/favicon-64.png'];
const FONT_CACHE='hunter-fonts';

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(VERSION).then(c=>c.addAll(SHELL.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==VERSION&&k!==FONT_CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET')return;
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
  // App files: network first, saved copy when offline. "no-cache" makes the browser ask the server
  // whether its copy is still current; GitHub Pages otherwise lets it reuse old files for 10 minutes.
  const key=u.origin+u.pathname;
  e.respondWith(fetch(e.request.url,{cache:'no-cache',credentials:'same-origin'}).then(r=>{
    if(r.ok){const copy=r.clone();e.waitUntil(caches.open(VERSION).then(c=>c.put(key,copy)));}
    return r;
  }).catch(()=>caches.match(key).then(r=>r||(e.request.mode==='navigate'?caches.match('index.html'):Response.error()))));
});
// Tapping a reminder opens (or focuses) the app.
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
    const c=list.find(w=>'focus' in w);return c?c.focus():self.clients.openWindow('./');
  }));
});
