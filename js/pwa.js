// ════════════════════════════════════════════════════════
//  INSTALLABLE APP — registers the service worker (offline + notifications)
//  and offers "Install" where the browser supports it.
// ════════════════════════════════════════════════════════
(()=>{
if(!('serviceWorker' in navigator)||!/^https?:$/.test(location.protocol))return; // not when opened as a file
let deferred=null;
navigator.serviceWorker.register('sw.js').then(reg=>{
  // A new version was downloaded in the background: offer a reload.
  reg.addEventListener('updatefound',()=>{
    const w=reg.installing;if(!w)return;
    w.addEventListener('statechange',()=>{
      if(w.state==='installed'&&navigator.serviceWorker.controller){
        const t=document.createElement('div');t.className='sys-toast has-undo';
        t.innerHTML='<span>A new version is ready.</span><button class="undo">RELOAD</button>';
        t.querySelector('button').onclick=()=>location.reload();
        document.body.appendChild(t);requestAnimationFrame(()=>t.classList.add('on'));
      }
    });
  });
  setInterval(()=>reg.update().catch(()=>{}),60*60*1000);
}).catch(()=>{});

addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;showInstall();});
addEventListener('appinstalled',()=>{deferred=null;showInstall();});
function showInstall(){
  const el=document.getElementById('install-slot');if(!el)return;
  if(!deferred){el.innerHTML='';return;}
  el.innerHTML='<div class="sync-row" style="margin-top:10px"><button class="btn bp" id="inst-btn">Install as an app</button><span class="pt-note">Adds Hunter System to your home screen / Start menu.</span></div>';
  document.getElementById('inst-btn').onclick=async()=>{deferred.prompt();try{await deferred.userChoice;}catch{}deferred=null;showInstall();};
}
window.showInstall=showInstall;
})();
