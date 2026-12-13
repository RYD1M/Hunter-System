// ════════════════════════════════════════════════════════
//  SYNC (v14): phone ⇄ PC through a private GitHub Gist.
//  Every hs: key carries a "last changed" time; on sync the newer copy wins,
//  except history, daily logs and day boards, which are merged so nothing
//  done on either device is lost. Token + sync state live under hsync: keys,
//  which are never exported in backups.
// ════════════════════════════════════════════════════════
(()=>{
const API='https://api.github.com',FILE='hunter-sync.json';
const L={get:k=>{try{return localStorage.getItem(k);}catch{return null;}},
         set:(k,v)=>{try{localStorage.setItem(k,v);}catch{}},
         del:k=>{try{localStorage.removeItem(k);}catch{}}};
const token=()=>L.get('hsync:token')||'';
const SKIP=k=>k.startsWith('hs:_')||k==='hs:lastExport'||k==='hs:backupSnooze';
const synced=k=>k.startsWith('hs:')&&!SKIP(k);
const getMt=()=>{try{return JSON.parse(L.get('hsync:mt')||'{}')||{};}catch{return{};}};
const setMt=m=>L.set('hsync:mt',JSON.stringify(m));
const pj=v=>{try{return JSON.parse(v);}catch{return null;}};
// Fingerprint of every value as of the last successful sync. It tells "only I changed this"
// apart from "both devices changed this", so undo and deletes are not undone by the cloud copy.
const hash=v=>{let h=5381;for(let i=0;i<v.length;i++)h=((h*33)^v.charCodeAt(i))>>>0;return v.length+'.'+h.toString(36);};
const getBase=()=>pj(L.get('hsync:base')||'{}')||{};
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');

let booted=false,busy=false,again=false,pushT=null,state='idle',lastErr='';

// ── change tracking (called from _s/_ss) ──
window.hsTouch=k=>{
  if(!synced(k))return;
  const m=getMt();m[k]=Date.now();setMt(m);
  if(token()&&booted){clearTimeout(pushT);pushT=setTimeout(()=>syncNow('change'),3000);}
};

// ── merging ──
function mergeHist(older,newer){
  const map=new Map();(Array.isArray(older)?older:[]).forEach(h=>h&&h.date&&map.set(h.date,h));
  (Array.isArray(newer)?newer:[]).forEach(h=>{
    if(!h||!h.date)return;
    const o=map.get(h.date);
    // A day you saved yourself beats one rebuilt automatically; between two rebuilt ones, keep the fuller.
    if(o&&h.autoRecovered&&(!o.autoRecovered||(o.done||0)>(h.done||0)))return;
    map.set(h.date,h);
  });
  return [...map.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
function mergeNlog(older,newer){
  const out=Array.isArray(newer)?newer.slice():[],have=new Set(out.map(n=>n.t+'|'+n.text));
  (Array.isArray(older)?older:[]).forEach(n=>{if(!have.has(n.t+'|'+n.text)){out.push(n);have.add(n.t+'|'+n.text);}});
  return out.sort((a,b)=>String(a.t||'').localeCompare(String(b.t||'')));
}
// A day's board: keep the newer device's ticks (including un-ticks), add ticks and
// "today only" tasks that exist only on the older device, re-numbering extra-task ticks.
function mergeDay(older,newer){
  if(!older||!older.checks)return newer;if(!newer||!newer.checks)return older;
  const r=JSON.parse(JSON.stringify(newer));r.extras=r.extras||[];
  Object.keys(older.checks).forEach(k=>{if(!k.includes(':e:')&&!(k in r.checks))r.checks[k]=older.checks[k];});
  const key=e=>e.subjectId+'|'+e.text,pos={};
  (older.extras||[]).forEach(e=>{
    const oi=pos[e.subjectId]=(pos[e.subjectId]??-1)+1,was=!!older.checks[e.subjectId+':e:'+oi];
    const mine=r.extras.filter(z=>z.subjectId===e.subjectId);
    let ni=mine.findIndex(z=>key(z)===key(e));
    if(ni<0){ni=mine.length;r.extras.push(e);}
    const ck=e.subjectId+':e:'+ni;if(was&&!(ck in r.checks))r.checks[ck]=true;
  });
  return r;
}
// Streak and last-active day belong together, so settle them together, using the merged history
// as a floor. A device that was offline must not zero a streak the other one kept alive.
function settleStreak(out,lData,rData){
  if(lData['hs:streak']===rData['hs:streak']&&lData['hs:last']===rData['hs:last'])return;
  const side=d=>({last:d['hs:last']||'',n:+d['hs:streak']||0}),a=side(lData),b=side(rData);
  const last=a.last>b.last?a.last:b.last;if(!last)return;
  const back=ds=>{const d=new Date(ds+'T12:00:00');d.setDate(d.getDate()-1);return ymd(d);};
  let n=Math.max(a.last===last?a.n:0,b.last===last?b.n:0);
  const act=new Set((pj(out['hs:hist']||'[]')||[]).filter(h=>h&&h.done>0).map(h=>h.date));
  act.add(last);let run=0;for(let d=last;act.has(d);d=back(d))run++;
  n=Math.max(n,run);
  if(last<back(ymd(new Date())))n=0;
  out['hs:last']=last;out['hs:streak']=String(n);
}
function mergeAll(lData,lMt,rData,rMt,base){
  const out={},mt={},keys=new Set([...Object.keys(lData),...Object.keys(rData)]);
  const cutoff=(()=>{const d=new Date();d.setDate(d.getDate()-4);return ymd(d);})();
  keys.forEach(k=>{
    const m=k.match(/^hs:(d|tp):(\d{4}-\d{2}-\d{2})$/);if(m&&m[2]<cutoff)return; // old scratch days
    const lv=lData[k],rv=rData[k],lt=lMt[k]||0,rt=rMt[k]||0;
    if(lv===undefined){out[k]=rv;mt[k]=rt;return;}
    if(rv===undefined||lv===rv){out[k]=lv;mt[k]=Math.max(lt,rt);return;}
    if(hash(rv)===base[k]){out[k]=lv;mt[k]=Math.max(lt,rt);return;}          // only this device changed it
    if(hash(lv)===base[k]&&rt>=lt){out[k]=rv;mt[k]=rt;return;}                // only the other device changed it
    const localNewer=lt>rt,newer=localNewer?lv:rv,older=localNewer?rv:lv;
    let v=newer;
    try{
      if(k==='hs:hist')v=JSON.stringify(mergeHist(pj(older),pj(newer)));
      else if(k.startsWith('hs:nlog:'))v=JSON.stringify(mergeNlog(pj(older),pj(newer)));
      else if(k.startsWith('hs:d:'))v=JSON.stringify(mergeDay(pj(older),pj(newer)));
    }catch{v=newer;}
    out[k]=v;mt[k]=Math.max(lt,rt);
  });
  settleStreak(out,lData,rData);
  return{data:out,mt};
}

// ── GitHub ──
async function gh(path,opt={}){
  const r=await fetch(API+path,{...opt,cache:'no-store',headers:{'Accept':'application/vnd.github+json','Authorization':'Bearer '+token(),...(opt.body?{'Content-Type':'application/json'}:{})}});
  if(!r.ok){const e=new Error('GitHub answered '+r.status);e.status=r.status;throw e;}
  return r.status===204?null:r.json();
}
async function findGist(){
  for(let p=1;p<=5;p++){
    const list=await gh('/gists?per_page=100&page='+p);
    const g=list.find(g=>g.files&&g.files[FILE]);if(g)return g.id;
    if(list.length<100)break;
  }
  return '';
}
async function readGist(id){
  const g=await gh('/gists/'+id),f=g.files&&g.files[FILE];if(!f)return null;
  const txt=f.truncated?await fetch(f.raw_url,{cache:'no-store'}).then(r=>r.text()):f.content;
  return pj(txt);
}

// ── one sync round: pull, merge, write back locally, push ──
function collect(){
  const d={};try{Object.keys(localStorage).forEach(k=>{if(synced(k))d[k]=localStorage.getItem(k);});}catch{}
  return d;
}
async function syncNow(why){
  if(!token())return false;
  if(busy){again=true;return false;}
  if(!navigator.onLine){setState('offline');return false;}
  busy=true;clearTimeout(pushT);setState('syncing');
  let changed=false;
  try{
    let id=L.get('hsync:gist')||'';
    if(!id){id=await findGist();if(id)L.set('hsync:gist',id);}
    const force=L.get('hsync:force')==='1';let local=collect();
    let epoch=+L.get('hsync:epoch')||0;if(force)epoch=Date.now();
    let lMt=getMt();
    if(force){const now=Date.now();lMt={};Object.keys(local).forEach(k=>lMt[k]=now);}
    let remote=null;
    if(id&&!force){try{remote=await readGist(id);}catch(e){if(e.status===404){L.del('hsync:gist');id='';}else throw e;}}
    let data=local,mt=lMt;
    if(remote&&remote.data){
      // "Reset everything" or an import on another device starts a new epoch: drop what this
      // device still holds from before it. A device joining for the first time merges instead.
      const re=+remote.epoch||0;
      if(re>epoch&&L.get('hsync:last')){
        Object.keys(local).forEach(k=>{if((lMt[k]||0)<=re&&L.get(k)===local[k]){L.del(k);delete lMt[k];changed=true;}});
        setMt(lMt);L.del('hsync:base');local=collect();
      }
      epoch=Math.max(epoch,re);
      ({data,mt}=mergeAll(local,lMt,remote.data,remote.mt||{},getBase()));
      // write merged values here — but never over a key you changed while we were online
      Object.keys(data).forEach(k=>{
        if(data[k]===local[k])return;
        if(L.get(k)!==(local[k]===undefined?null:local[k])){again=true;return;}
        L.set(k,data[k]);changed=true;
      });
    }
    const same=remote&&JSON.stringify(remote.data)===JSON.stringify(data)&&JSON.stringify(remote.mt||{})===JSON.stringify(mt)&&(+remote.epoch||0)===epoch;
    const body=()=>JSON.stringify({files:{[FILE]:{content:JSON.stringify({v:1,app:'hunter-system',updated:new Date().toISOString(),epoch,data,mt})}}});
    if(!id){
      const g=await gh('/gists',{method:'POST',body:JSON.stringify({description:'Hunter System sync (private). Edited by the app, not by hand.',public:false,files:JSON.parse(body()).files})});
      L.set('hsync:gist',g.id);
    }else if(!same)await gh('/gists/'+id,{method:'PATCH',body:body()});
    const cur=getMt();Object.keys(mt).forEach(k=>{if(!(cur[k]>mt[k]))cur[k]=mt[k];});setMt(cur);
    const nb={};Object.keys(data).forEach(k=>nb[k]=hash(data[k]));L.set('hsync:base',JSON.stringify(nb));
    L.set('hsync:epoch',String(epoch));
    L.del('hsync:force');L.set('hsync:last',String(Date.now()));lastErr='';setState('ok');
  }catch(e){
    lastErr=e.status===401?'Token rejected. It may have expired; paste a new one.':e.status===403?'GitHub refused (token needs the "gist" permission, or the rate limit was hit).':(e.message||'Network error');
    setState('error');
  }finally{
    busy=false;
    if(changed&&booted)refreshUI();
    if(again){again=false;setTimeout(()=>syncNow('again'),1500);}
  }
  return changed;
}
window.hsSyncNow=syncNow;

// ── start-up: give the first pull up to 4 s, then open the app either way ──
window.hsBoot=run=>{
  let done=false;
  const go=()=>{if(done)return;done=true;run();booted=true;setState(state);if(token())setTimeout(()=>syncNow('after-boot'),1200);};
  if(!token()||!navigator.onLine){go();return;}
  const t=setTimeout(go,4000);
  syncNow('boot').finally(()=>{clearTimeout(t);go();});
};

document.addEventListener('visibilitychange',()=>{
  if(!token()||!booted)return;
  if(document.hidden){if(pushT){clearTimeout(pushT);syncNow('hide');}}
  else if(Date.now()-(+L.get('hsync:last')||0)>20000)syncNow('show');
});
addEventListener('online',()=>{if(token()&&booted)syncNow('online');});
setInterval(()=>{if(token()&&booted&&!document.hidden)syncNow('timer');},180000);

// ── UI ──
function refreshUI(){
  try{
    window.updatePrayerTasks&&updatePrayerTasks();
    renderCD();renderCard();renderBoard();renderTmr();renderSealed();renderBadHabits();renderBackupNudge();window.renderPrayerStrip&&renderPrayerStrip();
    const a=document.querySelector('.panel.active'),id=a?a.id.replace('panel-',''):'';
    const typing=a&&a.contains(document.activeElement)&&/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if(typing)return;
    if(id==='history')renderHistory();
    else if(id==='stats')renderStats();
    else if(id==='settings'){loadCfgForm();renderSList();renderDeadlines();renderBadHabitSettings();window.renderPrayerSettings&&renderPrayerSettings();window.renderRemindSettings&&renderRemindSettings();}
    else if(id==='dreams')renderDreams();
    else if(id==='roadmap')renderRoadmap();
  }catch(e){}
}
const ago=ts=>{if(!ts)return 'never';const s=Math.round((Date.now()-ts)/1000);return s<60?'just now':s<3600?Math.round(s/60)+' min ago':new Date(ts).toLocaleString();};
function setState(st){
  state=st;
  const bar=document.querySelector('.sysbar span');
  if(bar){
    const t=!token()?'System online':st==='syncing'?'Syncing':st==='error'?'Sync error':st==='offline'?'Offline · will sync':'Synced';
    bar.innerHTML='<i></i>'+t;bar.title=st==='error'?lastErr:'';
    bar.style.color=st==='error'?'#F87171':'';
  }
  const card=document.getElementById('panel-settings');
  if(card&&card.classList.contains('active'))renderSyncCard();
}
window.renderSyncCard=function(){
  const el=document.getElementById('sync-body');if(!el)return;
  const esc=v=>String(v||'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  if(!token()){
    el.innerHTML='<div class="sync-st">Keep the same data on your phone and PC. It is stored in a private GitHub Gist under your own GitHub account; nothing goes anywhere else.</div>'
      +'<ol class="sync-steps"><li>Open <a href="https://github.com/settings/tokens/new?scopes=gist&description=Hunter%20System%20sync" target="_blank" rel="noopener">GitHub: new token</a> (sign in if asked). Leave only <b>gist</b> ticked, pick an expiration, then press <b>Generate token</b>.</li>'
      +'<li>Copy the token and paste it below. Do the same on your other device with the <b>same token</b>.</li>'
      +'<li>Connect this device first, the one with your real data.</li></ol>'
      +'<div class="sync-row"><input type="password" class="inf" id="sync-tok" placeholder="Paste GitHub token (ghp_...)" autocomplete="off" spellcheck="false"><button class="btn bp" id="sync-go">Connect</button></div>'
      +'<div class="sync-st" id="sync-msg"></div>';
    const go=async()=>{
      const v=document.getElementById('sync-tok').value.trim(),msg=document.getElementById('sync-msg');
      if(!v){document.getElementById('sync-tok').focus();return;}
      msg.textContent='Checking token...';
      L.set('hsync:token',v);
      try{
        const u=await gh('/user');L.set('hsync:login',u.login||'');
        const id=await findGist();
        if(id){
          L.set('hsync:gist',id);
          // Joining an existing sync: the cloud copy wins for settings and lists; history,
          // logs and today's board are merged, so this device's work is kept too.
          setMt({});
        }
        // a reset or import done before connecting must not wipe the cloud copy
        ['hsync:force','hsync:base','hsync:epoch','hsync:last'].forEach(L.del);
        await syncNow('connect');
        if(state==='error')throw Object.assign(new Error(lastErr),{msg:lastErr});
        sysAlert(id?'Connected. Data from your other device was merged in.':'Connected. This device is now the sync copy; connect your other device next.');
        renderSyncCard();
      }catch(e){
        ['hsync:token','hsync:gist','hsync:login'].forEach(L.del);
        setState('idle'); // re-renders the card, so show the error after
        const m2=document.getElementById('sync-msg');
        if(m2)m2.innerHTML='<span class="err">'+esc(e.msg||(e.status===401?'GitHub did not accept that token.':'Could not reach GitHub. Check your connection.'))+'</span>';
      }
    };
    document.getElementById('sync-go').onclick=go;
    document.getElementById('sync-tok').onkeydown=e=>{if(e.key==='Enter')go();};
    return;
  }
  const id=L.get('hsync:gist')||'',last=+L.get('hsync:last')||0;
  el.innerHTML='<div class="sync-st">Connected as <b>'+esc(L.get('hsync:login')||'GitHub user')+'</b> · last synced <b>'+ago(last)+'</b>'
    +(state==='syncing'?' · syncing...':'')+(state==='error'?'<br><span class="err">'+esc(lastErr)+'</span>':'')
    +'<br>Syncs when the app opens, a few seconds after each change, when you come back to it, and every 3 minutes.</div>'
    +'<div class="sync-row"><button class="btn bp" id="sync-now">Sync now</button>'
    +(id?'<a class="btn" style="text-decoration:none" href="https://gist.github.com/'+esc(id)+'" target="_blank" rel="noopener">View cloud copy</a>':'')
    +'<button class="btn br" id="sync-off">Disconnect this device</button></div>';
  document.getElementById('sync-now').onclick=()=>syncNow('button');
  document.getElementById('sync-off').onclick=async()=>{
    if(!(await sysConfirm('Stop syncing on this device? Your data stays here and in the cloud copy; this device just stops updating it.')))return;
    ['hsync:token','hsync:gist','hsync:login','hsync:last','hsync:force','hsync:base','hsync:epoch'].forEach(L.del);
    setState('idle');renderSyncCard();
  };
};
})();
