// ════════════════════════════════════════════════════════
//  PRAYER TIMES — calculated on the device for your location, every day.
//  Astronomy follows the well-known PrayTimes.org method (sun declination
//  + equation of time). Updates the Prayers subject's task texts daily and
//  shows the next prayer on the Today tab.
// ════════════════════════════════════════════════════════
(()=>{
const PT_METHODS={
  karachi:{name:'Karachi (Bangladesh, Pakistan, India)',fajr:18,isha:18},
  mwl:{name:'Muslim World League',fajr:18,isha:17},
  isna:{name:'ISNA (North America)',fajr:15,isha:15},
  egypt:{name:'Egyptian Authority',fajr:19.5,isha:17.5},
  makkah:{name:'Umm al-Qura (Makkah)',fajr:18.5,ishaMin:90}
};
const PT_CITIES={
  dhaka:['Dhaka',23.8103,90.4125],chattogram:['Chattogram',22.3569,91.7832],sylhet:['Sylhet',24.8949,91.8687],
  rajshahi:['Rajshahi',24.3745,88.6042],khulna:['Khulna',22.8456,89.5403],barishal:['Barishal',22.7010,90.3535],
  rangpur:['Rangpur',25.7439,89.2752],mymensingh:['Mymensingh',24.7471,90.4203],comilla:['Cumilla',23.4607,91.1809]
};
const NAMES=['fajr','dhuhr','asr','maghrib','isha'];
const LABEL={fajr:'Fajr',sunrise:'Sunrise',dhuhr:'Dhuhr',asr:'Asr',maghrib:'Maghrib',isha:'Isha'};
const DEF={enabled:true,city:'dhaka',lat:23.8103,lng:90.4125,method:'karachi',asr:'hanafi',offsets:{fajr:0,dhuhr:0,asr:0,maghrib:0,isha:0},subjectId:''};

// Until someone saves prayer settings, it is on only if they have a prayer subject.
const PRAY=/pray|salah|salat|namaz|namaaz/i;
const getPT=()=>{const v=_g('hs:prayer',null);return v?{...DEF,...v,offsets:{...DEF.offsets,...(v.offsets||{})}}:{...JSON.parse(JSON.stringify(DEF)),enabled:getSubjs().some(s=>PRAY.test(s.name))};};
const setPT=v=>_s('hs:prayer',v);
window.getPrayerCfg=getPT;

// ── astronomy (degrees) ──
const rad=d=>d*Math.PI/180,deg=r=>r*180/Math.PI;
const sin=d=>Math.sin(rad(d)),cos=d=>Math.cos(rad(d)),tan=d=>Math.tan(rad(d));
const asin=x=>deg(Math.asin(x)),acos=x=>deg(Math.acos(x)),atan2=(y,x)=>deg(Math.atan2(y,x)),acot=x=>deg(Math.atan(1/x));
const fixA=a=>{a=a-360*Math.floor(a/360);return a<0?a+360:a;},fixH=h=>{h=h-24*Math.floor(h/24);return h<0?h+24:h;};
function julian(y,m,d){if(m<=2){y-=1;m+=12;}const A=Math.floor(y/100),B=2-A+Math.floor(A/4);return Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+d+B-1524.5;}
function sunPos(jd){
  const D=jd-2451545,g=fixA(357.529+0.98560028*D),q=fixA(280.459+0.98564736*D);
  const L=fixA(q+1.915*sin(g)+0.020*sin(2*g)),e=23.439-0.00000036*D;
  const RA=atan2(cos(e)*sin(L),cos(L))/15;
  return{decl:asin(sin(e)*sin(L)),eqt:q/15-fixH(RA)};
}
// Returns local times (hours, may be NaN at extreme latitudes) for a given date.
function computeTimes(date,cfg){
  const lat=+cfg.lat,lng=+cfg.lng,M=PT_METHODS[cfg.method]||PT_METHODS.karachi;
  const tz=-new Date(date.getFullYear(),date.getMonth(),date.getDate(),12).getTimezoneOffset()/60;
  const jd=julian(date.getFullYear(),date.getMonth()+1,date.getDate())-lng/(15*24);
  const mid=t=>fixH(12-sunPos(jd+t).eqt);
  const angleTime=(a,t,ccw)=>{const p=sunPos(jd+t),n=mid(t);
    const x=acos((-sin(a)-sin(p.decl)*sin(lat))/(cos(p.decl)*cos(lat)))/15;return n+(ccw?-x:x);};
  const asrT=(f,t)=>{const p=sunPos(jd+t);return angleTime(-acot(f+tan(Math.abs(lat-p.decl))),t);};
  let t={fajr:5,sunrise:6,dhuhr:12,asr:13,sunset:18,maghrib:18,isha:18};
  for(let i=0;i<2;i++){ // a second pass refines the guesses
    const p={};Object.keys(t).forEach(k=>p[k]=t[k]/24);
    t={fajr:angleTime(M.fajr,p.fajr,true),sunrise:angleTime(0.833,p.sunrise,true),dhuhr:mid(p.dhuhr),
       asr:asrT(cfg.asr==='hanafi'?2:1,p.asr),sunset:angleTime(0.833,p.sunset),maghrib:angleTime(0.833,p.maghrib),
       isha:M.ishaMin?null:angleTime(M.isha,p.isha)};
    if(t.isha===null)t.isha=t.maghrib+M.ishaMin/60;
  }
  Object.keys(t).forEach(k=>t[k]=t[k]+tz-lng/15);
  t.dhuhr+=1/60; // the sun's edge passes the meridian about a minute after its centre
  NAMES.forEach(n=>{t[n]+= (cfg.offsets&&+cfg.offsets[n]||0)/60;});
  return t;
}
const fmt12=h=>{if(!isFinite(h))return '--:--';let m=Math.round(fixH(h)*60);const H=Math.floor(m/60)%24,Mi=m%60;
  return ((H+11)%12+1)+':'+String(Mi).padStart(2,'0')+' '+(H<12?'AM':'PM');};
const toDate=(day,h)=>{const d=new Date(day.getFullYear(),day.getMonth(),day.getDate());d.setMinutes(Math.round(h*60));return d;};
// Today's prayers as Date objects: [{key,label,at}]
function prayersFor(day){
  const cfg=getPT(),t=computeTimes(day,cfg);
  return NAMES.map(k=>({key:k,label:LABEL[k],at:toDate(day,t[k]),text:fmt12(t[k])}));
}
window.prayersFor=prayersFor;
window.prayerTimesFor=(day)=>computeTimes(day,getPT());

// ── which subject holds the prayer tasks ──
function prayerSubject(cfg){
  const subjs=getSubjs();
  return subjs.find(s=>s.id===cfg.subjectId)||subjs.find(s=>PRAY.test(s.name))||null;
}
const RX=/^(fajr|dhuhr|zuhr|zohr|asr|maghrib|isha)\b/i;
const KEY={fajr:'fajr',dhuhr:'dhuhr',zuhr:'dhuhr',zohr:'dhuhr',asr:'asr',maghrib:'maghrib',isha:'isha'};
// Rewrites "Fajr at 4:55 AM" style tasks with today's calculated time. Only touches tasks
// that start with a prayer name, so other tasks in the subject stay as you wrote them.
function updatePrayerTasks(){
  const cfg=getPT();if(!cfg.enabled)return false;
  const s=prayerSubject(cfg);if(!s)return false;
  const list=prayersFor(new Date(TODAY+'T12:00:00')),by={};list.forEach(p=>by[p.key]=p);
  const subjs=getSubjs(),f=subjs.find(z=>z.id===s.id);let changed=false;
  (f.tasks||[]).forEach(t=>{const m=String(t.text).match(RX);if(!m)return;
    const p=by[KEY[m[1].toLowerCase()]];const nt=p.label+' at '+p.text;if(t.text!==nt){t.text=nt;changed=true;}});
  // An old hand-written note like "times are approximate..." is no longer true once times are calculated.
  if(f.warning&&/approximate|edit them in settings/i.test(f.warning)){f.warning='Times update automatically every day (Settings, Prayer times).';changed=true;}
  // Written without a new "changed" time: this is calculated, so it must never outrank a real
  // edit to your subjects made on another device.
  if(changed)try{localStorage.setItem('hs:subjs',JSON.stringify(subjs));}catch{}
  return changed;
}
window.updatePrayerTasks=updatePrayerTasks;

// ── Today tab: next prayer strip ──
function renderPrayerStrip(){
  const el=document.getElementById('prayer-strip');if(!el)return;
  const cfg=getPT();if(!cfg.enabled){el.innerHTML='';return;}
  const now=new Date(),list=prayersFor(new Date(TODAY+'T12:00:00'));
  let next=list.find(p=>p.at>now),tomorrow=false;
  if(!next){const d=new Date(TODAY+'T12:00:00');d.setDate(d.getDate()+1);next=prayersFor(d)[0];tomorrow=true;}
  const mins=Math.max(0,Math.round((next.at-now)/60000)),h=Math.floor(mins/60),m=mins%60;
  el.innerHTML='<div class="pstrip"><div class="pnext"><span class="pl">Next prayer</span><b>'+next.label+'</b> '+next.text+(tomorrow?' tomorrow':'')
    +' <span class="pin">in '+(h?h+'h ':'')+m+'m</span></div><div class="plist">'
    +list.map(p=>'<span class="'+(p.key===next.key&&!tomorrow?'on':p.at<now?'past':'')+'">'+p.label+' <b>'+p.text.replace(' ',' ')+'</b></span>').join('')+'</div></div>';
}
window.renderPrayerStrip=renderPrayerStrip;

// ── Settings card ──
window.renderPrayerSettings=function(){
  const el=document.getElementById('prayer-body');if(!el)return;
  const c=getPT(),subjs=getSubjs(),ps=prayerSubject(c);
  const today=prayersFor(new Date(TODAY+'T12:00:00')),sr=fmt12(computeTimes(new Date(TODAY+'T12:00:00'),c).sunrise);
  const opt=(v,l,sel)=>'<option value="'+v+'"'+(v===sel?' selected':'')+'>'+x(l)+'</option>';
  el.innerHTML='<label class="pt-tog"><input type="checkbox" id="pt-on"'+(c.enabled?' checked':'')+'> Calculate prayer times automatically and update the prayer tasks every day</label>'
    +'<div class="pt-grid">'
    +'<div><label class="il">Location</label><select class="slf" id="pt-city">'+Object.keys(PT_CITIES).map(k=>opt(k,PT_CITIES[k][0],c.city)).join('')+opt('custom','My location / custom',c.city)+'</select></div>'
    +'<div><label class="il">Method</label><select class="slf" id="pt-method">'+Object.keys(PT_METHODS).map(k=>opt(k,PT_METHODS[k].name,c.method)).join('')+'</select></div>'
    +'<div><label class="il">Asr</label><select class="slf" id="pt-asr">'+opt('hanafi','Hanafi (later)',c.asr)+opt('standard','Shafi / standard (earlier)',c.asr)+'</select></div>'
    +'<div><label class="il">Prayer subject</label><select class="slf" id="pt-subj">'+opt('','Auto: '+(ps?ps.name:'none found'),c.subjectId)+subjs.map(s=>opt(s.id,s.name,c.subjectId)).join('')+'</select></div>'
    +'</div>'
    +'<div id="pt-custom" style="display:'+(c.city==='custom'?'block':'none')+'"><div class="pt-grid">'
    +'<div><label class="il">Latitude</label><input class="inf" id="pt-lat" type="number" step="0.0001" value="'+(+c.lat)+'"></div>'
    +'<div><label class="il">Longitude</label><input class="inf" id="pt-lng" type="number" step="0.0001" value="'+(+c.lng)+'"></div></div>'
    +'<button class="btn" id="pt-geo">Use my current location</button><span class="pt-note" id="pt-geo-msg"></span></div>'
    +'<label class="il" style="margin-top:12px">Adjust minutes (match your local mosque)</label><div class="pt-offs">'
    +NAMES.map(n=>'<label>'+LABEL[n]+'<input class="inf" type="number" min="-30" max="30" data-off="'+n+'" value="'+(+c.offsets[n]||0)+'"></label>').join('')+'</div>'
    +'<div class="pt-today"><span class="pl">Today</span>'+today.map(p=>'<span>'+p.label+' <b>'+p.text+'</b></span>').join('')+'<span class="pt-note">Sunrise '+sr+'</span></div>'
    +'<button class="btn bp" id="pt-save">Save prayer settings</button>';
  const $=id=>document.getElementById(id);
  $('pt-city').onchange=()=>{$('pt-custom').style.display=$('pt-city').value==='custom'?'block':'none';};
  $('pt-geo').onclick=()=>{
    const msg=$('pt-geo-msg');
    if(!navigator.geolocation){msg.textContent='Location is not available in this browser.';return;}
    msg.textContent='Finding you...';
    navigator.geolocation.getCurrentPosition(p=>{$('pt-lat').value=p.coords.latitude.toFixed(4);$('pt-lng').value=p.coords.longitude.toFixed(4);msg.textContent='Found. Press Save.';},
      ()=>{msg.textContent='Could not get your location (permission denied, or the page is opened as a file).';},{timeout:15000,maximumAge:600000});
  };
  $('pt-save').onclick=()=>{
    const n=getPT();n.enabled=$('pt-on').checked;n.city=$('pt-city').value;n.method=$('pt-method').value;n.asr=$('pt-asr').value;n.subjectId=$('pt-subj').value;
    if(n.city==='custom'){const la=parseFloat($('pt-lat').value),lo=parseFloat($('pt-lng').value);
      if(!(Math.abs(la)<=90&&Math.abs(lo)<=180)){sysAlert('Enter a valid latitude and longitude.');return;}n.lat=la;n.lng=lo;}
    else{n.lat=PT_CITIES[n.city][1];n.lng=PT_CITIES[n.city][2];}
    el.querySelectorAll('[data-off]').forEach(i=>{const v=parseInt(i.value,10);n.offsets[i.dataset.off]=isNaN(v)?0:Math.max(-30,Math.min(30,v));});
    setPT(n);updatePrayerTasks();renderBoard();renderPrayerStrip();renderPrayerSettings();window.renderRemindSettings&&renderRemindSettings();
    sysAlert(n.enabled?'Prayer times saved. Your prayer tasks now use today\'s times.':'Automatic prayer times turned off.');
  };
};

(window.HS_HOOKS=window.HS_HOOKS||[]).push(()=>{
  if(updatePrayerTasks())renderBoard();
  renderPrayerStrip();setInterval(renderPrayerStrip,30000);
});
})();
