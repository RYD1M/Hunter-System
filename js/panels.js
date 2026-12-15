// ════════════════════════════════════════════════════════
//  PANELS: Hunter stats, the focus timer and this week.
//  On a wide screen they stand beside Today (left: stats, right: focus and the week).
//  On phones the stats live in the Hunter card and the timer opens from the dock.
//
//  Stats: every finished quest gives one point to the stat its subject grows
//  (Fitness → Strength, Study → Intellect ...; set in Settings → Subjects).
//  Focus sessions grow Focus; days where every quest was cleared, or no bad habit
//  was marked, grow Discipline.
//
//  Focus timer: 25 or 50 minutes, or a 5-minute break. A finished focus session
//  gives XP (as many as its minutes), kept in its own record (hs:focus), the way
//  roadmap steps are, so a level up or rank up reacts as usual. XP counts for 8
//  sessions a day; more still count as focused time.
// ════════════════════════════════════════════════════════
(()=>{
const ST=[['STR','Strength','#fb7185'],['VIT','Vitality','#34d399'],['INT','Intellect','#60a5fa'],['FOC','Focus','#22d3ee'],['SPI','Spirit','#c4b5fd'],['DIS','Discipline','#fbbf24']];
const CODES=ST.map(s=>s[0]),NAME=Object.fromEntries(ST.map(s=>[s[0],s[1]])),COL=Object.fromEntries(ST.map(s=>[s[0],s[2]]));
const HOW={STR:'a Fitness quest',VIT:'a Health quest',INT:'a Study, Coding or Reading quest',FOC:'a focus session',SPI:'a Mind or prayer quest',DIS:'clearing every quest today'};
const GUESS=[
  ['SPI',/pray|salah|namaz|faith|mind|medit|quiet|spirit|gratitude|journal|quran|bible|church|temple|gurdwara|torah|dhamma|puja/i],
  ['STR',/gym|fit|workout|exercis|sport|run|push|squat|strength|train|lift|football|cricket|swim|yoga|martial/i],
  ['VIT',/health|sleep|water|diet|food|eat|walk|body|skin|meal|vitamin/i],
  ['INT',/stud|read|book|cod|program|learn|skill|class|exam|math|science|course|language|lesson|research|writ|guitar|music|art|draw/i],
  ['FOC',/work|job|career|project|focus|deep|office|business|client/i]];
window.HS_STATS=ST;
window.hsStatFor=(s,P)=>{ // P: today's prayer setup, when the caller already has it
  if(s&&CODES.includes(s.stat))return s.stat;
  if(P===undefined)P=window.hsPrayers&&hsPrayers();if(P&&s&&s.id===P.sid)return'SPI';
  const n=(s&&s.name)||'';for(const[c,r]of GUESS)if(r.test(n))return c;return'DIS';
};

// ── focus record: { 'YYYY-MM-DD': {min, n, xp} } ──
const getF=()=>{const v=_g('hs:focus',null);return v&&typeof v==='object'&&!Array.isArray(v)?v:{};};
const day=(L,d)=>{const e=L[d];return e&&typeof e==='object'?{min:+e.min||0,n:+e.n||0,xp:+e.xp||0}:{min:0,n:0,xp:0};};
window.hsFocusXP=d=>{const L=getF();return(d?[d]:Object.keys(L)).reduce((a,k)=>a+day(L,k).xp,0);};
window.hsFocusMin=d=>{const L=getF();return(d?[d]:Object.keys(L)).reduce((a,k)=>a+day(L,k).min,0);};
window.hsFocusByDay=()=>{const L=getF(),o={};Object.keys(L).forEach(k=>{o[k]=day(L,k);});return o;};

// ── stats ──
function points(){
  // which stat each subject grows is worked out once per subject, not once per day (a year is ~1000 rows)
  const p=Object.fromEntries(CODES.map(c=>[c,0])),byId=new Map(getSubjs().map(s=>[s.id,s])),P=window.hsPrayers?hsPrayers():null,memo=new Map();
  const statOf=r=>{const k=r.id+'|'+r.name;if(!memo.has(k))memo.set(k,hsStatFor(byId.get(r.id)||{name:r.name},P));return memo.get(k);};
  const add=r=>{if(!r)return;p[statOf(r)]+=Math.max(0,Number(r.done)||0);};
  getHist().filter(h=>h.date!==TODAY).forEach(h=>{
    (h.bySubject||[]).forEach(add);
    if(h.total>0&&h.done>=h.total)p.DIS+=2;
    if(h.done>0&&!(h.badCount>0)&&!(h.badHabits||[]).length)p.DIS+=1;
  });
  subjectBreakdownToday().forEach(add);
  p.FOC+=Math.floor(hsFocusMin()/25);
  return p;
}
window.hsStatPoints=points;
let lastP=null;
function radar(p){
  const max=Math.max(5,...CODES.map(c=>p[c])),top=Math.ceil(max/5)*5,R=88,pt=(i,r)=>{const a=-Math.PI/2+i*Math.PI/3;return[Math.cos(a)*r,Math.sin(a)*r];};
  const ring=f=>CODES.map((_,i)=>pt(i,R*f).map(v=>v.toFixed(1)).join(',')).join(' ');
  const shape=CODES.map((c,i)=>pt(i,R*Math.max(.04,p[c]/top)).map(v=>v.toFixed(1)).join(',')).join(' ');
  return '<svg class="rad" viewBox="-150 -128 300 252" role="img" aria-label="'+CODES.map(c=>NAME[c]+' '+p[c]).join(', ')+'">'
    +[1,.66,.33].map(f=>'<polygon class="rad-g" points="'+ring(f)+'"/>').join('')
    +CODES.map((_,i)=>{const[x2,y2]=pt(i,R);return'<line class="rad-a" x1="0" y1="0" x2="'+x2.toFixed(1)+'" y2="'+y2.toFixed(1)+'"/>';}).join('')
    +'<polygon class="rad-s" points="'+shape+'"/>'
    +CODES.map((c,i)=>{const[x,y]=pt(i,R*Math.max(.04,p[c]/top));return'<circle class="rad-p" cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="3.4" style="fill:'+COL[c]+'"/>';}).join('')
    +CODES.map((c,i)=>{const[x,y]=pt(i,R+24),anc=Math.abs(x)<5?'middle':x>0?'start':'end';
      return'<text class="rad-t'+(lastP&&p[c]>lastP[c]?' up':'')+'" x="'+x.toFixed(1)+'" y="'+(y+(y<-10?-4:y>10?10:4)).toFixed(1)+'" text-anchor="'+anc+'"><tspan class="rad-n" style="fill:'+COL[c]+'">'+NAME[c].slice(0,3).toUpperCase()+'</tspan><tspan class="rad-v" dx="5">'+p[c]+'</tspan></text>';}).join('')
    +'</svg>';
}
function drawStats(el,compact,p){
  if(!el)return;p=p||points();const sig=JSON.stringify(p);if(el.dataset.sig===sig)return;el.dataset.sig=sig;setTimeout(()=>el.classList.add('seen'),900);const sorted=CODES.slice().sort((a,b)=>p[b]-p[a]),sum=CODES.reduce((a,c)=>a+p[c],0);
  const weak=sorted[sorted.length-1],strong=sorted[0];
  el.innerHTML=(compact?'':'<header class="pn-h"><span class="qw-i">◆</span><h3>Hunter stats</h3></header>')
    +radar(p)
    +'<div class="stl">'+CODES.map(c=>'<div class="stx'+(lastP&&p[c]>lastP[c]?' up':'')+'" style="--c:'+COL[c]+'"><i></i><span>'+NAME[c]+'</span><b>'+p[c]+'</b></div>').join('')+'</div>'
    +'<p class="pn-tip">'+(sum?'Strongest: <b style="color:'+COL[strong]+'">'+NAME[strong]+'</b>. Weakest: <b style="color:'+COL[weak]+'">'+NAME[weak]+'</b>: '+HOW[weak]+' raises it.':'Every finished quest grows a stat. Finish one to see it move.')+'</p>';
}

// ── focus timer (kept on this device only: hsr:ft) ──
const MODES={f25:{min:25,name:'Focus',xp:true},f50:{min:50,name:'Deep focus',xp:true},b5:{min:5,name:'Break',xp:false}},CAP=8;
const getT=()=>{const v=_g('hsr:ft',null);return v&&MODES[v.mode]&&typeof v.left==='number'?v:{mode:'f25',run:false,left:25*60000};};
const setT=v=>_s('hsr:ft',v);
const leftOf=t=>t.run?Math.max(0,t.end-Date.now()):t.left;
const mmss=ms=>{const s=Math.ceil(ms/1000);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');};
function act(a){
  const t=getT();
  if(a==='start'){if(t.run)return;t.run=true;t.end=Date.now()+t.left;setT(t);hsSound('start');}
  else if(a==='pause'){if(!t.run)return;t.left=leftOf(t);t.run=false;t.paused=true;delete t.end;setT(t);hsSound('shut');}
  else if(a==='reset'){setT({mode:t.mode,run:false,left:MODES[t.mode].min*60000});hsSound('undo');}
  else if(MODES[a]){if(t.run){sysAlert('Pause or reset the timer first.');return;}setT({mode:a,run:false,left:MODES[a].min*60000});hsSound('tab');}
  tick(true);
}
function finish(t){
  const m=MODES[t.mode],when=localDateStr(new Date(t.end||Date.now()));
  if(m.xp){
    const was=stats(),L=getF(),d=day(L,when);d.min+=m.min;d.n++;const paid=d.n<=CAP;if(paid)d.xp+=m.min;L[when]=d;_s('hs:focus',L);
    setT({mode:'b5',run:false,left:5*60000});renderCard();
    const now=stats();
    if(now.level!==was.level||rankIndexForXP(now.totXP)!==rankIndexForXP(was.totXP))react(was,null);
    else if(window.hsBanner)hsBanner('FOCUS COMPLETE',paid?'+'+m.min+' XP · '+m.min+' minutes':m.min+' minutes · XP limit reached today','green');
  }else{
    setT({mode:'f25',run:false,left:25*60000});
    if(window.hsBanner)hsBanner('BREAK OVER','Ready for the next focus session');
  }
  if(document.hidden&&window.Notification&&Notification.permission==='granted'){try{new Notification(m.xp?'Focus session complete':'Break over',{body:m.xp?'Nice work. Take a short break.':'Ready for the next session.',icon:'icons/icon-192.png',tag:'hunter-focus'});}catch{}}
}
function drawFocus(el){
  if(!el)return;
  el.innerHTML='<header class="pn-h"><span class="qw-i">◷</span><h3>Focus</h3><span class="ft-st"></span></header>'
    +'<div class="ft-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="ft-bg" cx="60" cy="60" r="52"/><circle class="ft-fg" cx="60" cy="60" r="52"/></svg>'
    +'<div class="ft-mid"><span class="ft-m"></span><b class="ft-t" role="timer" aria-live="off"></b><span class="ft-x"></span></div></div>'
    +'<div class="ft-modes" role="group" aria-label="Timer length">'+Object.keys(MODES).map(k=>'<button class="ft-mode" data-ft="'+k+'">'+MODES[k].min+' min'+(MODES[k].xp?'':' break')+'</button>').join('')+'</div>'
    +'<div class="ft-go"><button class="btn bp ft-main" data-ft="start"></button><button class="btn ba ft-rs" data-ft="reset" aria-label="Reset the timer" title="Reset">↺</button></div>'
    +'<div class="ft-sum"><div><b class="ft-today"></b><span>Today</span></div><div><b class="ft-n"></b><span>Sessions</span></div><div><b class="ft-week"></b><span>This week</span></div></div>';
}
const hm=m=>m>=60?Math.floor(m/60)+'h '+(m%60?m%60+'m':''):m+'m';
function week(){ // the last 7 days, today last
  const out=[],map=statsDailyMap(),F=hsFocusByDay();
  for(let i=6;i>=0;i--){const d=new Date(TODAY+'T12:00:00');d.setDate(d.getDate()-i);const k=localDateStr(d),e=map[k]||{};out.push({k,done:e.done||0,total:e.total||0,min:(F[k]||{}).min||0,dn:d.toLocaleDateString(undefined,{weekday:'short'})});}
  return out;
}
const weekMin=()=>{const F=hsFocusByDay();let m=0;for(let i=0;i<7;i++){const d=new Date(TODAY+'T12:00:00');d.setDate(d.getDate()-i);m+=(F[localDateStr(d)]||{}).min||0;}return m;};
let lastTick=0;
function tick(force){
  let t=getT();
  if(t.run&&leftOf(t)<=0){finish(t);t=getT();force=true;}
  const now=Date.now();if(!force&&now-lastTick<900&&!t.run)return;lastTick=now;
  const m=MODES[t.mode],left=leftOf(t),frac=1-left/(m.min*60000),todayF=day(getF(),TODAY),wk=weekMin(),C=2*Math.PI*52;
  document.querySelectorAll('.ft-ring').forEach(r=>{const host=r.closest('.pn');
    host.classList.toggle('run',!!t.run);host.classList.toggle('brk',!m.xp);
    r.querySelector('.ft-fg').style.strokeDasharray=C.toFixed(1);r.querySelector('.ft-fg').style.strokeDashoffset=(C*(1-frac)).toFixed(1);
    r.querySelector('.ft-t').textContent=mmss(left);r.querySelector('.ft-m').textContent=m.name;
    r.querySelector('.ft-x').textContent=m.xp?(todayF.n>=CAP?'XP limit reached today':'+'+m.min+' XP when done'):'Rest. No XP';
    const held=t.paused||left<m.min*60000;host.querySelector('.ft-st').textContent=t.run?'Running':held?'Paused':'';
    const b=host.querySelector('.ft-main');b.dataset.ft=t.run?'pause':'start';b.textContent=t.run?'Pause':held?'Resume':(m.xp?'Start focus':'Start break');
    host.querySelectorAll('.ft-mode').forEach(z=>{const on=z.dataset.ft===t.mode;z.classList.toggle('on',on);z.setAttribute('aria-pressed',on);z.disabled=!!t.run&&!on;});
    host.querySelector('.ft-today').textContent=hm(todayF.min);host.querySelector('.ft-n').textContent=todayF.n;host.querySelector('.ft-week').textContent=hm(wk);
  });
  const dk=document.getElementById('dk-focus');if(dk)dk.textContent=t.run?mmss(left):'Focus';
}
function drawWeek(el,w){
  if(!el)return;w=w||week();const sig=JSON.stringify(w)+liveStreak();if(el.dataset.sig===sig)return;el.dataset.sig=sig;const max=Math.max(1,...w.map(d=>d.done)),q=w.reduce((a,d)=>a+d.done,0),best=w.reduce((a,d)=>d.done>a.done?d:a,w[0]);
  el.innerHTML='<header class="pn-h"><span class="qw-i">▤</span><h3>This week</h3><span class="wk-q">'+q+' quest'+(q===1?'':'s')+'</span></header>'
    +'<div class="wk">'+w.map((d,i)=>'<div class="wk-d'+(i===6?' now':'')+'" title="'+d.dn+': '+d.done+' quest'+(d.done===1?'':'s')+(d.min?', '+hm(d.min)+' focus':'')+'"><span class="wk-n">'+(d.done||'')+'</span><i style="height:'+Math.max(d.done?6:2,Math.round(d.done/max*84))+'px"></i><span class="wk-l">'+(i===6?'Today':d.dn.slice(0,2))+'</span></div>').join('')+'</div>'
    +'<p class="pn-tip">'+(q?'Best day: <b>'+best.dn+'</b> with '+best.done+'. ':'')+liveStreakLine()+'</p>';
}
const liveStreakLine=()=>{const s=liveStreak();return s?'Streak: <b>'+s+' day'+(s===1?'':'s')+'</b>.':'Finish a quest today to start a streak.';};

// ── drawing and keeping things current ──
window.hsPanels=function(){
  const p=points(),w=week(); // worked out once, drawn in both places
  drawStats(document.getElementById('side-st'),false,p);drawStats(document.getElementById('me-stats'),true,p);
  drawWeek(document.getElementById('side-wk'),w);drawWeek(document.getElementById('fs-wk'),w);
  lastP=p;tick(true);
};
HS_HOOKS.push(()=>{
  drawFocus(document.getElementById('side-ft'));drawFocus(document.getElementById('fs-ft'));
  const o=window.renderCard;window.renderCard=function(){const r=o.apply(this,arguments);hsPanels();return r;}; // after every change, the panels follow
  hsPanels();setInterval(()=>tick(false),500);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick(true);});
  document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-ft]');if(b&&!b.disabled)act(b.dataset.ft);});
});
})();
