// ════════════════════════════════════════════════════════
//  PRAYER AND QUIET TIME — optional, and off until someone chooses something.
//  Pick a tradition, a quiet time without religion, or write your own. The moments are ordinary
//  daily tasks, shown in their own one-tap row on Today. The five Islamic prayers are calculated
//  for your location (PrayTimes.org method); other moments use a set time, sunrise, midday or sunset.
// ════════════════════════════════════════════════════════
(()=>{
const PT_METHODS={
  karachi:{name:'Karachi (Bangladesh, Pakistan, India)',fajr:18,isha:18},
  mwl:{name:'Muslim World League',fajr:18,isha:17},
  isna:{name:'ISNA (North America)',fajr:15,isha:15},
  egypt:{name:'Egyptian Authority',fajr:19.5,isha:17.5},
  makkah:{name:'Umm al-Qura (Makkah)',fajr:18.5,ishaMin:90}
};
// [name, latitude, longitude, time zone (used to suggest a city), prayer method]
const PT_CITIES={
  dhaka:['Dhaka',23.8103,90.4125,'Asia/Dhaka','karachi'],chattogram:['Chattogram',22.3569,91.7832],sylhet:['Sylhet',24.8949,91.8687],
  rajshahi:['Rajshahi',24.3745,88.6042],khulna:['Khulna',22.8456,89.5403],barishal:['Barishal',22.7010,90.3535],
  rangpur:['Rangpur',25.7439,89.2752],mymensingh:['Mymensingh',24.7471,90.4203],comilla:['Cumilla',23.4607,91.1809],
  bangkok:['Bangkok',13.7563,100.5018,'Asia/Bangkok','mwl'],berlin:['Berlin',52.52,13.405,'Europe/Berlin','mwl'],cairo:['Cairo',30.0444,31.2357,'Africa/Cairo','egypt'],
  chicago:['Chicago',41.8781,-87.6298,'America/Chicago','isna'],colombo:['Colombo',6.9271,79.8612,'Asia/Colombo','karachi'],delhi:['Delhi',28.6139,77.2090,'Asia/Kolkata','karachi'],
  dubai:['Dubai',25.2048,55.2708,'Asia/Dubai','mwl'],istanbul:['Istanbul',41.0082,28.9784,'Europe/Istanbul','mwl'],jakarta:['Jakarta',-6.2088,106.8456,'Asia/Jakarta','mwl'],
  jerusalem:['Jerusalem',31.7683,35.2137,'Asia/Jerusalem','mwl'],johannesburg:['Johannesburg',-26.2041,28.0473,'Africa/Johannesburg','mwl'],karachi:['Karachi',24.8607,67.0011,'Asia/Karachi','karachi'],
  kathmandu:['Kathmandu',27.7172,85.3240,'Asia/Kathmandu','karachi'],kl:['Kuala Lumpur',3.1390,101.6869,'Asia/Kuala_Lumpur','mwl'],lagos:['Lagos',6.5244,3.3792,'Africa/Lagos','mwl'],
  london:['London',51.5074,-0.1278,'Europe/London','mwl'],la:['Los Angeles',34.0522,-118.2437,'America/Los_Angeles','isna'],mumbai:['Mumbai',19.0760,72.8777],
  nairobi:['Nairobi',-1.2921,36.8219,'Africa/Nairobi','mwl'],ny:['New York',40.7128,-74.0060,'America/New_York','isna'],paris:['Paris',48.8566,2.3522,'Europe/Paris','mwl'],
  riyadh:['Riyadh',24.7136,46.6753,'Asia/Riyadh','makkah'],saopaulo:['São Paulo',-23.5505,-46.6333,'America/Sao_Paulo','mwl'],singapore:['Singapore',1.3521,103.8198,'Asia/Singapore','mwl'],
  sydney:['Sydney',-33.8688,151.2093,'Australia/Sydney','mwl'],tokyo:['Tokyo',35.6762,139.6503,'Asia/Tokyo','mwl'],toronto:['Toronto',43.6532,-79.3832,'America/Toronto','isna']
};
// Starting points only: names and times can all be changed. t is "HH:MM", "sunrise", "noon" or "sunset".
const KINDS={
  none:{name:'Off',title:''},
  buddhist:{name:'Buddhism',title:'Daily practice',list:[{n:'Morning meditation',t:'06:30'},{n:'Evening chanting',t:'19:30'}]},
  christian:{name:'Christianity',title:'Daily prayer',list:[{n:'Morning prayer',t:'07:00'},{n:'Midday prayer',t:'12:00'},{n:'Evening prayer',t:'21:00'}]},
  hindu:{name:'Hinduism',title:'Daily puja',list:[{n:'Morning puja',t:'sunrise'},{n:'Evening aarti',t:'sunset'}]},
  islam:{name:'Islam: five daily prayers',title:'Prayers'},
  jewish:{name:'Judaism',title:'Daily prayer',list:[{n:'Shacharit',t:'07:30'},{n:'Mincha',t:'13:30'},{n:'Maariv',t:'20:00'}]},
  sikh:{name:'Sikhism',title:'Nitnem',list:[{n:'Japji Sahib',t:'05:00'},{n:'Rehras Sahib',t:'sunset'},{n:'Kirtan Sohila',t:'21:30'}]},
  quiet:{name:'Quiet time, not religious',title:'Quiet time',list:[{n:'Morning calm',t:'07:30'},{n:'Midday pause',t:'13:00'},{n:'Evening reflection',t:'21:00'}]},
  own:{name:'My own moments',title:'My daily moments',list:[{n:'My first moment',t:'08:00'}]}
};
const SUN={sunrise:'Sunrise',noon:'Midday (sun)',sunset:'Sunset'},MAX=6;
const NAMES=['fajr','dhuhr','asr','maghrib','isha'];
const LABEL={fajr:'Fajr',sunrise:'Sunrise',dhuhr:'Dhuhr',asr:'Asr',maghrib:'Maghrib',isha:'Isha'};
const RX=/^(fajr|dhuhr|zuhr|zohr|asr|maghrib|isha)\b/i;
const KEY={fajr:'fajr',dhuhr:'dhuhr',zuhr:'dhuhr',zohr:'dhuhr',asr:'asr',maghrib:'maghrib',isha:'isha'};
const DEF={enabled:true,city:'dhaka',lat:23.8103,lng:90.4125,method:'karachi',asr:'hanafi',offsets:{fajr:0,dhuhr:0,asr:0,maghrib:0,isha:0},subjectId:''};
// Suggests a nearby city from the device's time zone. Nothing is sent anywhere.
function guess(){
  let z='';try{z=Intl.DateTimeFormat().resolvedOptions().timeZone||'';}catch{}
  z={'Asia/Calcutta':'Asia/Kolkata','Asia/Katmandu':'Asia/Kathmandu','Asia/Dacca':'Asia/Dhaka'}[z]||z;
  const k=Object.keys(PT_CITIES).find(c=>PT_CITIES[c][3]===z);if(!k)return null;const c=PT_CITIES[k];
  return{city:k,lat:c[1],lng:c[2],method:c[4],asr:c[4]==='karachi'?'hanafi':'standard'};
}
const cleanList=l=>(Array.isArray(l)?l:[]).filter(i=>i&&typeof i.n==='string'&&i.n.trim()&&(SUN[i.t]||/^\d\d:\d\d$/.test(i.t))).slice(0,MAX).map(i=>({n:i.n.trim().slice(0,30),t:i.t}));
// Nothing chosen yet, or "Off": still Islamic prayers if the board has tasks like "Fajr" and "Isha"
// (older versions, or a loaded setup). A subject that is only named "Prayer" decides nothing.
function getPT(){
  const v=_g('hs:prayer',null),ok=v&&typeof v==='object'&&!Array.isArray(v),has=()=>getSubjs().some(s=>(s.tasks||[]).filter(t=>RX.test(String(t.text))).length>=2);
  const c=ok?{...DEF,...v,offsets:{...DEF.offsets,...(v.offsets||{})}}:{...JSON.parse(JSON.stringify(DEF)),...(guess()||{enabled:false})};
  let k=ok?(v.kind||(v.enabled||has()?'islam':'none')):'none';if(!KINDS[k])k='none';
  if(k==='none'&&has()){k='islam';if(ok&&v.kind)c.enabled=true;}
  c.kind=k;c.list=k==='none'||k==='islam'?[]:cleanList(c.list);return c;
}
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
// The five prayers as Date objects: [{key,label,at,text}]
function prayersFor(day,c){
  const cfg=c||getPT(),t=computeTimes(day,cfg);
  return NAMES.map(k=>({key:k,label:LABEL[k],at:toDate(day,t[k]),text:fmt12(t[k])}));
}
window.prayersFor=prayersFor;
window.prayerTimesFor=(day)=>computeTimes(day,getPT());
// Every chosen moment of a day, whatever the tradition. Empty when the feature is off.
function momentsFor(day,c){
  const cfg=c||getPT();if(cfg.kind==='none'||(cfg.kind==='islam'&&!cfg.enabled))return[];
  if(cfg.kind==='islam')return prayersFor(day,cfg);
  let sun=null;const h=t=>{
    if(!SUN[t]){const[a,b]=t.split(':').map(Number);return a+b/60;}
    sun=sun||computeTimes(day,{...cfg,offsets:null});const v=sun[t==='noon'?'dhuhr':t];return isFinite(v)?v:{sunrise:6,noon:12,sunset:18}[t]; // no sunrise near the poles
  };
  return cfg.list.map((i,k)=>({key:'m'+k,label:i.n,at:toDate(day,h(i.t)),text:fmt12(h(i.t))}));
}
window.hsMoments=momentsFor;

// ── the tasks behind the row ──
function match(text,cfg){
  const t=String(text);
  if(cfg.kind==='islam'){const m=t.match(RX);return m?{key:KEY[m[1].toLowerCase()],label:LABEL[KEY[m[1].toLowerCase()]]}:null;}
  const l=t.toLowerCase(),hit=cfg.list.map((i,k)=>({key:'m'+k,label:i.n})).sort((a,b)=>b.label.length-a.label.length).find(i=>{const n=i.label.toLowerCase();return l===n||l.startsWith(n+' at ');});
  return hit||null;
}
function rowSubject(cfg){
  if(cfg.kind==='none')return null;const has=s=>(s.tasks||[]).some(t=>match(t.text,cfg)),subjs=getSubjs();
  return subjs.find(s=>s.id===cfg.subjectId&&has(s))||subjs.find(has)||null;
}
// Keeps "Fajr at 4:55 AM" style tasks on today's time. Other tasks in the subject stay as written.
function updatePrayerTasks(){
  const cfg=getPT(),list=momentsFor(new Date(TODAY+'T12:00:00'),cfg);if(!list.length)return false;
  const s=rowSubject(cfg);if(!s)return false;
  const by={};list.forEach(p=>by[p.key]=p);
  const subjs=getSubjs(),f=subjs.find(z=>z.id===s.id);let changed=false;
  (f.tasks||[]).forEach(t=>{const m=match(t.text,cfg),p=m&&by[m.key];if(!p)return;const nt=p.label+' at '+p.text;if(t.text!==nt){t.text=nt;changed=true;}});
  // An old hand-written note like "times are approximate..." is no longer true once times are calculated.
  if(f.warning&&/approximate|edit them in settings/i.test(f.warning)){f.warning='Times update automatically every day.';changed=true;}
  if(changed)setSubjs(subjs);
  return changed;
}
window.updatePrayerTasks=updatePrayerTasks;
// Today's row: {sid, items}. Null when there is none.
window.hsPrayers=function(){
  const cfg=getPT(),s=rowSubject(cfg);if(!s||!s.active)return null;
  const by={},items=[];momentsFor(new Date(TODAY+'T12:00:00'),cfg).forEach(p=>by[p.key]=p);
  dueIdx(s).forEach(i=>{
    const t=String(s.tasks[i].text),m=match(t,cfg);if(!m||items.some(z=>z.key===m.key))return;const p=by[m.key];
    items.push({idx:i,key:m.key,label:m.label,time:p?p.text:(t.match(/\d{1,2}:\d{2}\s*(?:[AP]M)?/i)||[''])[0],at:p?p.at:null});
  });
  return items.length?{sid:s.id,items}:null;
};
// Saves a choice and puts its tasks on the board: replaces the old row, keeps ticks and every other task.
function applyChoice(n){
  const old=getPT(),s0=rowSubject(old),titles=Object.values(KINDS).map(k=>k.title).filter(Boolean);
  const want=n.kind==='none'?[]:n.kind==='islam'?NAMES.map(k=>LABEL[k]):n.list.map(i=>i.n);
  if(s0){
    if(!(n.kind==='islam'&&old.kind==='islam'))editBase(rows=>{ // someone who keeps only some of the five prayers keeps it that way
      const l=rows.get(s0.id),was={},rest=[];l.forEach(r=>{const m=match(r.t.text,old);if(m)was[m.label.toLowerCase()]=r;else rest.push(r);});
      const add=want.map(w=>{const r=was[w.toLowerCase()];return{t:r&&r.t.days?{text:w,days:r.t.days}:{text:w},on:r?r.on:undefined};});
      l.splice(0,l.length,...add,...rest);
    });
    let subjs=getSubjs();const f=subjs.find(z=>z.id===s0.id);
    if(want.length){f.active=true;if(titles.includes(f.name))f.name=KINDS[n.kind].title;}
    else if(!(f.tasks||[]).length)subjs=subjs.filter(z=>z.id!==f.id);
    setSubjs(subjs);n.subjectId=want.length?s0.id:'';
  }else if(want.length){
    const id='s'+Date.now();setSubjs([{id,name:KINDS[n.kind].title,color:'#10B981',priority:'CRITICAL',active:true,tasks:want.map(text=>({text}))},...getSubjs()]);n.subjectId=id;
  }
  setPT(n);updatePrayerTasks();refreshSavedToday();
  renderSList();renderBoard();renderCard();renderSealed();renderPrayerStrip();window.renderRemindSettings&&renderRemindSettings();
}
window.hsSetMoments=applyChoice;
window.hsKinds=()=>Object.keys(KINDS).filter(k=>k!=='none'&&k!=='own').map(k=>[k,KINDS[k].name.split(':')[0]]);
// A choice made outside Settings (first visit). Returns false when a city has to be chosen first.
window.hsPickMoments=function(kind){
  const list=(KINDS[kind].list||[]).map(i=>({...i})),g=guess(),n={...getPT(),...(g||{}),kind,list,enabled:true};
  if(g||!(kind==='islam'||list.some(i=>SUN[i.t]))){applyChoice(n);return true;}
  openMoments();renderPrayerSettings({...n,city:'custom',lat:'',lng:''});sysAlert('Choose your city, then press Save.');return false;
};

// ── Today tab: next prayer, for people who follow the times without ticking them off ──
function renderPrayerStrip(){
  renderPrayers();
  const el=document.getElementById('prayer-strip');if(!el)return;
  const cfg=getPT(),now=new Date(),list=cfg.kind==='islam'?momentsFor(new Date(TODAY+'T12:00:00'),cfg):[];if(!list.length){el.innerHTML='';return;}
  let next=list.find(p=>p.at>now),tomorrow=false;
  if(!next){const d=new Date(TODAY+'T12:00:00');d.setDate(d.getDate()+1);next=prayersFor(d)[0];tomorrow=true;}
  const mins=Math.max(0,Math.round((next.at-now)/60000)),h=Math.floor(mins/60),m=mins%60;
  el.innerHTML='<div class="pstrip"><div class="pnext"><span class="pl">Next prayer</span><b>'+next.label+'</b> '+next.text+(tomorrow?' tomorrow':'')
    +' <span class="pin">in '+(h?h+'h ':'')+m+'m</span></div><div class="plist">'
    +list.map(p=>'<span class="'+(p.key===next.key&&!tomorrow?'on':p.at<now?'past':'')+'">'+p.label+' <b>'+p.text.replace(' ',' ')+'</b></span>').join('')+'</div></div>';
}
window.renderPrayerStrip=renderPrayerStrip;

// ── Settings page ──
window.hsMomentsLabel=()=>{const c=getPT();return c.kind==='none'?'Off':KINDS[c.kind].name.split(':')[0].split(',')[0];};
window.openMoments=()=>{document.querySelectorAll('.tab')[4].click();openSetting(document.querySelector('[data-set=prayer]'));};
window.renderPrayerSettings=function(draft){
  const el=document.getElementById('prayer-body');if(!el)return;
  const c=draft||getPT(),isl=c.kind==='islam',lst=!isl&&c.kind!=='none',sun=isl||c.list.some(i=>SUN[i.t]);
  const opt=(v,l,sel)=>'<option value="'+v+'"'+(v===sel?' selected':'')+'>'+x(l)+'</option>';
  let h='<div class="info-txt">Optional. Choose what fits your life, or leave it off. Your moments get their own row at the top of Today and earn XP like any task. The choice stays on this device.</div>'
    +'<label class="il" for="pt-kind">My choice</label><select class="slf" id="pt-kind">'+Object.keys(KINDS).map(k=>opt(k,KINDS[k].name,c.kind)).join('')+'</select>';
  if(lst){
    h+='<label class="il">Moments</label><div id="pt-list">'+c.list.map((i,k)=>'<div class="mo"><input class="inf" data-n="'+k+'" maxlength="30" aria-label="Name" value="'+x(i.n)+'">'
      +'<select class="slf" data-w="'+k+'" aria-label="When">'+opt('set','Set time',SUN[i.t]?'':'set')+Object.keys(SUN).map(z=>opt(z,SUN[z],i.t)).join('')+'</select>'
      +(SUN[i.t]?'':'<input class="inf" type="time" data-t="'+k+'" aria-label="Time" value="'+i.t+'">')+'<button class="ib" data-x="'+k+'" aria-label="Remove '+x(i.n)+'">&times;</button></div>').join('')+'</div>'
      +(c.list.length<MAX?'<button class="lk" id="pt-add" style="padding-left:0">+ Add a moment</button>':'')
      +'<div class="info-txt">These are only a starting point. Change the names and times to match your own practice or community.</div>';
  }
  if(sun)h+='<div class="pt-grid"><div><label class="il" for="pt-city">Location'+(isl?'':', for sunrise and sunset')+'</label><select class="slf" id="pt-city">'+opt('custom','My location / other',c.city)
    +Object.keys(PT_CITIES).sort((a,b)=>PT_CITIES[a][0].localeCompare(PT_CITIES[b][0])).map(k=>opt(k,PT_CITIES[k][0],c.city)).join('')+'</select></div>'
    +(isl?'<div><label class="il" for="pt-method">Method</label><select class="slf" id="pt-method">'+Object.keys(PT_METHODS).map(k=>opt(k,PT_METHODS[k].name,c.method)).join('')+'</select></div>'
      +'<div><label class="il" for="pt-asr">Asr</label><select class="slf" id="pt-asr">'+opt('hanafi','Hanafi (later)',c.asr)+opt('standard','Shafi / standard (earlier)',c.asr)+'</select></div>':'')+'</div>'
    +'<div id="pt-custom" style="display:'+(c.city==='custom'?'block':'none')+'"><div class="pt-grid">'
    +'<div><label class="il">Latitude</label><input class="inf" id="pt-lat" type="number" step="0.0001" value="'+(c.lat===''?'':+c.lat)+'"></div>'
    +'<div><label class="il">Longitude</label><input class="inf" id="pt-lng" type="number" step="0.0001" value="'+(c.lng===''?'':+c.lng)+'"></div></div>'
    +'<button class="btn ba" id="pt-geo">Use my current location</button><span class="pt-note" id="pt-geo-msg"></span></div>';
  if(isl)h+='<label class="pt-tog" style="margin-top:12px"><input type="checkbox" id="pt-on"'+(c.enabled?' checked':'')+'> Calculate the times every day</label>'
    +'<label class="il">Adjust minutes (match your local mosque)</label><div class="pt-offs">'
    +NAMES.map(n=>'<label>'+LABEL[n]+'<input class="inf" type="number" min="-30" max="30" data-off="'+n+'" value="'+(+c.offsets[n]||0)+'"></label>').join('')+'</div>';
  const today=c.lat===''&&sun?[]:momentsFor(new Date(TODAY+'T12:00:00'),c);
  if(today.length)h+='<div class="pt-today"><span class="pl">Today</span>'+today.map(p=>'<span>'+x(p.label)+' <b>'+p.text+'</b></span>').join('')+'</div>';
  el.innerHTML=h+'<button class="btn bp" id="pt-save">Save</button>';
  const $=id=>document.getElementById(id);
  // what is on the form right now, so changing one thing never loses another
  const read=()=>{
    const n={...c,offsets:{...c.offsets},list:c.list.map(i=>({...i}))};
    el.querySelectorAll('[data-n]').forEach(i=>n.list[i.dataset.n].n=i.value);
    el.querySelectorAll('[data-t]').forEach(i=>n.list[i.dataset.t].t=i.value||'08:00');
    if($('pt-city')){n.city=$('pt-city').value;if(n.city==='custom'){const v=q=>$(q).value.trim()===''?'':+$(q).value;n.lat=v('pt-lat');n.lng=v('pt-lng');}else{n.lat=PT_CITIES[n.city][1];n.lng=PT_CITIES[n.city][2];}}
    if(isl){n.enabled=$('pt-on').checked;n.method=$('pt-method').value;n.asr=$('pt-asr').value;
      el.querySelectorAll('[data-off]').forEach(i=>{const v=parseInt(i.value,10);n.offsets[i.dataset.off]=isNaN(v)?0:Math.max(-30,Math.min(30,v));});}
    return n;
  };
  $('pt-kind').onchange=()=>{
    const n=read(),k=$('pt-kind').value,cur=getPT();n.kind=k;
    n.list=k===cur.kind?cur.list:(KINDS[k].list||[]).map(i=>({...i}));
    if(cur.kind==='none'){const g=guess();g?Object.assign(n,g,{enabled:true}):Object.assign(n,{city:'custom',lat:'',lng:'',enabled:true});} // first choice: suggest a nearby city
    if(k==='islam'&&cur.kind!=='islam')n.enabled=true;
    renderPrayerSettings(n);$('pt-kind').focus();
  };
  if($('pt-city'))$('pt-city').onchange=()=>{const v=$('pt-city').value,n=read();if(v==='custom'&&c.city!=='custom'){n.lat=c.lat;n.lng=c.lng;}renderPrayerSettings(n);};
  el.querySelectorAll('[data-w]').forEach(w=>w.onchange=()=>{const n=read(),i=n.list[w.dataset.w];i.t=w.value==='set'?'08:00':w.value;renderPrayerSettings(n);});
  el.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{const n=read();n.list.splice(+b.dataset.x,1);renderPrayerSettings(n);});
  if($('pt-add'))$('pt-add').onclick=()=>{const n=read();n.list.push({n:'',t:'12:00'});renderPrayerSettings(n);const f=el.querySelector('[data-n="'+(n.list.length-1)+'"]');if(f)f.focus();};
  if($('pt-geo'))$('pt-geo').onclick=()=>{
    const msg=$('pt-geo-msg');
    if(!navigator.geolocation){msg.textContent='Location is not available in this browser.';return;}
    msg.textContent='Finding you...';
    navigator.geolocation.getCurrentPosition(p=>{if(!$('pt-lat'))return;$('pt-lat').value=p.coords.latitude.toFixed(4);$('pt-lng').value=p.coords.longitude.toFixed(4);msg.textContent='Found. Press Save.';},
      ()=>{msg.textContent='Could not get your location (permission denied, or the page is opened as a file).';},{timeout:15000,maximumAge:600000});
  };
  $('pt-save').onclick=async()=>{
    const n=read(),old=getPT();
    if($('pt-city')&&!(n.lat!==''&&n.lng!==''&&Math.abs(n.lat)<=90&&Math.abs(n.lng)<=180)){sysAlert('Choose a city, or enter a valid latitude and longitude.');return;}
    if(n.lat===''||n.lng===''){n.city=DEF.city;n.lat=DEF.lat;n.lng=DEF.lng;} // not needed for set times
    if(n.kind!=='none'&&n.kind!=='islam'){
      n.list=cleanList(n.list);if(!n.list.length){sysAlert('Add at least one moment with a name.');return;}
      if(new Set(n.list.map(i=>i.n.toLowerCase())).size<n.list.length){sysAlert('Give each moment a different name.');return;}
    }
    if(n.kind==='none'&&rowSubject(old)&&!(await sysConfirm('Turn this off and remove these tasks from your board?\n\nYour XP and history stay.')))return;
    applyChoice(n);renderPrayerSettings();
    sysAlert(n.kind==='none'?'Prayer and quiet time is off.':'Saved. You will find it at the top of Today.');
  };
};

(window.HS_HOOKS=window.HS_HOOKS||[]).push(()=>{
  if(updatePrayerTasks())renderBoard();
  renderPrayerStrip();setInterval(renderPrayerStrip,30000);
});
})();
