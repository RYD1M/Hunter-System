// ════════════════════════════════════════════════════════
//  TODAY ON ONE SCREEN (v17)
//  Top bar, prayer row, "Do now" card, a list that measures the screen and shows
//  only what fits, and a dock. Everything else opens as a sheet over the page.
// ════════════════════════════════════════════════════════
(()=>{
const $=id=>document.getElementById(id);
let view='todo',full=false,last=null,just=null;
window.hsView=()=>view;

// ── SHEETS ──
let opener=null;
window.hsSheet=function(name){
  const was=document.querySelector('.sh.on');
  if(was&&was.id!=='sh-'+name){was.classList.remove('on');
    if(was.id==='sh-edit'&&editTask){editTask=null;renderBoard();}}
  const el=name&&$('sh-'+name);
  document.body.classList.toggle('has-sheet',!!el);
  if(!el){if(was&&opener&&opener.isConnected)opener.focus({preventScroll:true});opener=null;return;}
  if(el.classList.contains('on'))return;
  if(!was)opener=document.activeElement;
  if(name==='dates')renderCD(); // fresh numbers and the timeline animate in
  if(name==='add')fillAdd();
  el.classList.add('on');hsOpened();hsSound('open');
  const f=el.querySelector('[data-first]')||el.querySelector('.sh-x');if(f)f.focus({preventScroll:true});
};
document.addEventListener('click',e=>{
  const t=e.target;if(!t.closest)return;
  const b=t.closest('[data-sheet]');if(b){hsSheet(b.dataset.sheet);return;}
  if(t.classList.contains('sh')||t.closest('.sh-x'))hsSheet(null);
});
document.addEventListener('keydown',e=>{
  if(document.querySelector('.sys-modal'))return;
  const sh=document.querySelector('.sh.on');if(!sh)return;
  if(e.key==='Escape'){hsSheet(null);hsSound('shut');}
  else if(e.key==='Tab'){ // keep the keyboard inside the open sheet
    const f=[...sh.querySelectorAll('button,input,select,textarea,[tabindex="0"]')].filter(z=>z.offsetParent);if(!f.length)return;
    const i=f.indexOf(document.activeElement);
    if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus();}
    else if(!e.shiftKey&&(i<0||i===f.length-1)){e.preventDefault();f[0].focus();}
  }
});

// ── BACK BUTTON (phones): closes what is open instead of leaving the app ──
try{if(history.state&&history.state.hs)history.replaceState(null,'');}catch{} // left over from before a reload
window.hsOpened=()=>{try{if(!(history.state&&history.state.hs))history.pushState({hs:1},'');}catch{}};
addEventListener('popstate',()=>{
  if(window.hsBuilderOpen&&hsBuilderOpen())return; // the Quest builder steps back by itself
  if(document.querySelector('.sh.on')){hsSheet(null);return;}
  const on=n=>$('panel-'+n).classList.contains('active');
  if(on('settings')&&$('panel-settings').classList.contains('in')){openSetting(null);return;}
  if(on('roadmap')&&rmView){rmEdit.delete(rmView);rmView=null;renderRoadmap();scrollTo(0,0);return;}
  if(on('today')&&view==='all')setView('todo');
});

// ── TOP BAR ──
let hudXP=null;
window.renderHud=function(){
  const c=getCfg(),s=stats(),mon=s.rank.startsWith('Monarch'),streak=liveStreak();
  $('hud-r').textContent=mon?'M':s.rank;$('hud-r').style.color=RC[s.rank]||(mon?RC.Monarch:'#9CA3AF');
  $('hud-n').textContent=c.hunterName||'HUNTER';$('hud-l').textContent='Lv. '+s.level;
  // level progress, so every finished quest visibly moves the profile
  $('hud-b').style.width=s.levelPct+'%';$('hud-x').textContent=s.levelXpToNext+' XP to Lv. '+(s.level+1);$('hud-k').textContent='Rank '+s.nextRank+' at '+s.pct+'%';
  $('hud-t').innerHTML=[['Today',s.done+'/'+s.tot],['XP today',s.todXP],['Streak',streak]].map(([k,v])=>'<span>'+k+' <b>'+x(String(v))+'</b></span>').join('');
  const hp=document.querySelector('.hud-p');if(hudXP!==null&&s.totXP!==hudXP){hp.classList.remove('gain','loss');void hp.offsetWidth;hp.classList.add(s.totXP>hudXP?'gain':'loss');}hudXP=s.totXP;
  const n=getBadChecks().length,h=$('dk-bad');h.textContent=n?'Habits · '+n:'Habits';h.parentNode.classList.toggle('hot',n>0);
};
window.renderHudDate=function(){
  const b=$('hud-d'),d=getDeadlines().filter(z=>z.date>=TODAY).sort((a,z)=>a.date.localeCompare(z.date))[0];
  b.style.display=d?'':'none';if(!d)return;
  const n=Math.max(0,Math.round((new Date(d.date+'T12:00:00')-new Date(TODAY+'T12:00:00'))/864e5));
  $('hud-dn').textContent=n||'!';$('hud-dt').textContent=n?(n===1?'day':'days'):'today';$('hud-dl').textContent=d.label;
  b.classList.toggle('soon',n<=7);
  b.setAttribute('aria-label','Next deadline: '+d.label+', '+(n?n+' days left':'today')+'. Show all deadlines');
};

// ── PRAYER ROW: one tap per prayer ──
window.renderPrayers=function(){
  const el=$('prays'),P=hsPrayers();if(!el)return;
  el.innerHTML='';$('prayer-strip').style.display=P?'none':'';
  // only prayer or quiet time so far: keep offering a way to fill the board
  const subs=getSubjs(),only=!!P&&subs.length===1&&(subs[0].tasks||[]).length===P.items.length;
  $('start-nudge').innerHTML=only?'<div class="bnudge"><span>Next, add your daily quests.</span><button class="btn bp" onclick="openQuestBuilder()">Build my quests</button><button class="btn ba" onclick="hsLoadStarter()">Use a ready-made plan</button></div>':'';
  if(!P){if(getPrayerCfg().kind!=='islam')$('prayer-strip').innerHTML='';return;}
  el.classList.toggle('six',P.items.length>5);
  const d=getDD(),now=new Date(),next=P.items.find(p=>p.at&&p.at>now);
  P.items.forEach(p=>{
    const on=!!d.checks[P.sid+':r:'+p.idx],b=mk('button','pry'+(on?' on':'')+(p===next?' next':'')+(!on&&p.at&&p.at<=now?' due':''));
    b.setAttribute('aria-pressed',on);b.setAttribute('aria-label',p.label+(p.time?' '+p.time:''));
    b.innerHTML='<b>'+x(p.label)+'</b><span>'+(on?'✓':x(p.time.replace(/\s*[AP]M/i,'')))+'</span>';
    if(just===P.sid+':r:'+p.idx&&!on)b.classList.add('lost');
    b.onclick=()=>hsFinish(P.sid,p.idx,'r');el.appendChild(b);
  });
};

// ── THE QUEST WINDOW: every task of the day, in sections, always in the same place ──
const HEADS=['Do first','Do next','If there is time'];
let tapped='',tapAt=0;
// Ticks a task and lets its row, its section and the window react to it.
window.hsFinish=(sid,idx,type)=>{just=sid+':'+type+':'+idx;toggleTask(sid,idx,type,null);just=null;};
let wasDay=null;
function showDay(st){
  const q=$('qw'),p=st.tot?st.done/st.tot:0,won=p>=1;window.hsDay=p;
  q.style.setProperty('--p',p*100+'%');q.classList.toggle('won',won);
  q.querySelector('h2').textContent=won?'Quest complete':'Quest info';q.querySelector('.qw-i').textContent=won?'✓':'!';
  if(wasDay!==null&&p>wasDay){q.classList.remove('hit');void q.offsetWidth;q.classList.add('hit');
    if(won&&window.hsWave){const r=q.getBoundingClientRect();hsWave(r.left+r.width/2,r.top+r.height/2,'gold');}}
  wasDay=p;
}
function row(s,t){
  const r=mk('div','fr'+(t.done?' dn':'')),key=s.id+':'+t.type+':'+t.idx;r.style.setProperty('--sc',s.color);
  if(just===key)r.classList.add(t.done?'just':'lost');
  const cb=mk('div','cb'+(t.done?' on':''));cb.innerHTML=t.done?CHK:'';
  cb.tabIndex=0;cb.setAttribute('role','checkbox');cb.setAttribute('aria-checked',!!t.done);cb.setAttribute('aria-label',t.text);
  const tt=mk('span','tt');tt.innerHTML='<span>'+x(t.text)+'</span>';
  const go=()=>{if(tapped===key&&Date.now()-tapAt<350)return;tapped=key;tapAt=Date.now();hsFinish(s.id,t.idx,t.type);}; // a double tap counts once
  cb.onclick=tt.onclick=go;
  cb.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat)cb.click();}};
  const sn=mk('em','fs');sn.textContent=t.done?'+'+getCfg().xpPerTask+' XP':s.name;
  const m=mk('button','fm');m.textContent='⋯';m.title='Edit, move, delete or do now';m.setAttribute('aria-label','Options for '+t.text);
  m.onclick=()=>openEdit(s.id,t.type,t.idx);
  r.append(cb,tt,sn,m);return r;
}
window.renderFocus=function(active,info,pick){
  if(active)last={active,info,pick};else if(!last)return;
  ({active,info,pick}=last);
  const P=hsPrayers(),isP=(s,t)=>!!P&&P.sid===s.id&&t.type==='r'&&P.items.some(p=>p.idx===t.idx);
  const isNow=(s,t)=>!!pick&&pick.s.id===s.id&&pick.t.type===t.type&&pick.t.idx===t.idx;
  const panel=$('panel-today'),list=$('focus'),nu=$('nextup'),more=$('qmore'),foot=$('tfoot');
  const here=panel.classList.contains('active'),all=view==='all'||!active.length;
  document.body.classList.toggle('fit',here&&!all&&!full);
  panel.classList.toggle('v-all',all);panel.classList.toggle('v-none',!active.length);panel.classList.remove('v-full');
  $('dk-all').classList.toggle('on',view==='all');$('dk-all').setAttribute('aria-pressed',view==='all');
  $('prays').after(nu);list.innerHTML='';more.style.display='none';panel.classList.remove('tight','tighter');
  const st=stats();$('qw-s').textContent=!st.tot?'No quests planned for today.':st.done===st.tot?'Daily quest complete.':'Daily quest: '+(st.tot-st.done)+' of '+st.tot+' left';
  showDay(st);renderRoadStrip();renderClock();
  if(all||!here)return;
  const G=T_GROUPS.map((g,i)=>({h:HEADS[i],r:active.filter(g.f).flatMap(s=>info.get(s.id).allT.filter(t=>!isP(s,t)).map(t=>({s,t,now:isNow(s,t)})))})).filter(g=>g.r.length);
  const total=G.reduce((n,g)=>n+g.r.length,0),doneN=G.reduce((n,g)=>n+g.r.filter(z=>z.t.done).length,0);
  nu.classList.toggle('lost',!!pick&&just===pick.s.id+':'+pick.t.type+':'+pick.t.idx);
  const phone=innerWidth<=640;const wide=!phone&&list.offsetWidth>=640;list.style.columnCount=wide&&total>7?2:1;
  const build=(withDone,limit)=>{
    $('prays').after(nu);list.innerHTML='';let n=0,hid=0,fin=0;
    G.forEach(g=>{
      const rows=[];g.r.forEach(z=>{if(z.t.done&&!withDone){hid++;fin++;return;}if(z.now){rows.push(nu);return;}if(n>=limit){hid++;return;}n++;rows.push(row(z.s,z.t));});
      if(!rows.length)return;
      const h=mk('h3','qh'),d=g.r.filter(z=>z.t.done).length;const full1=d===g.r.length;h.innerHTML='<span>'+(G.length===1?'Today':g.h)+'</span><i>'+(full1?'Cleared':d+'/'+g.r.length)+'</i>';h.classList.toggle('clr',full1);if(full1&&just&&g.r.some(z=>z.s.id+':'+z.t.type+':'+z.t.idx===just))h.classList.add('just');
      const first=mk('div','qf');first.append(h,rows.shift());list.append(first,...rows); // a heading never ends a column alone
    });
    more.style.display=hid||full?'':'none';more.textContent=full?'Show less':'Show '+hid+(fin===hid?' finished':' more');return hid;
  };
  const over=()=>foot.getBoundingClientRect().bottom+scrollY+(phone?document.querySelector('.tabs').offsetHeight:0)+4-innerHeight;
  function fitRows(lim){ // a finished day keeps showing what was finished
    build(keep,lim);const most=keep?total:total-doneN;
    for(let o;(o=over())>0&&lim>2;){lim=Math.max(2,Math.min(lim,most)-Math.max(1,Math.floor(o/46)));build(keep,lim);}
    if(over()>0)document.body.classList.remove('fit'); // still too tall (small phone, long names): scroll instead of hiding the buttons under the tab bar
  }
  const cap=Math.ceil(innerHeight/26)*(wide?2:1),keep=doneN===total; // more rows than this can never fit, so do not even try
  if(!full&&total>cap){list.style.columnCount=wide?2:1;panel.classList.add('tight','tighter');fitRows(cap);return;}
  build(true,99999);
  if(full&&over()<=0){full=false;more.style.display='none';document.body.classList.add('fit');}
  if(full){panel.classList.add('v-full');return;} // set after measuring: it makes the dock stick to the screen
  if(over()<=0)return;
  if(wide){list.style.columnCount=2;if(over()<=0)return;} // a second column before anything is squeezed or hidden
  panel.classList.add('tight');if(over()<=0)return;
  panel.classList.add('tighter');if(over()<=0)return;
  fitRows(total);
};
window.hsMore=()=>{full=!full;renderFocus();if(!full)scrollTo(0,0);};
window.setView=v=>{if(v==='all')hsOpened();view=v;full=false;editTask=null;renderBoard();scrollTo(0,0);};
function renderClock(){
  const s=stats(),w=$('qw-w'),left=s.tot-s.done;w.style.display=left?'':'none';if(!left)return;
  const e=new Date();const m=Math.max(0,1440-e.getHours()*60-e.getMinutes()),h=Math.floor(m/60);
  w.innerHTML='<b>Warning</b> Quests fail at midnight, '+(h?h+' h ':'')+(m%60)+' min left';
}
setInterval(()=>{if(last&&!document.hidden)renderClock();},30000);

// A task's options open in a sheet; in "All subjects" it is edited in place.
window.renderEditSheet=function(){
  const b=$('edit-body'),on=!!document.querySelector('#sh-edit.on');
  const E=editTask,s=E&&getSubjs().find(z=>z.id===E.sid);
  b.innerHTML='';
  if(!s||view==='all'){if(on)hsSheet(null);return;}
  b.appendChild(makeEditRow(s,{type:E.type,idx:E.idx}));
  const r=mk('div','ed-x'),now=mk('button','btn ba'),del=mk('button','btn br db x'),key=E.sid+':'+E.type+':'+E.idx;
  if(!getDD().checks[key]&&(E.type==='e'||dueOn((s.tasks||[])[E.idx],TODAY))){
    now.textContent='Do this now';now.onclick=()=>{nowKey=key;nuSkip.delete(key);editTask=null;renderBoard();};r.appendChild(now);}
  del.textContent=E.type==='r'?'Delete for good':'Remove';
  del.onclick=()=>{const before=snapToday();delTask(E.sid,E.idx,E.type);offerUndo('Task deleted',before);};
  r.appendChild(del);b.appendChild(r);
  if(!on)hsSheet('edit');
};

// ── CURRENT ROADMAP STEP ──
function renderRoadStrip(){
  const el=$('rstrip'),n=rmNow(getRM());el.style.display=n.topic?'':'none';if(!n.topic)return;
  el.innerHTML='<span>Roadmap</span><b>'+x(n.topic.name)+'</b><i>Open</i>';
}

// ── ADD A TASK ──
let addType='today',addSid=null;
function fillAdd(){
  const P=hsPrayers(),subs=getSubjs().filter(s=>s.active),sel=$('ad-s');sel.innerHTML='';
  if(!subs.some(s=>s.id===addSid))addSid=(subs.find(s=>!P||s.id!==P.sid)||subs[0]||{}).id||null;
  subs.forEach(s=>{const o=mk('option');o.value=s.id;o.textContent=s.name;o.selected=s.id===addSid;sel.appendChild(o);});
  const nw=mk('option');nw.value='__new';nw.textContent='+ New subject';sel.appendChild(nw);if(!subs.length)nw.selected=true;
  sel.style.display=subs.length?'':'none';$('ad-sl').style.display=subs.length?'':'none';$('ad-new').style.display=subs.length?'none':'';$('ad-none').style.display=subs.length?'none':'';
  document.querySelectorAll('#ad-t .tb').forEach(b=>{const on=b.dataset.k===addType;b.className='tb'+(on?' '+b.dataset.c:'');b.setAttribute('aria-pressed',on);});
}
window.quickAdd=function(){
  const i=$('ad-i'),v=i.value.trim();if(!v){i.focus();return;}
  addSid=$('ad-s').value;if(!addSid)return;
  if(addSid==='__new'){ // a new subject, named right here
    const nm=$('ad-new').value.trim().slice(0,40);if(!nm){sysAlert('Give the new subject a name, like Study or Fitness.');$('ad-new').focus();return;}
    const subs=getSubjs(),have=subs.find(s=>s.name.trim().toLowerCase()===nm.toLowerCase());
    if(have){have.active=true;addSid=have.id;}else{addSid='s'+Date.now().toString(36);subs.push({id:addSid,name:nm,color:COLORS[subs.length%COLORS.length],priority:'HIGH',active:true,tasks:[]});}
    setSubjs(subs);renderSList();$('ad-new').value='';fillAdd(); // the new subject is now picked in the list, for the next task too
  }
  i.value='';i.focus();addTask(addSid,v,addType);
  if(addType!=='tmr')sysAlert('Added to '+(getSubjs().find(s=>s.id===addSid)||{}).name+'.');
};

// ── SETTINGS: a menu, and one page per topic ──
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
const MENU=[
  ['Your data',[['data','Backup and restore',()=>{const d=_g('hs:lastExport',null);return d?'Last backup '+d:'No backup yet';}],['clear','Clear subjects',()=>'Start a new plan, keep your XP']]],
  ['Your plan',[['subjects','Subjects and tasks',()=>plural(getSubjs().length,'subject')],['deadlines','Deadlines',()=>plural(getDeadlines().filter(d=>d.date>=TODAY).length,'deadline')+' ahead'],['habits','Bad habits',()=>plural(getBadHabits().length,'habit')],['setup','Quick setup',()=>'Quest builder or a ready-made plan']]],
  ['The app',[['profile','Profile and effects',()=>getCfg().hunterName||'Hunter'],['sound','Sounds',()=>hsSoundLabel()],['prayer','Prayer and quiet time',()=>hsMomentsLabel()],['remind','Reminders',()=>'']]]
];
// one line icon per setting, drawn in the rank colour by CSS
const SET_IC={data:'<path d="M12 3v11m0 0-4-4m4 4 4-4M4 16v4h16v-4"/>',clear:'<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v4h4"/>',
  subjects:'<path d="M4 6h3M10 6h10M4 12h3M10 12h10M4 18h3M10 18h7"/>',deadlines:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  habits:'<path d="M12 3 2.5 20h19L12 3z"/><path d="M12 10v4M12 17v.5"/>',setup:'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.5-6 8-6s7 1.5 8 6"/>',sound:'<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  prayer:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',remind:'<path d="M6 16v-5a6 6 0 1 1 12 0v5l2 2H4l2-2z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'};
const setIc=k=>'<em class="set-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(SET_IC[k]||'')+'</svg></em>';
// how long since the last backup, so the header can nudge before data is lost
function setBackup(){
  const d=_g('hs:lastExport',null);if(!d)return{cls:'warn',txt:'No backup yet'};
  const n=Math.round((new Date(TODAY)-new Date(d))/864e5);
  return n>7?{cls:'warn',txt:'Last backup '+n+' days ago'}:{cls:'ok',txt:n<1?'Backed up today':'Backed up '+plural(n,'day')+' ago'};
}
function renderSetMenu(){
  const el=$('set-menu');el.innerHTML='';
  const bk=setBackup(),top=mk('div','set-top');
  top.innerHTML='<div class="set-top-h"><span class="qw-i">!</span><h2>System settings</h2></div><p>Everything here is saved only on this device. Back up once a week so you never lose your progress.</p>';
  const chip=mk('button','set-chip '+bk.cls);chip.innerHTML='<i></i>'+x(bk.txt)+(bk.cls==='warn'?'<span>Back up now</span>':'');
  chip.onclick=()=>{openSetting(document.querySelector('[data-set=data]'));hsSound('open');playEnter($('panel-settings'));};top.appendChild(chip);el.appendChild(top);
  MENU.forEach(([h,rows],gi)=>{const m=mk('div','menu');m.style.setProperty('--i',gi);m.innerHTML='<div class="menu-h"><h3>'+h+'</h3></div>';
    rows.forEach(([k,n,d])=>{const b=mk('button','menu-r');b.dataset.open=k;b.innerHTML=setIc(k)+'<b>'+n+'</b><span>'+x(d())+'</span><i>›</i>';b.onclick=()=>{openSetting(document.querySelector('[data-set='+k+']'));hsSound('open');playEnter($('panel-settings'));};m.appendChild(b);});
    el.appendChild(m);});
}
window.openSetting=card=>{
  const p=$('panel-settings');p.classList.toggle('in',!!card);
  p.querySelectorAll('[data-set]').forEach(c=>c.classList.toggle('open',c===card));
  if(card){const t=card.querySelector('.stit');if(t&&!t.querySelector('.set-ic'))t.insertAdjacentHTML('afterbegin',setIc(card.dataset.set));}
  if(card&&card.dataset.set==='sound')renderSoundSettings();
  if(card){scrollTo(0,0);hsOpened();}else renderSetMenu();
};
(window.HS_HOOKS=window.HS_HOOKS||[]).push(()=>{
  openSetting(null);
  document.querySelectorAll('#ad-t .tb').forEach(b=>b.onclick=()=>{addType=b.dataset.k;fillAdd();});
  $('ad-i').onkeydown=e=>{if(e.key==='Enter')quickAdd();};
  let t,wasW=innerWidth;
  const refit=()=>{clearTimeout(t);if((innerWidth<=640)!==(wasW<=640)){wasW=innerWidth;renderFocus();return;} // phone rotated: at once
    wasW=innerWidth;t=setTimeout(()=>renderFocus(),120);};
  addEventListener('resize',refit);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refit();});
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>renderFocus());
  renderFocus();
});

// ── FIRST VISIT: a name, then daily prayer or quiet time. Each is asked once; answered or
// skipped, it never comes back. Both can be changed in Settings. ──
window.hsNeedsName=()=>!_g('hs:nameAsked',false)&&getCfg().hunterName===DEFAULT_CFG.hunterName;
window.hsNeedsFaith=()=>!_g('hs:faithAsked',false)&&getPrayerCfg().kind==='none';
window.askFirst=function(){
  if(!(hsNeedsName()||hsNeedsFaith())||document.querySelector('.ask'))return;
  let named='';
  const o=mk('div','sys-modal ask'),q=s=>o.querySelector(s);
  const close=()=>{document.removeEventListener('keydown',key,true);o.remove();if(named&&window.hsBanner)hsBanner('WELCOME, HUNTER',named);
    if(window.hsBoardEmpty&&hsBoardEmpty())setTimeout(()=>{if(!document.querySelector('.sys-modal'))openQuestBuilder();},named?1500:250);};
  const frame=(title,body)=>{o.innerHTML='<section class="qw" role="dialog" aria-modal="true" aria-labelledby="ask-t"><header class="qw-h"><span class="qw-i">!</span><h2 id="ask-t">'+title+'</h2></header>'+body+'</section>';};
  let skip=close;
  const faith=()=>{
    if(!hsNeedsFaith()){close();return;}
    frame('Your daily practice','<p class="ask-p">Do you follow a religion, or want some quiet time?<br>The System will add it to your day.</p>'
      +'<div class="ask-g">'+hsKinds().map(([k,n])=>'<button class="btn ba" data-k="'+k+'">'+x(n)+'</button>').join('')+'<button class="btn ba" data-k="own">Something else</button></div>'
      +'<button class="btn bp" id="ask-no">No, thanks</button><p class="ask-s">Optional and private. It stays on this device, and you can change it any time in Settings.</p>');
    skip=()=>{_s('hs:faithAsked',true);close();};
    q('#ask-no').onclick=skip;
    o.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{const k=b.dataset.k;_s('hs:faithAsked',true);close();
      if(k==='own'){openMoments();const z=$('pt-kind');z.value='own';z.dispatchEvent(new Event('change'));return;}
      if(hsPickMoments(k))sysAlert('Added to the top of Today. Change it any time in Settings.');});
    q('[data-k]').focus({preventScroll:true});
  };
  const name=()=>{
    frame('System message','<p class="ask-p">A new Hunter has been detected.<br>What should the System call you?</p>'
      +'<input class="inf" id="ask-n" type="text" maxlength="30" autocomplete="off" aria-label="Your name" placeholder="Your name">'
      +'<div class="ask-b"><button class="btn ba" id="ask-s">Skip</button><button class="btn bp" id="ask-y">Save name</button></div>');
    const inp=q('#ask-n');
    const save=()=>{const n=inp.value.trim();if(!n){inp.focus();return;}
      const c=getCfg();c.hunterName=n;setCfg(c);_s('hs:nameAsked',true);named=n;renderCard();loadCfgForm();faith();};
    skip=()=>{_s('hs:nameAsked',true);faith();};
    q('#ask-s').onclick=()=>skip();q('#ask-y').onclick=save;inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();save();}};
    inp.focus({preventScroll:true});
  };
  const key=e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();skip();}
    else if(e.key==='Tab'){const f=[...o.querySelectorAll('input,button')],k=f.indexOf(document.activeElement)+(e.shiftKey?-1:1);e.preventDefault();f[(k+f.length)%f.length].focus();}
  };
  document.addEventListener('keydown',key,true);document.body.appendChild(o);
  hsNeedsName()?name():faith();
};
HS_HOOKS.push(()=>{if(hsNeedsName()||hsNeedsFaith())setTimeout(()=>{const b=document.querySelector('.boot');setTimeout(askFirst,b?2300:0);},300);}); // after the start-up screen
})();
