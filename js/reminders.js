// ════════════════════════════════════════════════════════
//  REMINDERS — prayer alerts, "close your day", and a nudge when a Critical
//  subject is still untouched. Notifications fire while the app is open or
//  in the background. For alarms that work even when the app is closed, the
//  calendar export adds them to your phone's calendar.
// ════════════════════════════════════════════════════════
(()=>{
const DEF={prayers:true,before:10,closeOn:true,closeAt:'22:30',nudgeOn:true,nudgeAt:'18:00'};
const getR=()=>({...DEF,..._g('hs:remind',{})});
const setR=v=>_s('hs:remind',v);
const firedKey=()=>'hsr:fired:'+TODAY; // device-only (not synced, not exported)
const fired=()=>{try{return JSON.parse(localStorage.getItem(firedKey())||'[]');}catch{return[];}};
const markFired=id=>{try{const f=fired();f.push(id);localStorage.setItem(firedKey(),JSON.stringify(f));}catch{}};
const at=(hhmm)=>{const[h,m]=String(hhmm||'').split(':').map(Number);const d=new Date(TODAY+'T00:00:00');d.setHours(h||0,m||0,0,0);return d;};
const canNotify=()=>'Notification' in window;

async function notify(title,body,tag){
  let shown=false;
  if(canNotify()&&Notification.permission==='granted'){
    try{
      const reg=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration();
      if(reg){await reg.showNotification(title,{body,tag,icon:'icons/icon-192.png',badge:'icons/icon-192.png',renotify:true});shown=true;}
      else{new Notification(title,{body,tag,icon:'icons/icon-192.png'});shown=true;}
    }catch{}
  }
  if(!document.hidden||!shown)sysAlert(title+' · '+body);
}
window.hsNotify=notify;

function todaysEvents(){
  const r=getR(),ev=[];
  const pc=window.getPrayerCfg&&getPrayerCfg();
  if(r.prayers&&pc&&pc.enabled&&window.prayersFor){
    prayersFor(new Date(TODAY+'T12:00:00')).forEach(p=>{
      ev.push({id:'p-'+p.key,when:new Date(p.at.getTime()-r.before*60000),title:p.label+(r.before?' in '+r.before+' min':' now'),body:p.label+' at '+p.text});
    });
  }
  if(r.closeOn)ev.push({id:'close',when:at(r.closeAt),title:'Close your day',dyn:()=>{
    if(getHist().some(h=>h.date===TODAY))return null; // already saved
    const s=stats();return s.done+'/'+s.tot+' quests done. Write your log and press Save & close day.';}});
  if(r.nudgeOn)ev.push({id:'nudge',when:at(r.nudgeAt),title:'Critical quests waiting',dyn:()=>{
    const d=getDD(),left=getSubjs().filter(s=>s.active&&s.priority==='CRITICAL').filter(s=>{
      const n=(s.tasks||[]).length;let done=0;for(let i=0;i<n;i++)if(d.checks[s.id+':r:'+i])done++;return n>0&&done===0;});
    return left.length?'Still untouched today: '+left.map(s=>s.name).join(', '):null;}});
  return ev;
}
function tick(){
  const now=Date.now(),f=fired();
  todaysEvents().forEach(e=>{
    const t=e.when.getTime();
    if(f.includes(e.id)||now<t||now-t>10*60000)return; // only within 10 minutes of the time
    markFired(e.id);
    const body=e.dyn?e.dyn():e.body;if(body)notify(e.title,body,'hs-'+e.id);
  });
}

// ── calendar export (.ics) — reliable alarms even when the app is closed ──
function icsDate(d){return d.getUTCFullYear()+String(d.getUTCMonth()+1).padStart(2,'0')+String(d.getUTCDate()).padStart(2,'0')+'T'
  +String(d.getUTCHours()).padStart(2,'0')+String(d.getUTCMinutes()).padStart(2,'0')+'00Z';}
const esc=s=>String(s).replace(/[\\;,]/g,m=>'\\'+m).replace(/\n/g,'\\n');
function exportCalendar(days){
  const r=getR(),pc=window.getPrayerCfg&&getPrayerCfg(),L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Hunter System//Reminders//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Hunter System'];
  const stamp=icsDate(new Date());let n=0;
  if(pc&&pc.enabled){
    for(let i=0;i<days;i++){
      const day=new Date(TODAY+'T12:00:00');day.setDate(day.getDate()+i);
      prayersFor(day).forEach(p=>{
        const end=new Date(p.at.getTime()+15*60000);
        L.push('BEGIN:VEVENT','UID:hs-'+localDateStr(day)+'-'+p.key+'@hunter-system','DTSTAMP:'+stamp,'DTSTART:'+icsDate(p.at),'DTEND:'+icsDate(end),
          'SUMMARY:'+esc(p.label+' prayer'),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+esc(p.label+' at '+p.text),'TRIGGER:-PT'+(r.before||0)+'M','END:VALARM','END:VEVENT');n++;
      });
    }
  }
  if(r.closeOn){
    const d=at(r.closeAt),loc=d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')+'T'+String(d.getHours()).padStart(2,'0')+String(d.getMinutes()).padStart(2,'0')+'00';
    L.push('BEGIN:VEVENT','UID:hs-close-day@hunter-system','DTSTAMP:'+stamp,'DTSTART:'+loc,'DURATION:PT10M','RRULE:FREQ=DAILY','SUMMARY:Close your day (Hunter System)',
      'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Write your log and save the day','TRIGGER:PT0M','END:VALARM','END:VEVENT');n++;
  }
  L.push('END:VCALENDAR');
  if(!n){sysAlert('Nothing to export: turn on prayer times or the close-day reminder first.');return;}
  const blob=new Blob([L.join('\r\n')+'\r\n'],{type:'text/calendar'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='hunter-reminders-'+TODAY+'.ics';document.body.appendChild(a);a.click();
  setTimeout(()=>{a.remove();URL.revokeObjectURL(url);},1000);
}

// ── Settings card ──
window.renderRemindSettings=function(){
  const el=document.getElementById('remind-body');if(!el)return;
  const r=getR(),perm=canNotify()?Notification.permission:'unsupported';
  const permTxt=perm==='granted'?'<span style="color:var(--green)">Notifications are on for this device.</span>'
    :perm==='denied'?'<span class="err">Notifications are blocked. Allow them for this site in your browser settings.</span>'
    :perm==='unsupported'?'<span class="err">This browser cannot show notifications. Use the calendar export below.</span>'
    :'Notifications are not turned on for this device yet.';
  el.innerHTML='<div class="sync-st">'+permTxt+'</div>'
    +(perm==='default'?'<button class="btn bp" id="rm-perm" style="margin-bottom:12px">Turn on notifications</button>':'')
    +'<label class="pt-tog"><input type="checkbox" id="rm-p"'+(r.prayers?' checked':'')+'> Prayer reminders, <input class="inf rm-min" type="number" id="rm-before" min="0" max="60" value="'+(+r.before)+'"> minutes before</label>'
    +'<label class="pt-tog"><input type="checkbox" id="rm-c"'+(r.closeOn?' checked':'')+'> "Close your day" at <input class="inf rm-time" type="time" id="rm-cat" value="'+x(r.closeAt)+'"></label>'
    +'<label class="pt-tog"><input type="checkbox" id="rm-n"'+(r.nudgeOn?' checked':'')+'> If a Critical subject is untouched, remind me at <input class="inf rm-time" type="time" id="rm-nat" value="'+x(r.nudgeAt)+'"></label>'
    +'<div class="sync-row" style="margin-top:6px"><button class="btn bp" id="rm-save">Save reminders</button><button class="btn" id="rm-test">Send a test</button></div>'
    +'<div class="sync-st" style="margin-top:16px;padding-top:12px;border-top:1px solid var(--border)"><b>Alarms when the app is closed:</b> phones stop web apps in the background, so these reminders only fire while the app is open or recently used. '
    +'For alarms you can rely on, add them to your calendar: the file has the next 30 days of prayer times plus the daily close-day reminder. '
    +'On a phone, import it through Google Calendar on the web (Settings, Import) or open it with your calendar app.</div>'
    +'<button class="btn" id="rm-ics">Download calendar file (.ics)</button>';
  const $=id=>document.getElementById(id);
  if($('rm-perm'))$('rm-perm').onclick=async()=>{try{await Notification.requestPermission();}catch{}renderRemindSettings();};
  $('rm-save').onclick=()=>{
    const b=parseInt($('rm-before').value,10);
    setR({prayers:$('rm-p').checked,before:isNaN(b)?10:Math.max(0,Math.min(60,b)),closeOn:$('rm-c').checked,closeAt:$('rm-cat').value||DEF.closeAt,nudgeOn:$('rm-n').checked,nudgeAt:$('rm-nat').value||DEF.nudgeAt});
    sysAlert('Reminders saved.');renderRemindSettings();
  };
  $('rm-test').onclick=()=>notify('Hunter System','Test reminder. If you can read this, reminders work on this device.','hs-test');
  $('rm-ics').onclick=()=>exportCalendar(30);
};

(window.HS_HOOKS=window.HS_HOOKS||[]).push(()=>{
  try{Object.keys(localStorage).forEach(k=>{if(k.startsWith('hsr:fired:')&&k!==firedKey())localStorage.removeItem(k);});}catch{}
  tick();setInterval(tick,20000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick();});
});
})();
