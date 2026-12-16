// ════════════════════════════════════════════════════════
//  HUNTER SYSTEM  v16  (app/ project: see README.md)
//  Fully offline · localStorage · export/import backup
//  v14: safe import, midnight rollover, undo, skip, shortcuts,
//       phone tab bar, weekly review, backup reminder
// ════════════════════════════════════════════════════════

const DEFAULT_CFG={hunterName:'HUNTER01',subtitle:'Active · Solo Hunter',xpPerTask:25,xpPerBadHabit:15,xpPerStep:100};

// Multiple deadlines — each: {id, label, date, subtext, icon, color}. Ships empty.
const DEFAULT_DEADLINES=[];
const getDeadlines=()=>_g('hs:deadlines',JSON.parse(JSON.stringify(DEFAULT_DEADLINES)));
const setDeadlines=v=>_s('hs:deadlines',v);
let dlColor=null;

// Bad habits — things you're trying to avoid. Checking one off means it happened that day.
// Ships empty; you define your own from Settings.
const DEFAULT_BADHABITS=[];
const getBadHabits=()=>_g('hs:badhabits',JSON.parse(JSON.stringify(DEFAULT_BADHABITS)));
const setBadHabits=v=>_s('hs:badhabits',v);
const getBadChecks=(date)=>_g('hs:bad:'+(date||TODAY),[]);
const setBadChecks=(v,date)=>{dropUndo();return _s('hs:bad:'+(date||TODAY),v);};
let bhColor=null;

// One-time migration: fold the old single cfg.deadline into the new list, if one was set.
function migrateLegacyDeadline(){
  if(_g('hs:deadlineMigrated',false))return;
  try{
    const raw=localStorage.getItem('hs:cfg');
    if(raw){
      const cfg=JSON.parse(raw);
      if(cfg.deadline&&cfg.deadline.date){
        const list=getDeadlines();
        list.push({id:'dl_'+Date.now(),label:cfg.deadline.label||'Deadline',date:cfg.deadline.date,subtext:cfg.deadline.subtext||'',icon:'⏳',color:COLORS[3]});
        setDeadlines(list);
      }
    }
  }catch{}
  _s('hs:deadlineMigrated',true);
}

// Ships with ZERO subjects and ZERO tasks — you build your own board from Settings → Subjects.
// Name subjects anything: Workout, Code, Reading, Running, whatever fits your goals.
const DEFAULT_SUBJECTS=[];

const COLORS=['#3B82F6','#8B5CF6','#06B6D4','#F59E0B','#10B981','#EF4444','#F472B6','#FB923C','#6B7280','#A78BFA'];
const RANKS=['E','D','C','B','A','S','SS','SSS','National','Monarch'];
const THRESHOLDS=[0,500,1500,3000,5000,8000,12000,17000,23000,30000];
const RC={E:'#9CA3AF',D:'#4ADE80',C:'#60A5FA',B:'#A78BFA',A:'#FBBF24',S:'#F87171',SS:'#F472B6',SSS:'#FB923C',National:'#EAB308',Monarch:'#8B5CF6'};

// ── INFINITE RANK PROGRESSION ────────────────────────────
// Ranks 0-9 are the named tiers above (E → Monarch). Past that, rank never dead-ends:
// Monarch II..X (numerals), then Monarch AA, AB, AC... (spreadsheet-style letters), forever.
// Each tier also needs more XP than the last — always harder to reach the next one.
function colLetters(n){ // n>=1 -> A, B, ... Z, AA, AB...
  let s='';
  while(n>0){n--;s=String.fromCharCode(65+(n%26))+s;n=Math.floor(n/26);}
  return s;
}
function rankNameForIndex(i){
  if(i<RANKS.length)return RANKS[i];
  const extra=i-RANKS.length;
  const roman=['II','III','IV','V','VI','VII','VIII','IX','X'];
  if(extra<roman.length)return 'Monarch '+roman[extra];
  return 'Monarch '+colLetters(extra-roman.length+1);
}
// XP threshold for a given rank index (0-based). Beyond Monarch, each gap grows by 1000 more than the last.
function thresholdForIndex(i){
  if(i<THRESHOLDS.length)return THRESHOLDS[i];
  let cum=THRESHOLDS[THRESHOLDS.length-1],k=1;
  for(let idx=THRESHOLDS.length;idx<=i;idx++){cum+=7000+1000*k;k++;}
  return cum;
}
function rankIndexForXP(xp){
  if(!isFinite(xp)||xp<0)xp=0; // corrupted/Infinity/NaN XP can never reach the loop below
  if(xp<THRESHOLDS[THRESHOLDS.length-1]){
    for(let j=THRESHOLDS.length-1;j>=0;j--)if(xp>=THRESHOLDS[j])return j;
    return 0;
  }
  let cum=THRESHOLDS[THRESHOLDS.length-1],idx=THRESHOLDS.length-1,k=1;
  while(xp>=cum+(7000+1000*k)){cum+=(7000+1000*k);idx++;k++;if(k>1e6)break;}
  return idx;
}

// ── INFINITE LEVELING ────────────────────────────────────
// Level 1 starts at 0 XP. Each level requires more XP than the last (LEVEL_BASE * level),
// so it's always harder to reach the next one, forever — no cap.
const LEVEL_BASE=100;
function levelForXP(xp){
  const X=xp/LEVEL_BASE;
  return Math.max(1,Math.floor((1+Math.sqrt(1+8*X))/2));
}
function levelStartXP(lvl){return Math.round(LEVEL_BASE*(lvl-1)*lvl/2);}
function levelEndXP(lvl){return Math.round(LEVEL_BASE*lvl*(lvl+1)/2);}

function stats(){
  const subjs=getSubjs(),d=getDD(),xp=(getCfg().xpPerTask)||25,bhxp=(getCfg().xpPerBadHabit)??15;
  let tot=0,done=0;
  subjs.filter(s=>s.active).forEach(s=>{
    dueIdx(s).forEach(i=>{tot++;if(d.checks[s.id+':r:'+i])done++;});
    (d.extras||[]).filter(e=>e.subjectId===s.id).forEach((_,i)=>{tot++;if(d.checks[s.id+':e:'+i])done++;});
  });
  const badCount=getBadChecks().length;
  // rawTodXP can go negative if bad-habit penalties outweigh what you earned today — that's
  // what actually gets saved and permanently counted toward your total, so excessive bad
  // habits really do eat into accumulated XP, not just cancel out today's own number.
  const rawTodXP=done*xp-badCount*bhxp;
  const fXP=window.hsFocusXP||(()=>0); // finished focus sessions (js/panels.js), kept apart like roadmap XP
  const rmAllXP=rmXPOn()+fXP(),todXP=Math.max(0,rawTodXP+rmXPOn(TODAY)+fXP(TODAY)); // what's DISPLAYED for "today" — this alone never shows negative
  const pastXP=getHist().filter(h=>h.date!==TODAY).reduce((a,h)=>a+(h.xp||0),0);
  const totXP=Math.max(0,pastXP+rawTodXP+rmAllXP); // grand total floors at 0 overall, but a bad-enough day can pull it down
  const ri=rankIndexForXP(totXP);
  const rank=rankNameForIndex(ri);
  const curT=thresholdForIndex(ri),nextT=thresholdForIndex(ri+1);
  const pct=Math.max(0,Math.min(100,Math.round(((totXP-curT)/(nextT-curT))*100)));
  const level=levelForXP(totXP);
  const lvStart=levelStartXP(level),lvEnd=levelEndXP(level);
  const levelPct=Math.max(0,Math.min(100,Math.round(((totXP-lvStart)/(lvEnd-lvStart))*100)));
  return{done,tot,todXP,totXP,rank,pct,nextRank:rankNameForIndex(ri+1),xp,level,levelPct,levelXpToNext:Math.max(0,lvEnd-totXP),badCount,rawTodXP};
}
const CHK='<svg viewBox="0 0 12 12"><polyline points="1.5,6 4.5,9.5 10.5,2.5"/></svg>';
// Formats a Date using its LOCAL calendar components (not toISOString, which is UTC-based).
function localDateStr(d){
  const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),day=String(d.getDate()).padStart(2,'0');
  return `${y}-${m}-${day}`;
}
// TODAY rolls over at LOCAL midnight for whoever's device this runs on — every date
// calculation in this file consistently uses local Date methods to match (never UTC),
// so there's no local/UTC mixing anywhere, which is what caused bugs in the UTC variant.
const TODAY=localDateStr(new Date());
function dayBefore(dateStr){
  const d=new Date(dateStr+'T00:00:00');
  d.setDate(d.getDate()-1);
  return localDateStr(d);
}

const shownDone=new Set();
const notesExpanded=new Set();
let historyPrevOpen=false;
let nsColor=COLORS[0],editId=null,editClr=null;

// ── STORAGE ──────────────────────────────────────────────
const _g=(k,fb)=>{try{const v=localStorage.getItem(k);return v!==null?JSON.parse(v):fb;}catch{return fb;}};
let _storageWarned=false;
function _storageFailWarn(){
  if(_storageWarned)return; // only warn once per session — this can fail repeatedly, don't spam alerts
  _storageWarned=true;
  sysAlert('⚠️ Could not save — your browser storage may be full. Recent changes might not have been saved. Export a backup now if you can, and consider clearing old data.');
}
const _s=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{_storageFailWarn();}};
const _ss=(k,v)=>{try{localStorage.setItem(k,v);}catch{_storageFailWarn();}};
const _gs=(k,fb)=>{try{return localStorage.getItem(k)||fb;}catch{return fb;}};

const getCfg=()=>{
  const c={...DEFAULT_CFG,...(_g('hs:cfg',null)||{})},t=Number(c.xpPerTask),b=Number(c.xpPerBadHabit);
  c.xpPerTask=t>0&&isFinite(t)?t:DEFAULT_CFG.xpPerTask;c.xpPerBadHabit=b>=0&&isFinite(b)?b:DEFAULT_CFG.xpPerBadHabit;const q=Number(c.xpPerStep);c.xpPerStep=q>=0&&isFinite(q)&&c.xpPerStep!==null?q:DEFAULT_CFG.xpPerStep;
  return c;
};
const setCfg=v=>_s('hs:cfg',v);
const getSubjs=()=>_g('hs:subjs',JSON.parse(JSON.stringify(DEFAULT_SUBJECTS)));
const setSubjs=v=>{dropUndo();_s('hs:subjs',v);const d=_g('hs:d:'+TODAY,null);if(d){d.snap=taskSnap(v);_s('hs:d:'+TODAY,d);}};
// A base task can be limited to weekdays: {text, days:[1,3,5]} (0 = Sunday). No days = every day.
const DAY_N=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const dueOn=(t,ds)=>!Array.isArray(t.days)||!t.days.length||t.days.includes(new Date(ds+'T12:00:00').getDay());
const dueIdx=(s,ds)=>(s.tasks||[]).map((t,i)=>dueOn(t,ds||TODAY)?i:-1).filter(i=>i>=0);
const daysLabel=t=>!Array.isArray(t.days)||!t.days.length||t.days.length===7?'':[1,2,3,4,5,6,0].filter(d=>t.days.includes(d)).map(d=>DAY_N[d]).join(' ');
// A day with tasks in the app but none planned for that weekday is a rest day: it never breaks a streak.
function isRestDay(ds){const s=getSubjs().filter(z=>z.active&&(z.tasks||[]).length);return s.length>0&&s.every(z=>!dueIdx(z,ds).length);}
function prevQuestDay(ds){let d=dayBefore(ds);for(let i=0;i<7&&isRestDay(d);i++)d=dayBefore(d);return d;}
const streakContinues=(last,ds)=>!!last&&last<ds&&last>=prevQuestDay(ds);
function taskSnap(subjs){return (subjs||getSubjs()).filter(s=>s.active).map(s=>({id:s.id,n:(s.tasks||[]).length,due:dueIdx(s)}));}
const getDD=()=>_g('hs:d:'+TODAY,{checks:{},extras:[]});
const setDD=v=>{dropUndo();v.snap=taskSnap();_s('hs:d:'+TODAY,v);};
const getTmr=()=>_g('hs:tmr',[]);
const setTmr=v=>_s('hs:tmr',v);
const getHist=()=>_g('hs:hist',[]);
const getStreak=()=>_g('hs:streak',0);
const getLast=()=>_gs('hs:last','');

// Live streak: today's in-progress activity counts immediately, not just after saving/rollover.
// This only affects the DISPLAYED number — the stored hs:streak value is only ever
// written by saveDay() or the auto-recovery safety net, so nothing here can corrupt it.
function liveStreak(){
  const base=getStreak();
  const last=getLast();
  if(last===TODAY)return base; // today already officially closed out
  const{done}=stats();
  if(done<=0)return base; // no activity yet today — don't inflate
  if(streakContinues(last,TODAY))return base+1; // continuing an existing streak
  return 1; // streak had broken, but today's activity starts a fresh one
}
const getNoteLog=(date)=>_g('hs:nlog:'+(date||TODAY),[]);
const setNoteLog=(v,date)=>_s('hs:nlog:'+(date||TODAY),v);

// All hs: keys (for export/import/reset)
function getAllHsKeys(){
  try{return Object.keys(localStorage).filter(k=>k.startsWith('hs:'));}catch{return [];}
}

// ── DATA MANAGEMENT ──────────────────────────────────────

// Export: downloads a JSON file with everything
function exportData(){
  const data={};
  getAllHsKeys().forEach(k=>{
    try{data[k]=JSON.parse(localStorage.getItem(k));}
    catch{data[k]=localStorage.getItem(k);}
  });
  data['__exported__']=new Date().toISOString();
  data['__version__']=1;
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  a.download='hunter_backup_'+TODAY+'.json';
  document.body.appendChild(a);a.click();
  setTimeout(()=>{document.body.removeChild(a);URL.revokeObjectURL(url);},1000);
  _s('hs:lastExport',TODAY);renderBackupNudge();
}

// v14: nudge to back up when it's been a week (data only lives in this browser).
function renderBackupNudge(){
  const el=document.getElementById('backup-nudge');if(!el)return;
  const last=_g('hs:lastExport',null),snooze=_g('hs:backupSnooze',null);
  const age=last?Math.round((new Date(TODAY+'T12:00:00')-new Date(last+'T12:00:00'))/864e5):null;
  if(snooze===TODAY||(last&&age<7)||(!last&&getHist().length<3)){el.innerHTML='';return;}
  el.innerHTML='<div class="bnudge"><span>'+(last?'Last backup was '+age+' days ago.':'You have never made a backup.')+'<em class="bn-why"> Your data only lives in this browser.</em></span>'
    +'<button class="btn bp" onclick="exportData()">Back up now</button>'
    +'<button class="bn-x" title="Remind me tomorrow" onclick="_s(\'hs:backupSnooze\',TODAY);renderBackupNudge()">&times;</button></div>';
}

// Which shape each known persistent key should have — used to catch corrupted/hand-edited
// backups before they're written, instead of writing garbage that crashes the app later.
const IMPORT_SHAPE={
  'hs:subjs':'array','hs:hist':'array','hs:deadlines':'array','hs:badhabits':'array',
  'hs:dreams':'array','hs:goals':'array','hs:quotes':'array','hs:tmr':'array',
  'hs:cfg':'object','hs:roadmap':'object','hs:rmxp':'object','hs:focus':'object','hs:streak':'number'
};
function importShapeOk(key,value){
  const expected=IMPORT_SHAPE[key];
  if(!expected)return true; // dynamic/per-date keys and flags aren't enumerable — accept as-is
  if(expected==='array')return Array.isArray(value);
  if(expected==='object')return value!==null&&typeof value==='object'&&!Array.isArray(value);
  if(expected==='number')return typeof value==='number'&&!isNaN(value);
  return true;
}

// Cleans an imported backup so a hand-edited or shared file can't inject markup or script:
// only safe key names, colors must be hex, ids/dates limited to plain characters.
const safeId=v=>String(v).replace(/[^\w-]/g,'_');
function sanitizeImport(data,keys){
  const isHex=v=>typeof v==='string'&&/^#[0-9a-fA-F]{3,8}$/.test(v);
  const clean=(v,prop,key)=>{
    if(Array.isArray(v))return v.map(z=>(typeof z==='string'&&key.startsWith('hs:bad:'))?safeId(z):clean(z,null,key));
    if(v&&typeof v==='object'){
      const o={};
      Object.keys(v).forEach(p=>{
        let pv=v[p];
        if(p==='checks'&&pv&&typeof pv==='object'&&!Array.isArray(pv)){
          const c={};Object.keys(pv).forEach(ck=>{const parts=ck.split(':');parts[0]=safeId(parts[0]);c[parts.join(':')]=!!pv[ck];});o[p]=c;return;
        }
        if(p==='color'&&pv!=null&&!isHex(pv))pv='#8B5CF6';
        else if((p==='id'||p==='subjectId')&&typeof pv==='string')pv=safeId(pv);
        else if((p==='date'||p==='passedOn')&&typeof pv==='string')pv=pv.replace(/[^\d-]/g,'');
        o[p]=clean(pv,p,key);
      });
      return o;
    }
    return v;
  };
  return keys.filter(k=>/^hs:[\w:.-]+$/.test(k)).filter(k=>k!=='hs:last'||/^\d{4}-\d{2}-\d{2}$/.test(String(data[k]))).map(k=>{
    const v=data[k];
    if(typeof v==='string')return[k,k==='hs:last'||k.startsWith('hs:n:')?v:JSON.stringify(v)];
    return[k,JSON.stringify(clean(v,null,k))];
  });
}

// Import: loads a backup JSON and reloads the page
async function importData(input){
  const file=input.files[0];if(!file)return;
  // A setup file picked here by mistake: add it instead of replacing everything.
  try{const txt=await file.text();if(window.hsIsSetup&&hsIsSetup(txt)){input.value='';hsLoadSetup(txt);return;}}catch{}
  if(!(await sysConfirm('This will replace your current data with the backup. Continue?'))){input.value='';return;}
  const reader=new FileReader();
  reader.onload=e=>{
    try{
      const data=JSON.parse(e.target.result);
      // Validate it looks like a hunter backup
      const keys=Object.keys(data).filter(k=>k.startsWith('hs:'));
      if(!keys.length){sysAlert('This file does not look like a valid Hunter System backup.');input.value='';return;}
      // Check each known key's shape before writing anything — reject the whole import if a
      // core collection is corrupted, rather than silently loading broken data that crashes later.
      const badKeys=keys.filter(k=>!importShapeOk(k,data[k]));
      if(badKeys.length){
        sysAlert('This backup looks corrupted — these fields aren\'t shaped correctly: '+badKeys.join(', ')+'. Nothing was imported, your current data is untouched.');
        input.value='';return;
      }
      // v14: clean the backup first, keep a copy of the current data, and put it back
      // if anything fails while writing — an import can no longer leave you with nothing.
      const entries=sanitizeImport(data,keys);
      const snapshot=getAllHsKeys().map(k=>[k,localStorage.getItem(k)]);
      try{
        getAllHsKeys().forEach(k=>localStorage.removeItem(k));
        // Strings (like hs:last) are written raw — they are read back with getItem(), not JSON.parse().
        entries.forEach(([k,v])=>localStorage.setItem(k,v));
      }catch(err){
        try{getAllHsKeys().forEach(k=>localStorage.removeItem(k));snapshot.forEach(([k,v])=>localStorage.setItem(k,v));}catch{}
        sysAlert('Import failed — browser storage is probably full. Your previous data was put back; nothing changed.');
        input.value='';return;
      }
      sysAlert('Backup loaded successfully. Reloading...');hsSound('clear');
      setTimeout(()=>location.reload(),900);
    }catch{sysAlert('Could not read file. Make sure it\'s a valid Hunter System .json backup.');input.value='';}
  };
  reader.readAsText(file);
}

// Reset everything
async function resetAll(){
  if(!(await sysConfirm('RESET EVERYTHING?\n\nThis deletes all XP, rank, history, subjects, tasks, streak, and notes.\n\nExport a backup first if you want to recover later.\n\nCannot be undone.')))return;
  getAllHsKeys().forEach(k=>localStorage.removeItem(k));
  sysAlert('All data cleared. Reloading...');
  // nothing may be saved again before the page reloads; the short wait lets the power-down be heard
  document.body.inert=true;setTimeout(()=>{getAllHsKeys().forEach(k=>localStorage.removeItem(k));location.reload();},hsSoundLabel()==='On'?1500:300);
}

// Reset subjects only
async function resetSubjsOnly(){
  if(!(await sysConfirm('Clear all subjects and their tasks?\n\nPast days keep their XP and history. Anything you ticked today is removed.')))return;
  setSubjs(JSON.parse(JSON.stringify(DEFAULT_SUBJECTS)));setTmr([]);setDD({checks:{},extras:[]});refreshSavedToday();renderTmr();
  editId=null;editClr=null;
  renderSList();renderBoard();renderCard();renderSealed();
}

// Migrate legacy single-blob notes (hs:n:<date>) into the new append-only log format.
// Runs once; existing notes become a single unstamped entry so nothing is lost.
function migrateLegacyNotes(){
  if(_g('hs:notesMigrated',false))return;
  try{
    Object.keys(localStorage).forEach(k=>{
      if(k.startsWith('hs:n:')){
        const date=k.slice(5);
        const val=localStorage.getItem(k);
        if(val&&val.trim()){
          const existing=_g('hs:nlog:'+date,[]);
          if(!existing.length)_s('hs:nlog:'+date,[{t:'',text:val}]);
        }
      }
    });
  }catch{}
  _s('hs:notesMigrated',true);
}

// ── INIT ─────────────────────────────────────────────────
// SAFETY NET: any past day's raw checkbox data that never got explicitly saved
// (i.e. the day rolled over before you clicked "Save & close day") gets automatically
// promoted into permanent history here, before it's ever at risk of being cleaned up.
// This runs every time the app loads, so progress can no longer be silently lost
// just because a day passed without a manual save.
function autoCommitPastDays(){
  const hist=getHist();
  const savedDates=new Set(hist.map(h=>h.date));
  const subjs=getSubjs(),cfg=getCfg();
  const pending=[];
  try{
    Object.keys(localStorage).forEach(k=>{
      if(!k.startsWith('hs:d:'))return;
      const date=k.slice(5);
      if(date===TODAY||savedDates.has(date))return;
      let dd;try{dd=JSON.parse(localStorage.getItem(k));}catch{return;}
      if(!dd||!dd.checks)return;
      pending.push({date,dd});
    });
  }catch{}
  if(!pending.length)return 0;
  pending.sort((a,b)=>a.date.localeCompare(b.date)); // oldest first, so streak math stays correct

  let recovered=0;
  pending.forEach(({date,dd})=>{
    let tot=0,done=0;
    const bySubject=[];
    // Use ALL subjects here (not just currently-active ones) — if a subject was sealed
    // after you worked in it but before this day got recovered, its checkbox data is
    // still real and shouldn't silently vanish just because it's inactive now.
    subjs.forEach(s=>{
      let sDone=0,sTot=0;
      // v14: prefer the snapshot saved with that day; older records fall back to today's list
      const snapRow=dd.snap?dd.snap.find(z=>z.id===s.id):null;
      const due=dd.snap?(snapRow?(Array.isArray(snapRow.due)?snapRow.due:Array.from({length:snapRow.n||0},(_,i)=>i)):[]):dueIdx(s,date);
      for(const i of due){tot++;sTot++;if(dd.checks[s.id+':r:'+i]){done++;sDone++;}}
      (dd.extras||[]).filter(e=>e.subjectId===s.id).forEach((_,i)=>{tot++;sTot++;if(dd.checks[s.id+':e:'+i]){done++;sDone++;}});
      if(sTot>0)bySubject.push({id:s.id,name:s.name,color:s.color,done:sDone,total:sTot});
    });
    if(tot===0)return; // nothing was ever on the board that day — nothing to recover
    const badChecks=getBadChecks(date);
    const badHabits=getBadHabits().filter(h=>badChecks.includes(h.id)).map(h=>({id:h.id,name:h.name,icon:h.icon,color:h.color}));
    const xp=done*(cfg.xpPerTask||25)-badHabits.length*(cfg.xpPerBadHabit??15); // raw, can be negative
    const notesLog=getNoteLog(date);
    const notes=notesLog.map(n=>n.text).join('\n');
    const h2=getHist();
    h2.push({date,done,total:tot,xp,notes,notesLog,bySubject,badHabits,badCount:badHabits.length,autoRecovered:true});
    _s('hs:hist',h2);
    // Keep the streak counter honest for the recovered date — but only days with real
    // activity should extend it. A recorded "0 done" day still shows correctly in
    // History/Stats, but must NOT count as a streak day (checkStreakGap will correctly
    // treat it as a gap the next time the app loads).
    if(done>0){
      const last=getLast();
      if(streakContinues(last,date))_s('hs:streak',getStreak()+1);
      else if(last!==date)_s('hs:streak',1);
      if(!last||date>last)_ss('hs:last',date);
    }
    recovered++;
  });
  return recovered;
}

// Catches the case autoCommitPastDays can't: a day with truly ZERO interaction never gets
// an hs:d: key at all, so there's nothing for auto-recovery to find or process there — the
// streak would otherwise just sit frozen at its last value forever, ignoring the gap.
function checkStreakGap(){
  const last=getLast();
  if(!last||last===TODAY)return; // never used before, or already up to date today
  if(last<TODAY&&!streakContinues(last,TODAY))_s('hs:streak',0); // last known activity isn't yesterday — streak broke
}

// Damaged saved data (a hand-edited backup, a browser crash) must never stop the app from opening.
// Runs once at start-up: keeps everything readable, drops only the broken parts, and puts the
// untouched original next to it as hsr:damaged:<key>.
const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v),realDay=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(new Date(v+'T12:00:00'));
const REPAIR=(()=>{
  let n=0;const id=p=>p+Date.now().toString(36)+(n++),txt=(v,f='')=>typeof v==='string'?v:typeof v==='number'&&isFinite(v)?String(v):f,num=v=>Number.isFinite(Number(v))&&v!==null&&typeof v!=='object'?Number(v):0;
  const list=f=>v=>(Array.isArray(v)?v:[]).filter(isObj).map(f).filter(Boolean),col=(v,f)=>/^#[0-9a-f]{3,8}$/i.test(v||'')?v:f,uniq=(l,p)=>{const u=new Set();return l.map(z=>{let k=txt(z.id);if(!k||u.has(k))k=id(p);u.add(k);return{...z,id:k};});};
  const notes=list(e=>txt(e.text)?{...e,t:txt(e.t),text:txt(e.text)}:null),cards=(p,k)=>v=>uniq(list(c=>txt(c[k])?{...c,[k]:txt(c[k]),icon:txt(c.icon,'⭐'),...(k==='title'?{desc:txt(c.desc)}:{author:txt(c.author)})}:null)(v),p);
  return{
    'hs:subjs':v=>uniq(list(s=>({...s,name:txt(s.name)||'Subject',color:col(s.color,'#3B82F6'),priority:['CRITICAL','HIGH','KEEP_ALIVE','NORMAL'].includes(s.priority)?s.priority:'HIGH',active:!!s.active,
      tasks:(Array.isArray(s.tasks)?s.tasks:[]).map(t=>typeof t==='string'?{text:t}:t).filter(t=>isObj(t)&&txt(t.text).trim()).map(t=>{const o={...t,text:txt(t.text)};if(o.days!==undefined){o.days=(Array.isArray(o.days)?o.days:[]).filter(d=>Number.isInteger(d)&&d>=0&&d<7);if(!o.days.length)delete o.days;}return o;})}))(v),'s'),
    'hs:hist':list(h=>realDay(h.date)?{...h,done:num(h.done),total:num(h.total),xp:num(h.xp),notes:txt(h.notes),notesLog:notes(h.notesLog),bySubject:list(b=>({...b,name:txt(b.name),done:num(b.done),total:num(b.total)}))(h.bySubject),badHabits:list(b=>b)(h.badHabits),badCount:num(h.badCount)}:null),
    'hs:deadlines':v=>uniq(list(d=>realDay(d.date)?{...d,label:txt(d.label)||'Deadline',subtext:txt(d.subtext),icon:txt(d.icon),color:col(d.color,'#F59E0B')}:null)(v),'dl_'),
    'hs:badhabits':v=>uniq(list(b=>txt(b.name)?{...b,name:txt(b.name),icon:txt(b.icon),color:col(b.color,'#EF4444')}:null)(v),'bh_'),
    'hs:dreams':cards('d_','title'),'hs:goals':cards('g_','title'),'hs:quotes':cards('q_','quote'),
    'hs:tmr':list(t=>txt(t.text)&&txt(t.subjectId)?{...t,text:txt(t.text),subjectId:txt(t.subjectId)}:null),
    'hs:cfg':v=>isObj(v)?{...v,...(v.hunterName!==undefined?{hunterName:txt(v.hunterName,'HUNTER01')}:{}),...(v.subtitle!==undefined?{subtitle:txt(v.subtitle)}:{})}:null,
    'hs:roadmap':v=>isObj(v)&&Array.isArray(v.tracks)?{...v,tracks:uniq(list(t=>{const o={...t,name:txt(t.name)||'Roadmap',color:col(t.color,'#8B5CF6'),note:txt(t.note),
      topics:uniq(list(p=>({...p,name:txt(p.name)||'Step',goal:txt(p.goal),src:txt(p.src),status:['todo','learning','passed'].includes(p.status)?p.status:'todo'}))(t.topics),'x').map((p,i)=>({...p,n:i+1}))};
      if(o.due!==undefined&&!(isObj(o.due)&&realDay(o.due.date)))delete o.due;return o;})(v.tracks),'x')}:null,
    'hs:rmxp':v=>isObj(v)?Object.fromEntries(Object.entries(v).filter(([,e])=>isObj(e)&&realDay(e.d)&&num(e.xp)>=0)):null,
    'hs:focus':v=>isObj(v)?Object.fromEntries(Object.entries(v).filter(([d,e])=>realDay(d)&&isObj(e)&&num(e.xp)>=0&&num(e.min)>=0).map(([d,e])=>[d,{min:num(e.min),n:num(e.n),xp:num(e.xp)}])):null,
    'hs:remind':v=>isObj(v)?v:null,'hs:prayer':v=>isObj(v)?v:null,'hs:streakPrev':v=>isObj(v)?v:null,
    'hs:streak':v=>Math.max(0,Math.floor(num(v))),
    'hs:d:':v=>isObj(v)?{...v,checks:isObj(v.checks)?v.checks:{},extras:list(e=>txt(e.text)&&txt(e.subjectId)?{...e,text:txt(e.text),subjectId:txt(e.subjectId)}:null)(v.extras),...(v.snap!==undefined?{snap:list(z=>z)(v.snap)}:{})}:null,
    'hs:bad:':v=>(Array.isArray(v)?v:[]).filter(z=>typeof z==='string'),'hs:nlog:':notes
  };
})();
function repairStorage(){
  let fixed=0;
  // Healthy: nothing that was saved would be lost or changed. Missing optional fields are not damage.
  const healthy=(a,b)=>{if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
    return(!Array.isArray(a)||a.length===b.length)&&Object.keys(a).every(k=>healthy(a[k],b[k]));};
  getAllHsKeys().forEach(k=>{
    const raw=localStorage.getItem(k);let next;
    if(k==='hs:last'){if(raw===''||realDay(raw))return;next=null;}
    else{
      const f=REPAIR[k]||REPAIR[(k.match(/^hs:(?:d|bad|nlog):/)||[''])[0]];if(!f)return;
      let v;try{v=JSON.parse(raw);next=f(v);}catch{next=null;}
      if(next!==null&&healthy(v,next)){if(JSON.stringify(next)!==JSON.stringify(v))_s(k,next);return;} // only missing parts were filled in
    }
    try{localStorage.setItem('hsr:damaged:'+k,raw);}catch{}
    if(next===null)localStorage.removeItem(k);else _s(k,next);fixed++;
  });
  return fixed;
}
function init(){
  let fixed=0;try{fixed=repairStorage();}catch(e){console.error('repair failed',e);}
  // Device sync was removed in v15.3: erase the GitHub token and state it kept in this browser.
  try{Object.keys(localStorage).filter(k=>k.startsWith('hsync:')).forEach(k=>localStorage.removeItem(k));}catch{}
  migrateLegacyNotes();
  migrateLegacyDeadline();
  // Guarantee today leaves a trace the moment the app opens, even with zero interaction —
  // otherwise a day where nothing was checked off produces no hs:d: key at all, and
  // tomorrow's auto-recovery has nothing to find, silently skipping that day everywhere
  // (History, Stats, heatmap) instead of correctly showing it as "0 done".
  if(localStorage.getItem('hs:d:'+TODAY)===null)setDD({checks:{},extras:[]});
  const recoveredCount=autoCommitPastDays();
  checkStreakGap();
  if(!_g('hs:tp:'+TODAY,false)){
    const tmr=getTmr();
    if(tmr.length){const d=getDD();d.extras=[...(d.extras||[]),...tmr];setDD(d);setTmr([]);}
    _s('hs:tp:'+TODAY,true);
  }
  try{Object.keys(localStorage).forEach(k=>{
    if((k.startsWith('hs:d:')||k.startsWith('hs:tp:'))&&!k.endsWith(TODAY)){
      const ds=k.split(':').pop();
      if(ds&&(new Date(TODAY)-new Date(ds))>3*86400000)localStorage.removeItem(k);
    }
  });}catch{}
  syncRmXP(); // steps finished before roadmaps gave XP still count
  renderCD();renderCard();renderBoard();renderTmr();renderSealed();renderDreams();renderBadHabits();
  loadCfgForm();renderSList();renderDeadlines();renderBadHabitSettings();renderBackupNudge();
  document.getElementById('nta').value='';
  setInterval(renderCD,60000);
  (window.HS_HOOKS||[]).forEach(f=>{try{f();}catch(e){console.error('start-up hook failed',e);}});
  if(fixed)console.info('Hunter System: repaired '+fixed+' saved value(s). Originals are kept under hsr:damaged:');
  if(recoveredCount>0)sysAlert('Recovered '+recoveredCount+' day'+(recoveredCount===1?'':'s')+' of progress that hadn\'t been saved. Check History — they\'re marked "auto-recovered."');
}

// ── COMPUTE ──────────────────────────────────────────────
// (stats() now lives up top, next to the infinite rank/level system it depends on)

// ── RENDER COUNTDOWN ─────────────────────────────────────
const dlDays=date=>Math.max(0,Math.ceil((new Date(date+'T00:00:00')-new Date())/86400000));
const dlUrg=n=>n<=0?'u-now':n<=3?'u-crit':n<=7?'u-soon':n<=31?'u-near':'u-far';
// the live countdown in the open Deadlines sheet: days, hours, minutes, seconds
function dlTick(){const el=document.getElementById('cd-live');if(!el)return;const up=getDeadlines().filter(d=>d.date>=TODAY).sort((a,b)=>a.date.localeCompare(b.date))[0];if(!up){el.textContent='';return;}
  const end=new Date(up.date+'T00:00:00');end.setDate(end.getDate()+1); // a deadline lasts to the end of its day
  const ms=end-new Date(),s=Math.max(0,Math.floor(ms/1000)),p=n=>String(n).padStart(2,'0'),hms=p(Math.floor(s/3600)%24)+':'+p(Math.floor(s/60)%60)+':'+p(s%60);
  el.textContent=up.date===TODAY?hms+' left today':Math.floor(s/86400)+'d  '+hms+' left';}
setInterval(()=>{if(document.querySelector('#sh-dates.on'))dlTick();},1000);

function renderCD(){
  renderHudDate();
  const cdc=document.getElementById('cdc');
  const moreEl=document.getElementById('cd-more');
  const all=getDeadlines();
  const upcoming=all.filter(d=>d.date>=TODAY).sort((a,b)=>a.date.localeCompare(b.date));

  if(!upcoming.length){
    if(cdc)cdc.style.display='none';
    if(moreEl)moreEl.innerHTML='';
    return;
  }
  if(cdc)cdc.style.display='flex';

  // v18: the next deadline as a live red countdown; how red depends on how close it is
  const near=upcoming[0],days=dlDays(near.date),u=dlUrg(days),C=2*Math.PI*54,fill=Math.max(.04,1-Math.min(days,30)/30);
  if(cdc){cdc.className='dl-hero '+u;
    cdc.innerHTML='<div class="dl-ring"><svg viewBox="0 0 128 128" aria-hidden="true"><circle class="dl-rb" cx="64" cy="64" r="54"/><circle class="dl-rf" cx="64" cy="64" r="54" style="stroke-dasharray:'+C.toFixed(1)+';stroke-dashoffset:'+(C*(1-fill)).toFixed(1)+'"/></svg>'
      +'<div><b class="cdn" id="cdn">'+days+'</b><i>'+(days?(days===1?'day':'days'):'today')+'</i></div></div>'
      +'<div class="dl-main"><span class="dl-tag">'+(days<=3?'Critical':days<=7?'This week':'Next deadline')+'</span><b class="dl-name">'+x((near.icon&&near.icon!=='⏳'?near.icon+' ':'')+(near.label||'Deadline'))+'</b>'
      +'<span class="dl-date">'+new Date(near.date+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long',year:'numeric'})+'</span>'
      +(near.subtext?'<span class="dl-note">'+x(near.subtext)+'</span>':'')+'<span class="dl-live" id="cd-live"></span></div>';
    dlTick();}

  // every other upcoming deadline on a timeline, grouped by how soon; nothing folded away
  const rest=upcoming.slice(1);
  if(!moreEl)return;
  if(!rest.length){moreEl.innerHTML='';return;}
  const groups=[['This week',d=>d<=7],['This month',d=>d<=31],['Later',()=>true]],seen=new Set();
  moreEl.innerHTML=groups.map(([h,f])=>{const g=rest.filter(dl=>!seen.has(dl)&&f(dlDays(dl.date)));g.forEach(dl=>seen.add(dl));if(!g.length)return'';
    return '<h4 class="dl-gh">'+h+'<span>'+g.length+'</span></h4>'+g.map((dl,i)=>{const n=dlDays(dl.date);
      return '<div class="dl-row '+dlUrg(n)+'" style="--i:'+Math.min(i,12)+'"><i class="dl-dot"></i><div class="dl-rt"><b>'+x((dl.icon&&dl.icon!=='⏳'?dl.icon+' ':'')+dl.label)+'</b><span>'+new Date(dl.date+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric'})+(dl.subtext?' · '+x(dl.subtext):'')+'</span></div><span class="dl-d">'+(n?n+'<small>'+(n===1?'day':'days')+'</small>':'Today')+'</span></div>';}).join('');}).join('');
}

// ── RENDER CARD ───────────────────────────────────────────
function renderCard(){
  const cfg=getCfg(),{done,tot,todXP,totXP,rank,pct,nextRank,level,levelPct,levelXpToNext}=stats();
  const c=RC[rank]||(rank.startsWith('Monarch')?RC.Monarch:'#9CA3AF'),dp=tot?Math.round((done/tot)*100):0;
  document.getElementById('h-name').textContent=cfg.hunterName||'HUNTER';
  document.getElementById('h-sub').textContent=cfg.subtitle||'';
  document.getElementById('rd').textContent=rank;document.getElementById('rd').style.color=c;
  document.getElementById('lvd').textContent='Lv. '+level;
  document.getElementById('lvb').style.width=levelPct+'%';
  document.getElementById('lvbw').title=levelXpToNext+' XP to Lv. '+(level+1);
  document.getElementById('txl').textContent=totXP+' XP total';
  document.getElementById('nr').textContent=nextRank;
  document.getElementById('rp').textContent=pct+'%';
  document.getElementById('rb').style.cssText='width:'+Math.min(pct,100)+'%;background:'+c;
  document.getElementById('dxl').textContent='Today: '+todXP+' XP';
  document.getElementById('dpl').textContent=done+' / '+tot+' quests';
  document.getElementById('db2').style.width=dp+'%';
  document.getElementById('s1').textContent=done+'/'+tot;
  document.getElementById('s2').textContent=liveStreak();
  document.getElementById('s3').textContent=todXP;
  renderHud();
}

// ── RENDER BOARD ─────────────────────────────────────────
// ── TODAY v2: priority groups + Next up ──────────────────
const openSubj=new Map(),addOpen=new Set(),shownOther=new Set(),addDraft=new Map();let hobbyOpen=null,editTask=null;
const T_GROUPS=[
  {t:'🔴 Critical',d:'Do these first',c:'#EF4444',f:s=>s.priority==='CRITICAL'},
  {t:'🔵 High',d:'Next, once critical is done',c:'#3B82F6',f:s=>s.priority==='HIGH'},
  {t:'⚪ Hobbies & maintenance',d:'Only after the main blocks',c:'#94A3B8',f:s=>s.priority!=='CRITICAL'&&s.priority!=='HIGH',hobby:true}
];
function subjInfo(s,d){
  const rec=s.tasks||[],ext=(d.extras||[]).filter(e=>e.subjectId===s.id);
  const allT=[
    ...dueIdx(s).map(i=>({text:rec[i].text,type:'r',idx:i,days:daysLabel(rec[i]),done:!!d.checks[s.id+':r:'+i]})),
    ...ext.map((t,i)=>({text:t.text,type:'e',idx:i,done:!!d.checks[s.id+':e:'+i],extra:true}))
  ];
  const doneL=allT.filter(t=>t.done),undone=allT.filter(t=>!t.done);
  const other=rec.map((t,i)=>({text:t.text,type:'r',idx:i,days:daysLabel(t),other:true})).filter(t=>!dueOn(rec[t.idx],TODAY));
  return {allT,doneL,undone,other,tot:allT.length,done:doneL.length,all:allT.length>0&&!undone.length};
}
const nuSkip=new Set(); // v14: tasks skipped in "Next quest" this session
let nowKey=null; // v17: a task chosen with "Do this now"
function pickNext(active,info){
  const P=hsPrayers(),all=[];
  T_GROUPS.forEach(g=>active.filter(g.f).forEach(s=>info.get(s.id).undone.forEach(t=>
    all.push({s,t,g,k:s.id+':'+t.type+':'+t.idx,pray:!!P&&P.sid===s.id&&t.type==='r'&&P.items.some(p=>p.idx===t.idx)}))));
  const own=all.find(c=>c.k===nowKey);if(own)return own;nowKey=null;
  // Prayers have their own row with times, so they only come up here when nothing else is left.
  const rest=all.filter(c=>!c.pray),c=rest.length?rest:all;if(!c.length)return null;
  const n=c.find(z=>!nuSkip.has(z.k));if(n)return n;
  c.forEach(z=>nuSkip.delete(z.k)); // everything left was skipped — start the cycle over
  return c[0];
}
function renderNextUp(pick,any,tot){
  const el=document.getElementById('nextup');if(!el)return;
  el.innerHTML='';if(!any)return;
  const box=mk('div','nu'+(pick?'':' fin')),L=mk('div','');
  if(!pick&&!tot){ // active subjects, but nothing to do today
    L.innerHTML=isRestDay(TODAY)
      ?'<div class="nl">Rest day</div><div class="nt">No quests planned for today</div><div class="ns">Your streak is safe. Recover, Hunter.</div>'
      :'<div class="nl">No quests yet</div><div class="nt">Add your first task</div><div class="ns">Press Add task below.</div>';
    box.appendChild(L);el.appendChild(box);return;
  }
  if(!pick){
    L.innerHTML='<div class="nl">Quest cleared</div><div class="nt">Every task is complete</div><div class="ns">Reward: '+(tot*getCfg().xpPerTask)+' XP. Write one line, then close the day.</div>';
    const cl=mk('button','nb'),w=mk('div','nbw');cl.textContent='Close day';cl.dataset.sheet='log';w.appendChild(cl);box.appendChild(L);box.appendChild(w);el.appendChild(box);return;
  }
  L.innerHTML='<div class="nl">Do now <span>'+x(pick.s.name)+'</span></div><div class="nt">'+x(pick.t.text)+'</div>';
  const b=mk('button','nb');b.textContent='✓ Done';
  b.onclick=()=>hsFinish(pick.s.id,pick.t.idx,pick.t.type);
  const sk=mk('button','nb nb2');sk.textContent='Skip';sk.title='Show a different quest';
  sk.onclick=()=>{nowKey=null;nuSkip.add(pick.s.id+':'+pick.t.type+':'+pick.t.idx);renderBoard();};
  const bw=mk('div','nbw');bw.appendChild(sk);bw.appendChild(b);
  box.appendChild(L);box.appendChild(bw);el.appendChild(box);
}
function renderBoard(){
  const subjs=getSubjs(),d=getDD(),board=document.getElementById('board');
  // Re-drawing must not lose what someone is typing: remember the focused field, restore it after.
  const foc=document.activeElement,fk=foc&&foc.dataset&&foc.closest('#board,#sh-edit')?foc.dataset.fk:null,pos=fk&&foc.type==='text'?foc.selectionStart:null;
  if(fk)setTimeout(()=>{const f=document.querySelector('[data-fk="'+fk+'"]');if(f&&document.activeElement!==f){f.focus({preventScroll:true});if(pos!==null)try{f.setSelectionRange(pos,pos);}catch{}}},0);
  board.innerHTML='';
  const active=subjs.filter(s=>s.active);
  if(!active.length){
    board.innerHTML=subjs.length
      ?'<div style="color:var(--text3);font-size:13px;padding:1rem 0 .5rem">No active subjects. Go to <strong style="color:var(--text2)">Settings → Subjects</strong> to add or activate some.</div>'
      :'<div class="card qb-start"><div class="stit">No quests yet</div><div class="info-txt">Tell the System what you want to level up. It takes about two minutes, and you can change everything later.</div><div class="btn-row"><button class="btn bp" onclick="openQuestBuilder()">Build my quests</button><button class="btn ba" onclick="hsLoadStarter()">Use a ready-made plan</button></div><div class="qb-links"><button class="lk" onclick="openMoments()">Add prayer or quiet time</button><button class="lk" onclick="openSetupGuide()">I have a setup file</button></div></div>';
    renderNextUp(null,false);renderPrayers();renderFocus(active,new Map(),null);renderEditSheet();return;
  }
  const info=new Map(active.map(s=>[s.id,subjInfo(s,d)]));
  const pick=pickNext(active,info);
  renderNextUp(pick,true,[...info.values()].reduce((n,i)=>n+i.tot,0));
  renderPrayers();renderFocus(active,info,pick);renderEditSheet();
  const mainDone=!pick||pick.g.hobby;
  T_GROUPS.forEach(g=>{
    const list=active.filter(g.f);if(!list.length)return;
    let tot=0,dn=0;list.forEach(s=>{const i=info.get(s.id);tot+=i.tot;dn+=i.done;});
    const isOpen=g.hobby?(hobbyOpen===null?mainDone:hobbyOpen):true;
    const gh=mk('div','gh'+(g.hobby?' tg':''));
    gh.innerHTML='<div><div class="gt" style="color:'+g.c+'">'+(g.hobby?(isOpen?'▾ ':'▸ '):'')+g.t+'</div><div class="gd">'+g.d+'</div></div><div class="gs">'+dn+'/'+tot+'</div>';
    if(g.hobby)gh.onclick=()=>{hobbyOpen=!isOpen;renderBoard();};
    board.appendChild(gh);
    if(!isOpen)return;
    list.forEach(s=>{
      const i=info.get(s.id);
      const open=openSubj.has(s.id)?openSubj.get(s.id):(pick&&pick.s.id===s.id);
      const wrap=mk('div','sc'+(open?'':' cl'));wrap.style.borderLeft='3px solid '+s.color;
      const hdr=mk('div','sch');
      hdr.innerHTML='<div class="scn"><span class="chev">'+(open?'▾':'▸')+'</span><div class="dot" style="background:'+s.color+'"></div>'+x(s.name)+'</div><span class="scc" style="color:'+(i.all?s.color:'var(--text3)')+'">'+i.done+'/'+i.tot+(i.all?' ✓':'')+'</span>';
      hdr.onclick=()=>{openSubj.set(s.id,!open);renderBoard();};
      wrap.appendChild(hdr);
      const pg=mk('div','scp');pg.innerHTML='<div style="width:'+(i.tot?Math.round(i.done/i.tot*100):0)+'%;background:'+s.color+'"></div>';wrap.appendChild(pg);
      if(open){
        if(s.warning){const w=mk('div','wb');w.textContent='⚠ '+s.warning;wrap.appendChild(w);}
        if(!i.tot){const es=mk('div','es');es.textContent=i.other.length?'Nothing planned for today.':'No tasks yet — add yours below ↓';wrap.appendChild(es);}
        i.undone.forEach(t=>wrap.appendChild(makeRow(s,t,false)));
        if(i.doneL.length){
          const showDone=shownDone.has(s.id);
          const link=mk('button','sd-link');
          link.textContent=(showDone?'▲ Hide':'▼ Show')+' '+i.doneL.length+' completed';
          link.onclick=()=>{shownDone.has(s.id)?shownDone.delete(s.id):shownDone.add(s.id);renderBoard();};
          wrap.appendChild(link);
          if(showDone)i.doneL.forEach(t=>wrap.appendChild(makeRow(s,t,true)));
        }
        if(i.other.length){
          const on=shownOther.has(s.id),link=mk('button','sd-link');
          link.textContent=(on?'▲ Hide':'▼ Show')+' '+i.other.length+' for other days';
          link.onclick=()=>{on?shownOther.delete(s.id):shownOther.add(s.id);renderBoard();};
          wrap.appendChild(link);
          if(on)i.other.forEach(t=>wrap.appendChild(makeRow(s,t,false)));
        }
        if(addOpen.has(s.id))wrap.appendChild(makeAddArea(s.id));
        else{const a=mk('button','addlnk');a.textContent='+ Add task';a.onclick=()=>{addOpen.add(s.id);renderBoard();const f=document.querySelector('[data-fk="add-'+s.id+'"]');if(f)f.focus();};wrap.appendChild(a);}
      }
      board.appendChild(wrap);
    });
  });
}

function makeRow(s,t,done){
  const{idx,type,text}=t;
  if(editTask&&hsView()==='all'&&editTask.sid===s.id&&editTask.type===type&&editTask.idx===idx)return makeEditRow(s,t);
  const row=mk('div','tr'+(t.other?' other':''));
  const cb=mk('div','cb'+(done?' on':''));cb.innerHTML=done?CHK:'';
  const tt=mk('span','tt'+(done?' done':''));
  tt.innerHTML=x(text)+(t.days?'<span class="ttag">['+x(t.days)+']</span>':'')+(t.extra?'<span class="ttag">[today]</span>':'')+(t.other?'':'<span class="txp">+'+getCfg().xpPerTask+' XP</span>');
  if(!t.other){
    const go=()=>toggleTask(s.id,idx,type,row);
    cb.onclick=go;tt.onclick=go;
    cb.tabIndex=0;cb.setAttribute('role','checkbox');cb.setAttribute('aria-checked',done);cb.setAttribute('aria-label',text);
    cb.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat)cb.click();}};
  }else cb.style.visibility='hidden';
  const eb=mk('button','db ed');eb.innerHTML='<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/></svg>';eb.title='Edit, move or choose days';eb.setAttribute('aria-label','Edit '+text);
  eb.onclick=e=>{e.stopPropagation();openEdit(s.id,type,idx);};
  const db=mk('button','db x');db.innerHTML='&times;';db.setAttribute('aria-label','Delete '+text);
  db.title=type==='r'?'Delete this task for good':'Remove (today only)';
  db.onclick=e=>{e.stopPropagation();const before=snapToday();delTask(s.id,idx,type);offerUndo('Task deleted',before);};
  row.appendChild(cb);row.appendChild(tt);row.appendChild(eb);row.appendChild(db);
  return row;
}

// ── EDIT A TASK: text, weekdays, order, subject ──
function openEdit(sid,type,idx){
  const s=getSubjs().find(z=>z.id===sid);if(!s)return;
  const t=type==='r'?(s.tasks||[])[idx]:(getDD().extras||[]).filter(e=>e.subjectId===sid)[idx];if(!t)return;
  editTask={sid,type,idx,text:t.text,days:Array.isArray(t.days)&&t.days.length?t.days.slice():[0,1,2,3,4,5,6],to:sid};
  // make sure the row is visible, wherever the task is listed
  if(hsView()==='all'){openSubj.set(sid,true);const g=T_GROUPS.find(z=>z.f(s));if(g&&g.hobby)hobbyOpen=true;
  if(getDD().checks[sid+':'+type+':'+idx])shownDone.add(sid);if(type==='r'&&!dueOn(t,TODAY))shownOther.add(sid);}
  renderBoard();
  const f=document.querySelector('[data-fk="edit"]');if(f){f.focus();f.select();}
}
function closeEdit(){editTask=null;renderBoard();}
function makeEditRow(s,t){
  const E=editTask,box=mk('div','te');
  const inp=mk('input','inf');inp.type='text';inp.maxLength=160;inp.value=E.text;inp.dataset.fk='edit';inp.setAttribute('aria-label','Task text');
  inp.oninput=()=>{E.text=inp.value;};
  inp.onkeydown=e=>{if(e.key==='Enter')saveEditTask();else if(e.key==='Escape'){e.stopPropagation();closeEdit();}};
  box.appendChild(inp);
  if(t.type==='r'){
    const dl=mk('div','te-days');
    [1,2,3,4,5,6,0].forEach(d=>{const b=mk('button','te-d'+(E.days.includes(d)?' on':''));b.textContent=DAY_N[d];b.setAttribute('aria-pressed',E.days.includes(d));
      b.onclick=()=>{E.days=E.days.includes(d)?E.days.filter(z=>z!==d):[...E.days,d];renderBoard();};dl.appendChild(b);});
    box.appendChild(dl);
    const r=mk('div','te-row'),sel=mk('select','slf');sel.setAttribute('aria-label','Subject');
    getSubjs().forEach(z=>{const o=mk('option');o.value=z.id;o.textContent=z.name;o.selected=z.id===E.to;sel.appendChild(o);});
    sel.onchange=()=>{E.to=sel.value;};
    const mv=(txt,by,ttl)=>{const b=mk('button','ib');b.textContent=txt;b.title=ttl;b.setAttribute('aria-label',ttl);b.onclick=()=>moveTask(by);return b;};
    r.appendChild(sel);r.appendChild(mv('↑',-1,'Move up'));r.appendChild(mv('↓',1,'Move down'));box.appendChild(r);
  }
  const ac=mk('div','te-row'),sv=mk('button','btn bp'),cn=mk('button','ib');
  sv.textContent='Save';sv.onclick=saveEditTask;cn.textContent='Cancel';cn.onclick=closeEdit;ac.appendChild(sv);ac.appendChild(cn);
  if(t.type==='e'){const b=mk('button','ib');b.textContent='Make it daily';b.onclick=()=>saveEditTask(true);ac.appendChild(b);}
  box.appendChild(ac);return box;
}
// Ticks are stored by position, so any change to the order has to carry each tick with its task.
function editBase(fn){
  const subjs=getSubjs(),d=getDD();
  const rows=new Map(subjs.map(s=>[s.id,(s.tasks||[]).map((t,i)=>({t,on:d.checks[s.id+':r:'+i]}))]));
  fn(rows);
  const nc={};Object.keys(d.checks).forEach(k=>{if(k.split(':')[1]!=='r')nc[k]=d.checks[k];});
  subjs.forEach(s=>{const l=rows.get(s.id);s.tasks=l.map(r=>r.t);l.forEach((r,i)=>{if(r.on!==undefined)nc[s.id+':r:'+i]=r.on;});});
  d.checks=nc;setSubjs(subjs);setDD(d);nuSkip.clear();nowKey=null;
}
function afterTaskChange(){refreshSavedToday();renderBoard();renderCard();renderSList();refreshStatsIfActive();}
function moveTask(by){
  const E=editTask;if(!E)return;
  editBase(rows=>{const l=rows.get(E.sid),j=E.idx+by;if(!l||j<0||j>=l.length)return;[l[E.idx],l[j]]=[l[j],l[E.idx]];E.idx=j;});
  afterTaskChange();
}
function saveEditTask(makeDaily){
  const E=editTask;if(!E)return;
  const text=E.text.trim();if(!text){const f=document.querySelector('[data-fk="edit"]');if(f)f.focus();return;}
  if(E.type==='r'){
    if(!E.days.length){sysAlert('Pick at least one day.');return;}
    const before=snapToday();
    editBase(rows=>{
      const l=rows.get(E.sid),r=l&&l[E.idx];if(!r)return;
      r.t.text=text;if(E.days.length===7)delete r.t.days;else r.t.days=E.days.slice().sort();
      if(E.to!==E.sid&&rows.has(E.to)){l.splice(E.idx,1);rows.get(E.to).push(r);}
    });
    editTask=null;afterTaskChange();offerUndo('Task updated',before);
  }else{
    const before=snapToday(),d=getDD(),own=(d.extras||[]).filter(e=>e.subjectId===E.sid)[E.idx];
    if(!own){closeEdit();return;}
    own.text=text;setDD(d);
    if(makeDaily===true){
      const on=d.checks[E.sid+':e:'+E.idx];editTask=null;delTask(E.sid,E.idx,'e');
      editBase(rows=>{const l=rows.get(E.sid);if(l)l.push({t:{text},on});});
    }
    editTask=null;afterTaskChange();offerUndo(makeDaily===true?'Now a daily task':'Task updated',before);
  }
  window.updatePrayerTasks&&updatePrayerTasks()&&renderBoard();
}

function makeAddArea(sid){
  const area=mk('div','aa');
  const tr=mk('div','tr-row');
  const types=[{k:'today',l:'Today only',c:'st'},{k:'base',l:'Every day',c:'sb'},{k:'tmr',l:'Tomorrow',c:'sm'}];
  const subj=getSubjs().find(s=>s.id===sid);
  const D=addDraft.get(sid)||{sel:subj&&(subj.tasks||[]).length?'today':'base',text:''};addDraft.set(sid,D);
  types.forEach(t=>{
    const b=mk('button','tb'+(t.k===D.sel?' '+t.c:''));b.textContent=t.l;
    b.title=t.k==='today'?'Only today':t.k==='base'?'Repeats. Edit the task later to choose weekdays.':'On tomorrow\'s board';
    b.onclick=()=>{D.sel=t.k;tr.querySelectorAll('.tb').forEach(x=>x.className='tb');b.className='tb '+t.c;};
    tr.appendChild(b);
  });
  const ar=mk('div','ar');
  const inp=mk('input','ai');inp.type='text';inp.placeholder='New task...';inp.maxLength=160;inp.value=D.text;inp.dataset.fk='add-'+sid;
  inp.oninput=()=>{D.text=inp.value;};
  const btn=mk('button','ab');btn.textContent='+ Add';
  const go=()=>{const v=inp.value.trim();if(!v){inp.focus();return;}D.text='';inp.value='';inp.focus();addTask(sid,v,D.sel);};
  btn.onclick=go;inp.onkeydown=e=>{if(e.key==='Enter')go();};
  ar.appendChild(inp);ar.appendChild(btn);
  area.appendChild(tr);area.appendChild(ar);return area;
}

// ── TOMORROW PREVIEW ─────────────────────────────────────
function renderTmr(){
  const tmr=getTmr(),wrap=document.getElementById('tq-wrap'),list=document.getElementById('tq-list');
  if(!tmr.length){wrap.style.display='none';return;}
  wrap.style.display='block';
  const subjs=getSubjs();
  list.innerHTML=tmr.map((t,i)=>{
    const sn=(subjs.find(s=>s.id===t.subjectId)||{name:t.subjectId}).name;
    return`<div class="ti"><span><span style="color:var(--text3)">[${x(sn)}]</span> ${x(t.text)}</span>
      <button style="background:none;border:none;color:var(--text3);cursor:pointer;font-size:15px;padding:0 4px" onclick="delTmr(${i})">&times;</button></div>`;
  }).join('');
}

// ── SEALED ───────────────────────────────────────────────
function renderSealed(){
  const inactive=getSubjs().filter(s=>!s.active);
  const wrap=document.getElementById('sealed-wrap');
  if(!inactive.length){wrap.style.display='none';return;}
  wrap.style.display='block';
  document.getElementById('sealed-list').innerHTML=inactive.map(s=>`<span class="spp" style="border-color:${s.color}33;color:${s.color}99">🔒 ${x(s.name)}</span>`).join('');
}

// ── TASK ACTIONS ─────────────────────────────────────────
// Keep the Stats tab's charts live-updating as things change elsewhere, instead of only
// refreshing when you switch into that tab (which was silently making XP/habit changes
// look like "nothing happened" if you were watching the Stats bars at the time).
function refreshStatsIfActive(){
  const panel=document.getElementById('panel-stats');
  if(panel&&panel.classList.contains('active'))renderStats();
}

// v14: Undo — snapshot today's board before a change, offer to put it back for 6 seconds.
const UNDO_KEYS=()=>['hs:roadmap','hs:rmxp','hs:subjs','hs:d:'+TODAY,'hs:bad:'+TODAY];
const snapToday=()=>UNDO_KEYS().map(k=>[k,localStorage.getItem(k)]);
let undoFn=null,undoTimer=null;
// Undo puts back a snapshot, so it is only valid until the next change. Without this, undoing a
// tick would also wipe a task you added right after it.
function dropUndo(){if(!undoFn)return;undoFn=null;clearTimeout(undoTimer);document.querySelectorAll('.sys-toast.has-undo .undo').forEach(b=>{if(b.textContent==='UNDO')b.closest('.sys-toast').remove();});}
function offerUndo(label,snap){
  document.querySelectorAll('.sys-toast.has-undo').forEach(t=>t.remove());
  clearTimeout(undoTimer);
  const t=document.createElement('div');t.className='sys-toast has-undo';
  const m=document.createElement('span');m.textContent=label;
  const b=document.createElement('button');b.className='undo';b.textContent='UNDO';
  undoFn=()=>{
    snap.forEach(([k,v])=>{try{
      if(localStorage.getItem(k)===v)return;
      v===null?localStorage.removeItem(k):localStorage.setItem(k,v);
    }catch{}});
    refreshSavedToday();undoFn=null;editTask=null;nuSkip.clear();nowKey=null;t.remove();
    renderBoard();renderCard();renderBadHabits();renderSList();renderSealed();refreshStatsIfActive();
    if(document.getElementById('panel-roadmap').classList.contains('active'))renderRoadmap();
  };
  b.onclick=()=>{if(undoFn)undoFn();};
  t.appendChild(m);t.appendChild(b);document.body.appendChild(t);
  requestAnimationFrame(()=>t.classList.add('on'));
  undoTimer=setTimeout(()=>{undoFn=null;t.classList.remove('on');setTimeout(()=>t.remove(),400);},6000);
}

// If today was already saved with "Save & close day", keep that saved record in step with later
// changes. The saved day is never rebuilt, so without this anything ticked afterwards was lost.
// A closed day counts for the streak only while something in it is done. Ticking or un-ticking after
// closing the day has to move the streak too, so the numbers from before today are kept.
function countToday(done){
  const last=getLast();
  if(done>0&&last!==TODAY){
    _s('hs:streakPrev',{d:TODAY,last,n:getStreak()});
    _s('hs:streak',streakContinues(last,TODAY)?getStreak()+1:1);_ss('hs:last',TODAY);
  }else if(done<=0&&last===TODAY){
    const p=_g('hs:streakPrev',null);if(!p||p.d!==TODAY)return;
    _s('hs:streak',Number(p.n)||0);if(p.last)_ss('hs:last',p.last);else localStorage.removeItem('hs:last');
  }
}
function refreshSavedToday(){
  const hist=getHist(),h=hist.find(z=>z.date===TODAY);if(!h)return;
  const{done,tot,rawTodXP}=stats(),bad=badHabitsToday();
  Object.assign(h,{done,total:tot,xp:rawTodXP,bySubject:subjectBreakdownToday(),badHabits:bad,badCount:bad.length});
  _s('hs:hist',hist);countToday(done);
}

// Compare before/after and let the System comment on the biggest thing that happened.
function react(was,sid){
  if(!window.hsBanner)return;
  const now=stats(),rk=v=>rankIndexForXP(v.totXP);
  if(rk(now)>rk(was))return hsBanner('RANK UP',now.rank+(now.rank.length<4?'-Rank':'')+' reached','gold');
  if(rk(now)<rk(was))return hsBanner('RANK LOST','Back to '+now.rank+(now.rank.length<4?'-Rank':''),'red');
  if(now.tot&&now.done===now.tot&&was.done<was.tot)return hsBanner('ALL QUESTS CLEARED','Save the day and rest, Hunter','gold');
  if(now.level>was.level)return hsBanner('LEVEL UP','Lv. '+was.level+' → Lv. '+now.level);
  if(now.level<was.level)return hsBanner('LEVEL LOST','Lv. '+was.level+' → Lv. '+now.level,'red');
  if(sid){const s=getSubjs().find(z=>z.id===sid),i=s&&subjInfo(s,getDD());if(i&&i.all&&i.tot>1)hsBanner('SUBJECT CLEARED',s.name,'green');}
}

function toggleTask(sid,idx,type,rowEl){
  const was=stats();
  const d=getDD();const k=sid+':'+type+':'+idx;
  const nowDone=!d.checks[k];d.checks[k]=nowDone;setDD(d);refreshSavedToday();
  renderCard();refreshStatsIfActive(); // instant numeric feedback, regardless of the row's own animation
  if(nowDone&&rowEl){rowEl.classList.add('vanishing');setTimeout(()=>{renderBoard();},440);}
  else{renderBoard();}
  // no Undo pop-up after a finished task: tapping it again un-ticks it (Undo stays for deleting and editing)
  react(was,nowDone?sid:null);
}

let shownBadDone=false;
function toggleBadHabit(id,rowEl){
  const before=snapToday(),was=stats();
  const checked=getBadChecks();
  const i=checked.indexOf(id);
  const nowOn=i<0;
  if(nowOn)checked.push(id);else checked.splice(i,1);
  setBadChecks(checked);refreshSavedToday();
  renderCard();refreshStatsIfActive(); // instant numeric feedback
  if(nowOn&&rowEl){rowEl.classList.add('vanishing');setTimeout(()=>{renderBadHabits();},440);}
  else{renderBadHabits();}
  if(nowOn)offerUndo('Bad habit logged',before);
  react(was,null);
}

function renderBadHabits(){
  const wrap=document.getElementById('bad-wrap');
  const el=document.getElementById('bad-list');
  const addEl=document.getElementById('bad-add');
  const countEl=document.getElementById('bad-count');
  if(!wrap||!el)return;
  const habits=getBadHabits();
  const checked=getBadChecks();
  const untouched=habits.filter(h=>!checked.includes(h.id));
  const triggered=habits.filter(h=>checked.includes(h.id));

  if(countEl)countEl.textContent=habits.length?triggered.length+'/'+habits.length:'';

  const row=h=>`<div class="tr" style="cursor:pointer" onclick="toggleBadHabit('${h.id}',this)">
      <div class="cb${checked.includes(h.id)?' on':''}" style="${checked.includes(h.id)?'background:var(--incomplete);border-color:var(--incomplete)':''}">${checked.includes(h.id)?CHK:''}</div>
      <span class="tt">${x(h.icon||'⚠️')} ${x(h.name)}${checked.includes(h.id)?'<span class="txp" style="color:var(--incomplete)">-'+((getCfg().xpPerBadHabit)??15)+' XP</span>':''}</span>
    </div>`;

  let html=untouched.map(row).join('');
  if(triggered.length){
    html+=`<button class="sd-link" onclick="shownBadDone=!shownBadDone;renderBadHabits();">${shownBadDone?'▲ Hide':'▼ Show'} ${triggered.length} triggered</button>`;
    if(shownBadDone)html+=triggered.map(row).join('');
  }
  if(!habits.length)html='<div style="color:var(--text3);font-size:12px;padding:.5rem 0">Nothing yet — add one below.</div>';
  el.innerHTML=html;

  if(addEl){
    addEl.innerHTML=`<div style="display:flex;gap:6px;margin-top:10px;padding-top:10px;border-top:1px solid var(--border)">
      <input type="text" class="icon-inp" id="bh-quick-icon" placeholder="⚠️" maxlength="8" style="width:36px;font-size:15px">
      <input type="text" class="inf" id="bh-quick-name" placeholder="Add a bad habit" maxlength="40" style="margin-bottom:0;flex:1;font-size:12px">
    </div>
    <button class="btn ba" style="margin-top:6px;width:100%" onclick="quickAddBadHabit()">+ Add</button>`;
    document.getElementById('bh-quick-name').onkeydown=e=>{if(e.key==='Enter')quickAddBadHabit();};
  }
}

function quickAddBadHabit(){
  const iconInp=document.getElementById('bh-quick-icon'),nameInp=document.getElementById('bh-quick-name');
  const icon=iconInp.value.trim()||'⚠️',name=nameInp.value.trim();
  if(!name){nameInp.focus();return;}
  const list=getBadHabits();
  list.push({id:'bh_'+Date.now(),name,icon,color:COLORS[5]});
  setBadHabits(list);
  iconInp.value='';nameInp.value='';
  renderBadHabits();renderBadHabitSettings();
}


function addTask(sid,text,type){
  if(type==='base'){const s=getSubjs();const f=s.find(s=>s.id===sid);if(f){(f.tasks=f.tasks||[]).push({text});setSubjs(s);renderSList();}}
  else if(type==='today'){const d=getDD();d.extras=[...(d.extras||[]),{subjectId:sid,text}];setDD(d);}
  else if(type==='tmr'){const t=getTmr();t.push({subjectId:sid,text});setTmr(t);renderTmr();sysAlert('Queued for tomorrow.');return;}
  refreshSavedToday();renderBoard();renderCard();refreshStatsIfActive();
}

function delTask(sid,idx,type){
  editTask=null;nowKey=null;
  if(type==='r'){
    editBase(rows=>{const l=rows.get(sid);if(l)l.splice(idx,1);});renderSList();
  }else if(type==='e'){
    const d=getDD();const allE=d.extras||[];
    // Collect this subject's extras in order, with their old check-state, then drop idx and re-key sequentially.
    const subjExtras=allE.map((e,i)=>({e,i})).filter(({e})=>e.subjectId===sid);
    const keptChecks={};let ni=0;
    subjExtras.forEach(({e},localIdx)=>{
      if(localIdx===idx)return;
      if(d.checks[sid+':e:'+localIdx])keptChecks[sid+':e:'+ni]=true;
      ni++;
    });
    const nc={};
    Object.keys(d.checks).forEach(k=>{if(!k.startsWith(sid+':e:'))nc[k]=d.checks[k];});
    Object.assign(nc,keptChecks);
    d.extras=allE.filter((e,localIdxAll)=>{
      const pos=subjExtras.findIndex(se=>se.i===localIdxAll);
      return !(e.subjectId===sid&&pos===idx);
    });
    d.checks=nc;setDD(d);nuSkip.clear();
  }
  refreshSavedToday();renderBoard();renderCard();refreshStatsIfActive();
}

function delTmr(i){const t=getTmr();t.splice(i,1);setTmr(t);renderTmr();}

// ── DAY ACTIONS ───────────────────────────────────────────
function addNoteEntry(){
  const ta=document.getElementById('nta');
  const text=ta.value.trim();
  if(!text)return;
  const log=getNoteLog();
  log.push({t:new Date().toTimeString().slice(0,5),text});
  setNoteLog(log);
  ta.value='';
  sysAlert('Log entry saved. See History for all entries.');
}

// date defaults to TODAY; also keeps a saved history record's snapshot in sync if that day was already closed
function delNoteEntry(i,date){
  const d0=date||TODAY;
  const log=getNoteLog(d0);
  log.splice(i,1);
  setNoteLog(log,d0);
  const hist=getHist();const hi=hist.findIndex(h=>h.date===d0);
  if(hi>=0){hist[hi].notesLog=log;hist[hi].notes=log.map(n=>n.text).join('\n');_s('hs:hist',hist);}
  renderHistory();
}

// Unified view of every day that has notes, merging live (unsaved) logs, saved history snapshots,
// and legacy single-blob notes. Sorted most-recent first.
function getAllNotesData(){
  const dates=new Set();
  try{Object.keys(localStorage).forEach(k=>{if(k.startsWith('hs:nlog:'))dates.add(k.slice(8));});}catch{}
  const hist=getHist(),byDate=new Map(hist.map(h=>[h.date,h]));
  hist.forEach(h=>{if(h.notes||((h.notesLog||[]).length))dates.add(h.date);});
  const rows=Array.from(dates).map(date=>{
    let entries=getNoteLog(date);
    if(!entries.length){
      const h=byDate.get(date);
      if(h&&h.notesLog&&h.notesLog.length)entries=h.notesLog;
      else if(h&&h.notes)entries=[{t:'',text:h.notes}];
    }
    return{date,entries};
  }).filter(r=>r.entries.length);
  rows.sort((a,b)=>b.date.localeCompare(a.date));
  return rows;
}

// Per-subject done/total for today, snapshotting each subject's name/color at save time
// so historical breakdowns stay accurate even if a subject is later renamed, recolored, or deleted.
function subjectBreakdownToday(){
  const subjs=getSubjs(),d=getDD();
  return subjs.filter(s=>s.active).map(s=>{
    let done=0,total=0;
    dueIdx(s).forEach(i=>{total++;if(d.checks[s.id+':r:'+i])done++;});
    (d.extras||[]).filter(e=>e.subjectId===s.id).forEach((_,i)=>{total++;if(d.checks[s.id+':e:'+i])done++;});
    return{id:s.id,name:s.name,color:s.color,done,total};
  }).filter(s=>s.total>0);
}

// Which bad habits were marked today, snapshotting name/icon/color so history stays accurate later.
function badHabitsToday(){
  const all=getBadHabits(),checked=getBadChecks();
  return all.filter(h=>checked.includes(h.id)).map(h=>({id:h.id,name:h.name,icon:h.icon,color:h.color}));
}

function saveDay(){
  const pending=document.getElementById('nta').value.trim();
  if(pending)addNoteEntry();
  const log=getNoteLog();
  const notes=log.map(n=>n.text).join('\n');
  const{done,tot,rawTodXP}=stats();
  const bySubject=subjectBreakdownToday();
  const badHabits=badHabitsToday();
  const hist=getHist();const i=hist.findIndex(h=>h.date===TODAY);
  const e={date:TODAY,done,total:tot,xp:rawTodXP,notes,notesLog:log,bySubject,badHabits,badCount:badHabits.length};
  if(i>=0)hist[i]=e;else hist.push(e);_s('hs:hist',hist);
  // Only days with real activity extend the streak — a 0-done day shouldn't count, to stay
  // consistent with autoCommitPastDays (which already enforces this for auto-recovered days).
  countToday(done);
  hsSheet(null);
  const btn=document.getElementById('sbtn');
  btn.textContent='✓ Day saved';btn.className='btn bp ok';
  setTimeout(()=>{btn.textContent='Save & close day';btn.className='btn bp';},2500);
  if(window.hsBanner){const p=tot?done/tot:0,sk=getStreak(),tail=sk>1?' · '+sk+' day streak':'';
    if(!tot)hsBanner('DAY SAVED','Rest day'+tail);
    else if(p>=1)hsBanner('PERFECT DAY',done+'/'+tot+' quests'+tail,'gold');
    else if(p>=.6)hsBanner('DAY CLEARED',done+'/'+tot+' quests'+tail,'green');
    else if(done)hsBanner('DAY SURVIVED',done+'/'+tot+' quests. Tomorrow, more.');
    else hsBanner('ZERO QUESTS','The System is disappointed','red');}
  renderCard();refreshStatsIfActive();
}

async function markAllDone(){
  if(!(await sysConfirm('Mark every remaining task as complete and save the day? This cannot be undone.')))return;
  const s=getSubjs(),d=getDD();
  s.filter(s=>s.active).forEach(s=>{
    dueIdx(s).forEach(i=>{d.checks[s.id+':r:'+i]=true;});
    (d.extras||[]).filter(e=>e.subjectId===s.id).forEach((_,i)=>{d.checks[s.id+':e:'+i]=true;});
  });
  setDD(d);renderBoard();renderCard();saveDay();
}

// ── SETTINGS ─────────────────────────────────────────────
function loadCfgForm(){
  const c=getCfg();
  document.getElementById('ci-name').value=c.hunterName||'';
  document.getElementById('ci-sub2').value=c.subtitle||'';
  document.getElementById('ci-xptask').value=c.xpPerTask??25;
  document.getElementById('ci-xpbad').value=c.xpPerBadHabit??15;
  document.getElementById('ci-xpstep').value=c.xpPerStep;
  document.getElementById('ci-fx').value=['full','calm','off'].includes(c.fx)?c.fx:'full';
}

function saveCfg(){
  const c=getCfg();
  c.hunterName=document.getElementById('ci-name').value.trim()||c.hunterName;
  c.subtitle=document.getElementById('ci-sub2').value.trim()||c.subtitle;
  const xt=parseInt(document.getElementById('ci-xptask').value,10);
  const xb=parseInt(document.getElementById('ci-xpbad').value,10);
  if(!isNaN(xt)&&xt>0)c.xpPerTask=Math.min(1000,xt);
  if(!isNaN(xb)&&xb>=0)c.xpPerBadHabit=Math.min(1000,xb);
  const xs=parseInt(document.getElementById('ci-xpstep').value,10);if(!isNaN(xs)&&xs>=0)c.xpPerStep=Math.min(1000,xs);
  c.fx=document.getElementById('ci-fx').value;
  setCfg(c);refreshSavedToday();loadCfgForm();renderCard();renderBoard();renderBadHabits();sysAlert('Saved.');hsSound('done',.5);
}

function renderSList(){
  const subjs=getSubjs(),list=document.getElementById('slist');list.innerHTML='';
  subjs.forEach(s=>{
    const wrap=mk('div');
    const row=mk('div','sjr');
    row.innerHTML=`<div class="dot" style="background:${s.color};width:10px;height:10px"></div>
      <span class="sjn" style="color:${s.active?'var(--text)':'var(--text3)'}">${x(s.name)}</span>
      <span class="sjc">${(s.tasks||[]).length} task${(s.tasks||[]).length===1?'':'s'}</span>`;
    const tg=mk('button','tgl '+(s.active?'on':'off'));tg.title=s.active?'Seal (deactivate)':'Activate';tg.onclick=()=>toggleActive(s.id);
    const eb=mk('button','ib');eb.textContent='Edit';eb.onclick=()=>startEdit(s.id);
    const db=mk('button','ib d');db.textContent='Del';db.onclick=()=>delSubj(s.id);
    row.appendChild(tg);row.appendChild(eb);row.appendChild(db);wrap.appendChild(row);
    if(editId===s.id){
      if(!editClr)editClr=s.color;
      const ep=mk('div','ep');
      const sw=COLORS.map(c=>`<div class="sw${c===editClr?' sel':''}" style="background:${c}" onclick="pickEC(this,'${c}')"></div>`).join('');
      ep.innerHTML=`<label class="il">Name</label><input type="text" class="inf" id="ei-n" value="${x(s.name)}" maxlength="40">
        <label class="il">Color</label><div class="sww" id="ei-sw">${sw}</div>
        <label class="il">Priority</label>
        <select class="slf" id="ei-p">
          <option value="HIGH"${s.priority==='HIGH'?' selected':''}>High</option>
          <option value="CRITICAL"${s.priority==='CRITICAL'?' selected':''}>Critical</option>
          <option value="KEEP_ALIVE"${s.priority==='KEEP_ALIVE'?' selected':''}>Keep alive</option>
          <option value="NORMAL"${s.priority==='NORMAL'?' selected':''}>Normal</option>
        </select>
        <label class="il">Grows the stat</label>
        <select class="slf" id="ei-st">${(window.HS_STATS||[]).map(([c,n])=>`<option value="${c}"${hsStatFor(s)===c?' selected':''}>${n}</option>`).join('')}</select>
        <label class="il">Warning message (optional)</label>
        <input type="text" class="inf" id="ei-w" value="${x(s.warning||'')}" placeholder="Shown on the card" maxlength="120">
        <div style="display:flex;gap:8px"><button class="btn bp" onclick="saveEdit('${s.id}')">Save</button><button class="ib" onclick="cancelEdit()">Cancel</button><span style="flex:1"></span><button class="ib" title="Move up" aria-label="Move up" onclick="moveSubj('${s.id}',-1)">↑</button><button class="ib" title="Move down" aria-label="Move down" onclick="moveSubj('${s.id}',1)">↓</button></div>`;
      wrap.appendChild(ep);
    }
    list.appendChild(wrap);
  });
  const nsw=document.getElementById('ns-sw');
  if(nsw)nsw.innerHTML=COLORS.map(c=>`<div class="sw${c===nsColor?' sel':''}" style="background:${c}" onclick="pickNC(this,'${c}')"></div>`).join('');
}

function toggleActive(id){const s=getSubjs();const f=s.find(s=>s.id===id);if(f){f.active=!f.active;setSubjs(s);refreshSavedToday();}renderSList();renderBoard();renderCard();renderSealed();}
function moveSubj(id,by){const s=getSubjs(),i=s.findIndex(z=>z.id===id),j=i+by;if(i<0||j<0||j>=s.length)return;[s[i],s[j]]=[s[j],s[i]];setSubjs(s);renderSList();renderBoard();}
function startEdit(id){editId=id;editClr=null;renderSList();}
function cancelEdit(){editId=null;editClr=null;renderSList();}
function pickEC(el,c){editClr=c;document.getElementById('ei-sw').querySelectorAll('.sw').forEach(s=>s.classList.remove('sel'));el.classList.add('sel');}
function pickNC(el,c){nsColor=c;document.getElementById('ns-sw').querySelectorAll('.sw').forEach(s=>s.classList.remove('sel'));el.classList.add('sel');}

function saveEdit(id){
  const s=getSubjs();const f=s.find(s=>s.id===id);if(!f)return;
  const n=document.getElementById('ei-n')?.value.trim();if(n)f.name=n;
  f.color=editClr||f.color;f.priority=document.getElementById('ei-p')?.value||f.priority;
  const w=document.getElementById('ei-w')?.value.trim();f.warning=w||undefined;
  const st=document.getElementById('ei-st')?.value;if(st)f.stat=st;
  setSubjs(s);editId=null;editClr=null;
  renderSList();renderBoard();renderCard();renderSealed();
}

async function delSubj(id){
  if(!(await sysConfirm('Delete this subject and its tasks?\n\nPast days keep their XP and history. Anything you ticked in it today is removed.')))return;
  setSubjs(getSubjs().filter(s=>s.id!==id));setTmr(getTmr().filter(t=>t.subjectId!==id));renderTmr();
  const d=getDD();d.extras=(d.extras||[]).filter(e=>e.subjectId!==id);Object.keys(d.checks).forEach(k=>{if(k.startsWith(id+':'))delete d.checks[k];});setDD(d);refreshSavedToday();if(editId===id){editId=null;editClr=null;}
  renderSList();renderBoard();renderCard();renderSealed();
}

function addSubj(){
  const name=document.getElementById('ns-n').value.trim();if(!name){sysAlert('Enter a name.');return;}
  const subjs=getSubjs();
  subjs.push({id:'s'+Date.now(),name,color:nsColor,priority:document.getElementById('ns-p').value,active:true,warning:document.getElementById('ns-w').value.trim()||undefined,tasks:[]});
  setSubjs(subjs);document.getElementById('ns-n').value='';document.getElementById('ns-w').value='';
  renderSList();renderBoard();renderCard();renderSealed();
}

// ── HISTORY ──────────────────────────────────────────────
function historyRowHtml(h){
  const pct=h.total?Math.round((h.done/h.total)*100):0;
  const d=new Date(h.date+'T12:00:00');
  const lab=d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
  const trackStyle=pct<100?' style="background:var(--incomplete-track)"':'';
  const liveTag=h.live?' <span style="color:var(--purple);font-size:9px;letter-spacing:.06em">· LIVE</span>':'';
  const recoveredTag=h.autoRecovered?' <span style="color:var(--amber);font-size:9px;letter-spacing:.06em" title="This day rolled over before you clicked Save & close day — recovered automatically from your raw activity.">· AUTO-RECOVERED</span>':'';
  return`<div class="hr"><span style="color:var(--text2);font-family:var(--mono);font-size:11px;min-width:90px">${lab}${liveTag}${recoveredTag}</span><div class="hbw"${trackStyle}><div class="hbr" style="width:${pct}%"></div></div><span style="color:var(--text3);font-size:11px;font-family:var(--mono);min-width:82px;text-align:right">${h.done}/${h.total} · ${h.xp}XP</span></div>`;
}
// Long histories are shown 60 days at a time, so years of use still open at once.
let histPage=60,notesPage=60;
function togglePrevHistory(){historyPrevOpen=!historyPrevOpen;histPage=60;renderHistory();}
function moreHistory(){histPage+=60;renderHistory();}
function moreNotes(){notesPage+=60;renderHistory();}

function renderHistory(){
  const el=document.getElementById('hl');
  const{done,tot,todXP}=stats();
  const todayRow={date:TODAY,done,total:tot,xp:todXP,live:true};
  const prevDays=histXP().filter(h=>h.date!==TODAY).sort((p,q)=>q.date.localeCompare(p.date));

  let html=historyRowHtml(todayRow);
  if(prevDays.length){
    html+=`<button class="sd-link" onclick="togglePrevHistory()">${historyPrevOpen?'▲ Hide':'▼ Show'} ${prevDays.length} previous day${prevDays.length===1?'':'s'}</button>`;
    if(historyPrevOpen){html+=prevDays.slice(0,histPage).map(historyRowHtml).join('');const left=prevDays.length-histPage;
      if(left>0)html+=`<button class="sd-link" onclick="moreHistory()">▼ Show ${Math.min(60,left)} more (${left} older day${left===1?'':'s'})</button>`;}
  }
  el.innerHTML=html;
  const allRows=getAllNotesData(),rows=allRows.slice(0,notesPage),older=allRows.length-rows.length;

  const sum=document.getElementById('hn-summary');
  if(!rows.length){sum.innerHTML='<div style="color:var(--text3);font-size:13px;padding:.75rem 0">No notes yet.</div>';}
  else sum.innerHTML=rows.map(r=>{
    const d=new Date(r.date+'T12:00:00');
    const lab=d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
    return`<div class="hr" style="cursor:pointer" onclick="jumpToNoteDay('${r.date}')" title="Jump to this day"><span style="color:var(--purple);font-family:var(--mono);font-size:11px;text-decoration:underline;text-underline-offset:2px">${lab}</span><span style="color:var(--text3);font-size:11px">${r.entries.length} entr${r.entries.length===1?'y':'ies'}</span></div>`;
  }).join('');

  const det=document.getElementById('hn-detail');
  if(!rows.length){det.innerHTML='<div style="color:var(--text3);font-size:13px;padding:.75rem 0">No notes yet.</div>';}
  else{
    const allOpen=rows.every(r=>notesExpanded.has(r.date));
    const toggleAll=`<button class="sd-link" style="border-top:none;padding:0 0 10px" onclick="toggleAllNotes(${allOpen})">${allOpen?'▲ Collapse all':'▼ Expand all'}</button>`;
    det.innerHTML=toggleAll+rows.map(r=>{
      const d=new Date(r.date+'T12:00:00');
      const lab=d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
      const isOpen=notesExpanded.has(r.date);
      const body=isOpen?r.entries.map((n,i)=>`<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0">
        <span style="font-size:13px;color:var(--text2);line-height:1.6;flex:1;min-width:0;overflow-wrap:anywhere;word-break:break-word;white-space:pre-wrap">${n.t?`<span style="color:var(--text3);font-family:var(--mono);font-size:11px;margin-right:6px">${x(n.t)}</span>`:''}${x(n.text)}</span>
        ${r.date===TODAY?`<button style="background:none;border:none;color:var(--text3);cursor:pointer;font-size:14px;flex-shrink:0" onclick="delNoteEntry(${i},'${r.date}')">&times;</button>`:''}</div>`).join('')
        :'';
      return`<div id="nd-${r.date}" style="padding:10px 0;border-bottom:1px solid var(--border)">
        <div style="display:flex;justify-content:space-between;align-items:center;cursor:pointer" onclick="toggleNoteDay('${r.date}')">
          <div style="font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:var(--text3)">${lab} <span style="opacity:.7">· ${r.entries.length} entr${r.entries.length===1?'y':'ies'}</span></div>
          <button style="background:none;border:none;color:var(--text3);cursor:pointer;font-size:11px;padding:2px 4px" onclick="event.stopPropagation();toggleNoteDay('${r.date}')">${isOpen?'▲':'▼'}</button>
        </div>
        ${isOpen?`<div style="margin-top:8px">${body}</div>`:''}
      </div>`;
    }).join('')+(older>0?`<button class="sd-link" onclick="moreNotes()">▼ Show older notes (${older} more day${older===1?'':'s'})</button>`:'');
  }
}

function toggleNoteDay(date){
  if(notesExpanded.has(date))notesExpanded.delete(date);else notesExpanded.add(date);
  renderHistory();
}
function toggleAllNotes(currentlyAllOpen){
  if(currentlyAllOpen)notesExpanded.clear();
  else getAllNotesData().forEach(r=>notesExpanded.add(r.date));
  renderHistory();
}
function jumpToNoteDay(date){
  notesExpanded.add(date);
  renderHistory();
  setTimeout(()=>{
    const el=document.getElementById('nd-'+date);
    if(el)el.scrollIntoView({behavior:'smooth',block:'start'});
  },50);
}

// ── UI ────────────────────────────────────────────────────
// Opening animation: the sections of a page unfold one after another. Plays once per visit, not on every change.
let enterT=null;
function playEnter(el){
  document.querySelectorAll('.entering').forEach(z=>z.classList.remove('entering'));clearTimeout(enterT);
  if(!el||getCfg().fx==='off')return;
  el.classList.add('entering');enterT=setTimeout(()=>el.classList.remove('entering'),1000);
}
function switchTab(btn,name){
  if(!btn.classList.contains('active'))hsSound('tab');
  document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
  document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
  btn.classList.add('active');document.getElementById('panel-'+name).classList.add('active');document.body.dataset.tab=name;
  const tb=document.querySelector('.tabs'),pn=document.getElementById('panel-'+name);
  if(tb&&pn){const sticky=getComputedStyle(tb).position==='sticky';
    const y=pn.getBoundingClientRect().top+scrollY-(sticky?tb.offsetHeight+18:12);
    if(scrollY>y)scrollTo({top:Math.max(0,y),behavior:'instant'});}
  hsSheet(null);
  if(name==='today'){renderBoard();requestAnimationFrame(()=>window.renderFocus&&renderFocus());}else document.body.classList.remove('fit'); // fit again once the rest of the screen has settled
  if(name==='history')renderHistory();
  if(name==='stats')renderStats();
  if(name==='settings'){openSetting(null);loadCfgForm();renderSList();renderDeadlines();renderBadHabitSettings();window.renderPrayerSettings&&renderPrayerSettings();window.renderRemindSettings&&renderRemindSettings();window.showInstall&&showInstall();}
  if(name==='dreams')renderDreams();
  if(['history','stats','settings','dreams'].includes(name))playEnter(document.getElementById('panel-'+name));
  if(name==='roadmap'){rmView=null;renderRoadmap();const r=document.getElementById('rm-root');r.classList.add('enter');setTimeout(()=>r.classList.remove('enter'),450);} // opens once, not on every tap
}

function sysAlert(msg){
  document.querySelectorAll('.sys-toast:not(.has-undo)').forEach(z=>z.remove());
  const t=document.createElement('div');t.className='sys-toast msg';t.setAttribute('role','status');t.textContent=String(msg);document.body.appendChild(t);
  requestAnimationFrame(()=>t.classList.add('on'));setTimeout(()=>{t.classList.remove('on');setTimeout(()=>t.remove(),400);},4200);
}
function sysConfirm(msg){
  return new Promise(res=>{
    const o=document.createElement('div');o.className='sys-modal';
    const b=document.createElement('div');b.className='sys-win';
    b.innerHTML='<div class="sys-wt">[ SYSTEM ]</div><div class="sys-wm"></div><div class="sys-wb"><button class="btn" data-v="0">Cancel</button><button class="btn bp" data-v="1">Confirm</button></div>';
    b.querySelector('.sys-wm').textContent=String(msg);o.appendChild(b);document.body.appendChild(o);
    const danger=/reset|delete|clear|remove|replace|turn this off/i.test(msg),grave=/RESET EVERYTHING|Clear all subjects/.test(msg);if(danger)b.classList.add('danger');hsSound(danger?'warn':'open');
    const back=document.activeElement,key=e=>{if(e.key==='Escape'){e.preventDefault();done(false);}};
    const done=v=>{hsSound(!v?'shut':grave?'wipe':danger?'del':'add');document.removeEventListener('keydown',key,true);o.remove();if(back&&back.isConnected&&back.focus)back.focus({preventScroll:true});res(v);};
    document.addEventListener('keydown',key,true);b.setAttribute('role','alertdialog');b.setAttribute('aria-modal','true');
    o.onclick=e=>{if(e.target===o)done(false);};
    b.querySelectorAll('button').forEach(x=>x.onclick=()=>done(x.dataset.v==='1'));
    b.querySelector(danger?'[data-v="0"]':'[data-v="1"]').focus();
  });
}
const mk=(t,c)=>{const e=document.createElement(t);if(c)e.className=c;return e;};
const x=s=>s?String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'):'';

// ── ROADMAP (finished steps give XP; the streak depends on daily tasks only) ──
// Ships empty: users add their own, by hand or from a setup file (js/setup.js).
const RM_DEFAULT={tracks:[]};
const getRM=()=>{const r=_g('hs:roadmap',null);return(r&&Array.isArray(r.tracks))?r:JSON.parse(JSON.stringify(RM_DEFAULT));};
const setRM=v=>{dropUndo();_s('hs:roadmap',v);syncRmXP();};
// XP from finished steps: {stepId:{d:date, xp}}, and one entry per finished roadmap ('t:'+id, with the
// number of steps it was earned for). Kept apart from the daily history, which only records tasks.
// A step that is started again gives its XP back; deleting a finished roadmap keeps what it earned.
const getRmXP=()=>{const v=_g('hs:rmxp',null);return v&&typeof v==='object'&&!Array.isArray(v)?v:{};};
const rmXPOn=ds=>Object.values(getRmXP()).reduce((a,e)=>a+(e&&(!ds||e.d===ds)&&Number(e.xp)>0?Number(e.xp):0),0);
const RM_BONUS=3; // finishing a whole roadmap of 3 or more steps pays this many steps extra
function syncRmXP(){
  const L=getRmXP(),per=getCfg().xpPerStep,was=JSON.stringify(L);
  getRM().tracks.forEach(t=>{
    const ok=t.topics.filter(p=>p.status==='passed');
    t.topics.forEach(p=>{if(p.status!=='passed')delete L[p.id];else if(!L[p.id])L[p.id]={d:isDay(p.passedOn)&&p.passedOn<=TODAY?p.passedOn:TODAY,xp:per};});
    const k='t:'+t.id;
    if(L[k]&&ok.length<L[k].n)delete L[k];
    else if(!L[k]&&t.topics.length>=3&&ok.length===t.topics.length)L[k]={d:ok.reduce((a,p)=>L[p.id].d>a?L[p.id].d:a,''),xp:per*RM_BONUS,n:ok.length};
  });
  if(JSON.stringify(L)!==was)_s('hs:rmxp',L);
}
const isDay=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'');
// Saved days with their roadmap XP added, including days on which only a roadmap step was finished.
function histXP(){
  const by={};Object.values(getRmXP()).forEach(e=>{if(e&&isDay(e.d)&&Number(e.xp)>0)by[e.d]=(by[e.d]||0)+Number(e.xp);});
  const F=window.hsFocusByDay?hsFocusByDay():{};Object.keys(F).forEach(d=>{if(isDay(d)&&F[d].xp>0)by[d]=(by[d]||0)+F[d].xp;});
  const out=getHist().map(h=>{const a=by[h.date]||0;delete by[h.date];return a?{...h,xp:(h.xp||0)+a}:h;});
  Object.keys(by).forEach(d=>{if(d!==TODAY)out.push({date:d,done:0,total:0,xp:by[d]});});
  return out;
}
// Moves a step to its next state, with the same reactions a finished task gets.
function rmAdvance(tid,pid){
  const was=stats(),R=getRM(),t=R.tracks.find(z=>z.id===tid),p=t&&t.topics.find(z=>z.id===pid);if(!p)return;
  const had=!!getRmXP()['t:'+tid],undo=p.status==='passed',sum=rmXPOn();
  p.status=RM_NEXT[p.status];if(p.status==='passed'){p.passedOn=rmToday();p.passedAt=Date.now();}else{p.passedOn=null;delete p.passedAt;}
  setRM(R);renderRoadmap();renderCard();
  if(undo){const lost=sum-rmXPOn();sysAlert('Step reopened'+(lost?', -'+lost+' XP':'')+'.');react(was,null);return;}
  if(p.status!=='passed'){react(was,null);return;}
  const b=getRmXP()['t:'+tid],got=!had&&b;
  if(got&&window.hsBanner){hsBanner('ROADMAP CLEARED',t.name+', bonus +'+b.xp+' XP','gold');const r=document.querySelector('.hud').getBoundingClientRect();window.hsWave&&hsWave(r.left+r.width/2,innerHeight/2,'gold');setTimeout(()=>react(was,null),2700);}
  else react(was,null);
}
const RM_LBL={todo:'Not started',learning:'Learning',passed:'Passed'},RM_NEXT={todo:'learning',learning:'passed',passed:'learning'};
function rmToday(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function rmDays(ds){const[a,b,c]=ds.split('-').map(Number),n=new Date();return Math.round((new Date(a,b-1,c)-new Date(n.getFullYear(),n.getMonth(),n.getDate()))/864e5);}
const rmEdit=new Set();let rmNew=false;
const rmUid=()=>'x'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const rmRenum=T=>T.topics.forEach((z,i)=>z.n=i+1);
function rmMut(fn,keep){const R=getRM();fn(R);setRM(R);if(!keep)renderRoadmap();}
function rmIn(val,ph,on,tag){const e=mk(tag||'input',tag?'nta':'inf');if(!tag)e.type='text';e.value=val||'';e.placeholder=ph||'';e.oninput=()=>on(e.value.trim());if(tag)e.style.minHeight='64px';return e;}
function rmBtn(txt,cls,fn,title){const b=mk('button',cls);b.innerHTML=txt;b.onclick=fn;if(title)b.title=title;return b;}
function rmAsk(b,fn){if(b.dataset.arm){fn();return;}b.dataset.arm=1;const o=b.innerHTML;b.textContent='Tap again to confirm';setTimeout(()=>{delete b.dataset.arm;b.innerHTML=o;},3500);}
function rmStorageOK(){try{localStorage.setItem('hs:_t','1');localStorage.removeItem('hs:_t');return true;}catch(e){return false;}}
function rmMove(arr,i,d){const j=i+d;if(j<0||j>=arr.length)return;[arr[i],arr[j]]=[arr[j],arr[i]];}
function rmParse(txt){return txt.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const p=l.split('|');return{name:p[0].trim(),goal:(p[1]||'').trim()};});}
function rmNewForm(root){
  const c=mk('div','card');c.innerHTML='<div class="rm-tn" style="margin-bottom:12px">New roadmap</div>';
  const name=rmIn('','Name, e.g. Guitar, IELTS, Drawing',()=>{}),col=mk('input','rm-col');col.type='color';col.value='#06B6D4';
  const r=mk('div','rm-row');r.appendChild(name);r.appendChild(col);c.appendChild(r);
  const t=rmIn('','Topics, one per line. Optional goal after a bar:\nChords | play 4 chords cleanly\nStrumming',()=>{},'textarea');t.style.marginTop='10px';c.appendChild(t);
  const row=mk('div','rm-add');
  row.appendChild(rmBtn('Create roadmap','btn bp',()=>{const n=name.value.trim();if(!n){name.focus();return;}
    rmMut(R=>{const T={id:rmUid(),name:n,color:col.value,note:'',topics:[]};rmParse(t.value).forEach(p=>T.topics.push({id:rmUid(),n:0,name:p.name,goal:p.goal,src:'',key:false,status:'todo',passedOn:null}));rmRenum(T);R.tracks.push(T);rmEdit.add(T.id);rmView=T.id;});rmNew=false;renderRoadmap();}));
  row.appendChild(rmBtn('Cancel','btn',()=>{rmNew=false;renderRoadmap();}));
  c.appendChild(row);root.appendChild(c);setTimeout(()=>name.focus(),0);
}
function rmEditBox(card,t,ti,R){
  const bx=mk('div','rm-eb');
  const r1=mk('div','rm-row');r1.appendChild(rmIn(t.name,'Roadmap name',v=>{if(v)rmMut(Z=>{Z.tracks[ti].name=v;},true);}));
  const col=mk('input','rm-col');col.type='color';col.value=t.color||'#8B5CF6';col.onchange=()=>rmMut(Z=>{Z.tracks[ti].color=col.value;});r1.appendChild(col);bx.appendChild(r1);
  const note=rmIn(t.note,'Note or why this matters (optional)',v=>rmMut(Z=>{Z.tracks[ti].note=v;},true),'textarea');note.style.margin='10px 0';bx.appendChild(note);
  const d=mk('div','rm-row');d.innerHTML='<span class="il" style="margin:0">Deadline: topics 1–</span>';
  const up=mk('input','inf');up.type='number';up.min=1;up.style.width='70px';up.value=t.due?t.due.upTo:t.topics.length;
  const dt=mk('input','inf');dt.type='date';dt.value=t.due?t.due.date:'';
  const sv=()=>rmMut(Z=>{if(dt.value)Z.tracks[ti].due={upTo:Math.max(1,+up.value||1),date:dt.value};else delete Z.tracks[ti].due;});
  up.onchange=dt.onchange=sv;d.appendChild(up);d.appendChild(dt);bx.appendChild(d);
  const ac=mk('div','rm-add');
  ac.appendChild(rmBtn('↑ Move up','btn bs',()=>rmMut(Z=>rmMove(Z.tracks,ti,-1))));
  ac.appendChild(rmBtn('↓ Move down','btn bs',()=>rmMut(Z=>rmMove(Z.tracks,ti,1))));
  ac.appendChild(rmBtn('Delete roadmap','btn bs rm-danger',e=>rmAsk(e.currentTarget,()=>rmMut(Z=>{Z.tracks.splice(ti,1);rmView=null;}))));
  bx.appendChild(ac);card.appendChild(bx);
}
// The step to work on: the first one being learned, otherwise the first not started.
function rmNow(rm){
  for(const st of ['learning','todo'])for(const t of rm.tracks){const p=t.topics.find(z=>z.status===st);if(p)return{topic:p,track:t};}
  return{topic:null,track:null};
}
// The Roadmap tab is a short menu: the step to do now, then one line per roadmap. Tapping a
// roadmap opens it on its own page, with a way back.
let rmView=null;
const rmOpen=new Set(),rmAll=new Set(),rmPast=new Set(),RM_FEW=8;
let rmUndoAt=0; // a double tap on Undo must not undo two steps
const RM_DO={todo:'Start',learning:'Finish',passed:'Undo'};
function rmStep(t,p){return rmBtn(RM_DO[p.status],'rm-s '+p.status,()=>{if(p.status==='passed'){if(Date.now()-rmUndoAt<600)return;rmUndoAt=Date.now();}rmAdvance(t.id,p.id);},p.status==='passed'?'Not finished after all: takes its XP back':'');}
// Setup files may write a goal as "🎯 16 Dec 2026 · what to do. ✅ how you know it is finished".
function rmGoal(g){
  let t=String(g||''),date='',fin='';const m=t.match(/^🎯\s*(\d{1,2} \w{3,9} \d{4})\s*[·.]?\s*/u);if(m){date=m[1];t=t.slice(m[0].length);}
  const i=t.indexOf('✅');if(i>=0){fin=t.slice(i+1).trim();t=t.slice(0,i).trim();}
  return{date,text:t.replace(/^⏸\s*/u,''),fin};
}
function rmInfo(p){
  const g=rmGoal(p.goal),row=(k,v)=>v?'<dt>'+k+'</dt><dd>'+x(v)+'</dd>':'';
  return'<dl class="rm-dl">'+row('What to do',g.text)+row('Finished when',g.fin)+row('Target date',g.date)+row(/^(Proof|Opens|Reaches)/.test(p.src||'')?'Notes':'Use',p.src)+(p.status==='passed'?row('Passed',p.passedOn):getCfg().xpPerStep?row('Reward','+'+getCfg().xpPerStep+' XP'):'')+'</dl>';
}
function rmDue(t){
  if(!t.due)return'';const left=t.topics.filter(p=>p.n<=t.due.upTo&&p.status!=='passed').length,dd=rmDays(t.due.date);
  return!left?'On target':dd>=0?dd+(dd===1?' day left':' days left'):Math.abs(dd)+' days late';
}
function renderRoadmap(){
  const rm=getRM(),root=document.getElementById('rm-root');root.innerHTML='';
  if(!rmStorageOK()){const w=mk('div','info-txt');w.innerHTML='<span class="err">Your browser is blocking storage, so changes will not be saved. Open the app in a normal Chrome or Edge window.</span>';root.appendChild(w);}
  const ti=rm.tracks.findIndex(t=>t.id===rmView);
  if(ti>=0)return rmPage(root,rm,ti);
  rmView=null;
  const all=rm.tracks.flatMap(t=>t.topics),passed=all.filter(t=>t.status==='passed').length,{topic:now,track:nt}=rmNow(rm);
  if(rmNew)rmNewForm(root);
  if(now){
    const w=mk('section','qw');
    w.innerHTML='<header class="qw-h"><span class="qw-i">!</span><h2>'+(now.status==='learning'?'Current step':'Next step')+'</h2></header><div class="rm-nn">'+x(now.name)+'</div>'+rmInfo(now);
    const b=rmStep(nt,now);b.textContent=now.status==='todo'?'Start this step':'Finish this step';b.classList.add('wide');w.appendChild(b);
    if(now.status==='learning')w.appendChild(rmBtn('Undo start','lk rm-us',()=>rmMut(Z=>{const P=Z.tracks.find(z=>z.id===nt.id).topics.find(z=>z.id===now.id);if(P)P.status='todo';})));
    root.appendChild(w);
  }else if(!rmNew){
    const e=mk('section','qw');e.innerHTML='<header class="qw-h"><span class="qw-i">!</span><h2>'+(all.length?'Every step passed':'No roadmap yet')+'</h2></header><p class="qw-s">'+(all.length?'Add a new roadmap when you are ready for more.':'A roadmap breaks a big goal into small steps. Make one, or load a setup file.')+'</p>';
    if(!all.length)e.appendChild(rmBtn('Quick setup','btn bp',()=>openSetupGuide()));root.appendChild(e);
  }
  // the step finished last, with a way to take it back at any time
  let lt=null,lp=null;rm.tracks.forEach(t=>t.topics.forEach(p=>{if(p.status!=='passed')return;
    const k=q=>(q.passedOn||'')+String(q.passedAt||0).padStart(15,'0');if(!lp||k(p)>=k(lp)){lp=p;lt=t;}}));
  if(lp&&!rmNew){const e=mk('div','rm-last');e.innerHTML='<span>Last finished</span><b>'+x(lp.name)+'</b>';e.appendChild(rmStep(lt,lp));root.appendChild(e);}
  const l=mk('div','menu');l.innerHTML='<div class="menu-h"><h3>All roadmaps</h3><span>'+passed+' of '+all.length+' passed</span></div>';
  if(!rmNew)l.firstChild.appendChild(rmBtn('+ New','lk',()=>{rmNew=true;renderRoadmap();scrollTo(0,0);},'New roadmap'));
  rm.tracks.forEach(t=>{
    const n=t.topics.filter(p=>p.status==='passed').length,q=t.topics.length,b=mk('button','menu-r'+(t===nt?' on':'')+(q&&n===q?' ok':''));
    b.innerHTML='<b>'+x(t.name)+'</b><span>'+(q&&n===q?'Cleared':rmDue(t))+'</span><i>'+n+'/'+q+'</i><u style="width:'+(q?n/q*100:0)+'%"></u>';
    b.onclick=()=>{rmView=t.id;hsOpened();renderRoadmap();scrollTo(0,0);playEnter(document.getElementById('rm-root'));};l.appendChild(b);
  });
  root.appendChild(l);
}
function rmPage(root,rm,ti){
  const t=rm.tracks[ti],ed=rmEdit.has(t.id),done=t.topics.filter(p=>p.status==='passed').length,now=rmNow(rm).topic,due=rmDue(t);
  root.appendChild(rmBtn('‹ Back to roadmaps','back',()=>{rmView=null;rmEdit.delete(t.id);renderRoadmap();scrollTo(0,0);}));
  const card=mk('div','rm-pg'),h=mk('div','menu-h');h.innerHTML='<h3>'+x(t.name)+'</h3><span>'+done+' of '+t.topics.length+(due?', '+due:'')+'</span>';
  h.appendChild(rmBtn(ed?'Done':'Edit','lk',()=>{ed?rmEdit.delete(t.id):rmEdit.add(t.id);renderRoadmap();}));card.appendChild(h);
  if(t.note&&!ed)card.insertAdjacentHTML('beforeend','<p class="rm-note">'+x(t.note)+'</p>');
  if(ed)rmEditBox(card,t,ti,rm);
  const rest=t.topics.filter(p=>p.status!=='passed'),few=new Set((rmAll.has(t.id)?rest:rest.slice(0,RM_FEW)).map(p=>p.id));
  const fold=(set,n,what)=>{if(n<=0||ed)return;const on=set.has(t.id);card.appendChild(rmBtn((on?'Hide ':'Show ')+n+' '+what,'more',()=>{on?set.delete(t.id):set.add(t.id);renderRoadmap();}));};
  fold(rmPast,done,done===1?'passed step':'passed steps');
  t.topics.forEach((p,pi)=>{
    if(!ed&&(p.status==='passed'?!rmPast.has(t.id):!few.has(p.id)))return;
    const r=mk('div','rm-t '+p.status+(p===now?' now':''));
    if(!ed){
      const on=rmOpen.has(p.id),bd=mk('button','rm-b');bd.setAttribute('aria-expanded',on);
      bd.innerHTML='<b>'+x(p.name)+'</b><span>'+x([p.key?'Key step':'',rmGoal(p.goal).date].filter(Boolean).join(', '))+'</span>';
      bd.onclick=()=>{on?rmOpen.delete(p.id):rmOpen.add(p.id);renderRoadmap();};
      r.appendChild(bd);r.appendChild(rmStep(t,p));if(on)r.insertAdjacentHTML('beforeend',rmInfo(p));
    }else{
      const bd=mk('div','rm-ed');
      bd.appendChild(rmIn(p.name,'Step name',v=>{if(v)rmMut(Z=>{Z.tracks[ti].topics[pi].name=v;},true);}));
      bd.appendChild(rmIn(p.goal,'What you must be able to do',v=>rmMut(Z=>{Z.tracks[ti].topics[pi].goal=v;},true)));
      bd.appendChild(rmIn(p.src,'Source or notes (optional)',v=>rmMut(Z=>{Z.tracks[ti].topics[pi].src=v;},true)));r.appendChild(bd);
      const ctl=mk('div','rm-ctl');
      ctl.appendChild(rmBtn('↑','btn bs',()=>rmMut(Z=>{rmMove(Z.tracks[ti].topics,pi,-1);rmRenum(Z.tracks[ti]);}),'Move up'));
      ctl.appendChild(rmBtn('↓','btn bs',()=>rmMut(Z=>{rmMove(Z.tracks[ti].topics,pi,1);rmRenum(Z.tracks[ti]);}),'Move down'));
      ctl.appendChild(rmBtn('Key','btn bs'+(p.key?' bp':''),()=>rmMut(Z=>{Z.tracks[ti].topics[pi].key=!Z.tracks[ti].topics[pi].key;}),'Mark as most important'));
      ctl.appendChild(rmBtn('×','btn bs rm-danger',e=>rmAsk(e.currentTarget,()=>rmMut(Z=>{Z.tracks[ti].topics.splice(pi,1);rmRenum(Z.tracks[ti]);})),'Delete step'));
      r.appendChild(ctl);
    }
    card.appendChild(r);
  });
  fold(rmAll,rest.length-RM_FEW,'more steps');
  const ad=mk('div','rm-add'),inp=mk('input','inf');inp.placeholder='Add a step';inp.setAttribute('aria-label','Add a step');
  const add=()=>{const v=inp.value.trim();if(!v)return;rmMut(Z=>{const T=Z.tracks[ti];T.topics.push({id:rmUid(),n:T.topics.length+1,name:v,goal:'',src:'',key:false,status:'todo',passedOn:null});});};
  inp.onkeydown=e=>{if(e.key==='Enter')add();};ad.appendChild(inp);ad.appendChild(rmBtn('Add','btn bp',add));card.appendChild(ad);root.appendChild(card);
}

// ── DREAMS ────────────────────────────────────────────────
// Ships empty — add your own dreams, goals, and quotes from the Dreams tab.
const DEFAULT_DREAMS=[];
const DEFAULT_GOALS=[];
const DEFAULT_QUOTES=[];

const getDreams=()=>_g('hs:dreams',JSON.parse(JSON.stringify(DEFAULT_DREAMS)));
const setDreams=v=>_s('hs:dreams',v);
const getGoals=()=>_g('hs:goals',JSON.parse(JSON.stringify(DEFAULT_GOALS)));
const setGoals=v=>_s('hs:goals',v);
const getQuotes=()=>_g('hs:quotes',JSON.parse(JSON.stringify(DEFAULT_QUOTES)));
const setQuotes=v=>_s('hs:quotes',v);

// After adding or removing, only the new card animates in; the others stay where they are.
let dreamCalm=false,dreamNew='';
function renderDreams(){
  renderDreamSection('goals-list','Goals',getGoals,setGoals,'goals');
  renderDreamSection('dreams-list','Dreams',getDreams,setDreams,'dreams');
  renderQuotes();dreamCalm=false;dreamNew='';
}

function renderDreamSection(elId,title,getter,setter,key){
  const el=document.getElementById(elId);if(!el)return;
  const items=getter();
  const card=mk('div','dsec');
  const head=mk('div','menu-h'),addB=mk('button','lk');head.innerHTML='<h3>'+title+'</h3>';addB.textContent='+ Add';addB.setAttribute('aria-expanded','false');
  addB.onclick=()=>{const on=card.classList.toggle('adding');addB.textContent=on?'Cancel':'+ Add';addB.setAttribute('aria-expanded',on);if(on)card.querySelector('.dream-add .inf').focus();};
  head.appendChild(addB);card.appendChild(head);
  if(!items.length){const e=mk('p','rm-note');e.textContent=key==='goals'?'What are you working towards right now?':'What is all this effort for?';card.appendChild(e);}

  // Items
  items.forEach((item,i)=>{
    const row=mk('div','di'+(dreamCalm?(item.id&&item.id===dreamNew?' born':' calm'):''));row.style.setProperty('--i',i);
    row.innerHTML=`<div class="di-i" style="font-size:18px;flex-shrink:0;margin-top:1px">${x(item.icon)}</div>
      <div style="flex:1;padding-right:1.5rem;min-width:0;overflow-wrap:anywhere;word-break:break-word">
        <div class="di-t">${x(item.title)}</div>
        <div class="di-d">${x(item.desc)}</div>
      </div>`;
    const del=mk('button','di-del');del.innerHTML='&times;';del.title='Delete';
    del.onclick=async ()=>{
      if(!(await sysConfirm('Remove "'+item.title+'"?')))return;
      const updated=getter().filter((_,j)=>j!==i);
      dreamCalm=true;setter(updated);renderDreams();
    };
    row.appendChild(del);
    card.appendChild(row);
  });

  // Add form
  const addWrap=mk('div','dream-add');
  const addLbl=mk('div','lbl');addLbl.textContent='Add new';addWrap.appendChild(addLbl);

  const iconRow=mk('div','dream-inp-row');
  const iconInp=mk('input','icon-inp');iconInp.type='text';iconInp.placeholder='🌟';iconInp.maxLength=8;
  const titleInp=mk('input','inf');titleInp.type='text';titleInp.placeholder='Title';titleInp.maxLength=80;titleInp.style.cssText='margin-bottom:0;flex:1';
  iconRow.appendChild(iconInp);iconRow.appendChild(titleInp);addWrap.appendChild(iconRow);

  const descInp=mk('input','inf');descInp.type='text';descInp.placeholder='Short description';descInp.maxLength=200;
  addWrap.appendChild(descInp);

  const addBtn=mk('button','btn bp');addBtn.textContent='+ Add';
  addBtn.onclick=()=>{
    const icon=iconInp.value.trim()||'⭐';
    const title2=titleInp.value.trim();
    const desc=descInp.value.trim();
    if(!title2){titleInp.focus();return;}
    const updated=getter();
    const nid=key+'_'+Date.now();updated.push({id:nid,icon,title:title2,desc});
    dreamCalm=true;dreamNew=nid;setter(updated);
    iconInp.value='';titleInp.value='';descInp.value='';
    renderDreams();
  };
  // Enter on desc triggers add
  descInp.onkeydown=e=>{if(e.key==='Enter')addBtn.click();};
  addWrap.appendChild(addBtn);
  card.appendChild(addWrap);

  el.innerHTML='';el.appendChild(card);
}

function renderQuotes(){
  const el=document.getElementById('quotes-list');if(!el)return;
  const items=getQuotes();
  const card=mk('div','dsec');
  const head=mk('div','menu-h'),addB=mk('button','lk');head.innerHTML='<h3>Quotes</h3>';addB.textContent='+ Add';addB.setAttribute('aria-expanded','false');
  addB.onclick=()=>{const on=card.classList.toggle('adding');addB.textContent=on?'Cancel':'+ Add';addB.setAttribute('aria-expanded',on);if(on)card.querySelector('.dream-add .inf').focus();};
  head.appendChild(addB);card.appendChild(head);
  if(!items.length){const e=mk('p','rm-note');e.textContent='Words that keep you going on a bad day.';card.appendChild(e);}

  items.forEach((item,i)=>{
    const row=mk('div','di'+(dreamCalm?(item.id&&item.id===dreamNew?' born':' calm'):''));row.style.setProperty('--i',i);
    row.innerHTML=`<div class="di-i" style="font-size:18px;flex-shrink:0;margin-top:1px">${x(item.icon)}</div>
      <div style="flex:1;padding-right:1.5rem;min-width:0;overflow-wrap:anywhere;word-break:break-word">
        <div style="font-weight:500;color:var(--text);margin-bottom:2px;font-style:italic">"${x(item.quote)}"</div>
        ${item.author?`<div style="font-size:12px;color:var(--text3)">— ${x(item.author)}</div>`:''}
      </div>`;
    const del=mk('button','di-del');del.innerHTML='&times;';del.title='Delete';
    del.onclick=async ()=>{
      if(!(await sysConfirm('Remove this quote?')))return;
      const updated=getQuotes().filter((_,j)=>j!==i);
      dreamCalm=true;setQuotes(updated);renderQuotes();dreamCalm=false;
    };
    row.appendChild(del);
    card.appendChild(row);
  });

  const addWrap=mk('div','dream-add');
  const addLbl=mk('div','lbl');addLbl.textContent='Add new';addWrap.appendChild(addLbl);

  const iconRow=mk('div','dream-inp-row');
  const iconInp=mk('input','icon-inp');iconInp.type='text';iconInp.placeholder='💬';iconInp.maxLength=8;
  const quoteInp=mk('input','inf');quoteInp.type='text';quoteInp.placeholder='Quote';quoteInp.maxLength=220;quoteInp.style.cssText='margin-bottom:0;flex:1';
  iconRow.appendChild(iconInp);iconRow.appendChild(quoteInp);addWrap.appendChild(iconRow);

  const authorInp=mk('input','inf');authorInp.type='text';authorInp.placeholder='Author (optional)';authorInp.maxLength=80;
  addWrap.appendChild(authorInp);

  const addBtn=mk('button','btn bp');addBtn.textContent='+ Add';
  addBtn.onclick=()=>{
    const icon=iconInp.value.trim()||'💬';
    const quote=quoteInp.value.trim();
    const author=authorInp.value.trim();
    if(!quote){quoteInp.focus();return;}
    const updated=getQuotes();
    const nid='q_'+Date.now();updated.push({id:nid,icon,quote,author});
    dreamCalm=true;dreamNew=nid;setQuotes(updated);
    iconInp.value='';quoteInp.value='';authorInp.value='';
    renderQuotes();
  };
  authorInp.onkeydown=e=>{if(e.key==='Enter')addBtn.click();};
  addWrap.appendChild(addBtn);
  card.appendChild(addWrap);

  el.innerHTML='';el.appendChild(card);
}

// ── DEADLINES ────────────────────────────────────────────
let deadlinesPassedOpen=false;
function toggleDeadlinesPassed(){deadlinesPassedOpen=!deadlinesPassedOpen;renderDeadlines();}

function renderDeadlines(){
  const el=document.getElementById('deadlines-list');if(!el)return;
  const all=getDeadlines();
  const upcoming=all.filter(d=>d.date>=TODAY).sort((a,b)=>a.date.localeCompare(b.date));
  const passed=all.filter(d=>d.date<TODAY).sort((a,b)=>b.date.localeCompare(a.date));

  const wrap=mk('div');

  if(!upcoming.length&&!passed.length){
    const empty=mk('div');
    empty.style.cssText='color:var(--text3);font-size:13px;padding:.5rem 0 1rem';
    empty.textContent='No deadlines yet — add one below.';
    wrap.appendChild(empty);
  }

  upcoming.forEach(dl=>{
    const row=mk('div','di');
    const dlab=new Date(dl.date+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
    row.innerHTML=`<div style="font-size:18px;flex-shrink:0;margin-top:1px">${x(dl.icon||'⏳')}</div>
      <div style="flex:1;padding-right:1.5rem;min-width:0;overflow-wrap:anywhere;word-break:break-word">
        <div style="font-weight:500;color:var(--text);margin-bottom:2px">${x(dl.label)}${dl.color?` <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${dl.color};margin-left:2px"></span>`:''}</div>
        <div style="font-size:12px;color:var(--text3)">${dlab}${dl.subtext?' · '+x(dl.subtext):''}</div>
      </div>`;
    const del=mk('button','di-del');del.innerHTML='&times;';del.title='Delete';
    del.onclick=async ()=>{
      if(!(await sysConfirm('Remove "'+dl.label+'"?')))return;
      setDeadlines(getDeadlines().filter(d=>d.id!==dl.id));
      renderDeadlines();renderCD();
    };
    row.appendChild(del);
    wrap.appendChild(row);
  });

  if(passed.length){
    const toggle=mk('button','sd-link');
    toggle.textContent=(deadlinesPassedOpen?'▲ Hide':'▼ Show')+' '+passed.length+' passed';
    toggle.onclick=toggleDeadlinesPassed;
    wrap.appendChild(toggle);
    if(deadlinesPassedOpen){
      passed.forEach(dl=>{
        const row=mk('div','di');
        row.style.opacity='.55';
        const dlab=new Date(dl.date+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
        row.innerHTML=`<div style="font-size:18px;flex-shrink:0;margin-top:1px">${x(dl.icon||'⏳')}</div>
          <div style="flex:1;padding-right:1.5rem;min-width:0;overflow-wrap:anywhere;word-break:break-word">
            <div style="font-weight:500;color:var(--text);margin-bottom:2px">${x(dl.label)}</div>
            <div style="font-size:12px;color:var(--text3)">${dlab} · Passed${dl.subtext?' · '+x(dl.subtext):''}</div>
          </div>`;
        const del=mk('button','di-del');del.innerHTML='&times;';del.title='Delete';
        del.onclick=async ()=>{
          if(!(await sysConfirm('Remove "'+dl.label+'"?')))return;
          setDeadlines(getDeadlines().filter(d=>d.id!==dl.id));
          renderDeadlines();
        };
        row.appendChild(del);
        wrap.appendChild(row);
      });
    }
  }

  // Add-new form
  const addWrap=mk('div','dream-add');
  const addLbl=mk('div','lbl');addLbl.textContent='Add new';addWrap.appendChild(addLbl);

  const row1=mk('div','dream-inp-row');
  const iconInp=mk('input','icon-inp');iconInp.type='text';iconInp.placeholder='⏳';iconInp.maxLength=8;
  const labelInp=mk('input','inf');labelInp.type='text';labelInp.placeholder='e.g. Final Exam';labelInp.maxLength=60;labelInp.style.cssText='margin-bottom:0;flex:1';
  row1.appendChild(iconInp);row1.appendChild(labelInp);addWrap.appendChild(row1);

  const dateInp=mk('input','inf');dateInp.type='date';addWrap.appendChild(dateInp);

  const subInp=mk('input','inf');subInp.type='text';subInp.placeholder='Subtext (optional)';subInp.maxLength=100;addWrap.appendChild(subInp);

  if(dlColor===null)dlColor=COLORS[0];
  const swLbl=mk('div','il');swLbl.textContent='Color';addWrap.appendChild(swLbl);
  const sww=mk('div','sww');
  sww.innerHTML=COLORS.map(c=>`<div class="sw${c===dlColor?' sel':''}" style="background:${c}" onclick="pickDlColor(this,'${c}')"></div>`).join('');
  addWrap.appendChild(sww);

  const addBtn=mk('button','btn bp');addBtn.textContent='+ Add deadline';
  addBtn.onclick=()=>{
    const icon=iconInp.value.trim()||'⏳';
    const label=labelInp.value.trim();
    const date=dateInp.value;
    const subtext=subInp.value.trim();
    if(!label){labelInp.focus();return;}
    if(!date){dateInp.focus();return;}
    const list=getDeadlines();
    list.push({id:'dl_'+Date.now(),label,date,subtext,icon,color:dlColor});
    setDeadlines(list);
    iconInp.value='';labelInp.value='';dateInp.value='';subInp.value='';
    renderDeadlines();renderCD();
  };
  addWrap.appendChild(addBtn);
  wrap.appendChild(addWrap);

  el.innerHTML='';el.appendChild(wrap);
}
function pickDlColor(el,c){dlColor=c;el.parentElement.querySelectorAll('.sw').forEach(s=>s.classList.remove('sel'));el.classList.add('sel');}

// ── BAD HABITS SETTINGS ──────────────────────────────────
function renderBadHabitSettings(){
  const el=document.getElementById('badhabits-list');if(!el)return;
  const habits=getBadHabits();
  const wrap=mk('div');

  if(!habits.length){
    const empty=mk('div');
    empty.style.cssText='color:var(--text3);font-size:13px;padding:.5rem 0 1rem';
    empty.textContent='No bad habits tracked yet — add one below.';
    wrap.appendChild(empty);
  }

  habits.forEach(h=>{
    const row=mk('div','di');
    row.innerHTML=`<div style="font-size:18px;flex-shrink:0;margin-top:1px">${x(h.icon||'⚠️')}</div>
      <div style="flex:1;padding-right:1.5rem;min-width:0;overflow-wrap:anywhere;word-break:break-word">
        <div style="font-weight:500;color:var(--text)">${x(h.name)}${h.color?` <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${h.color};margin-left:2px"></span>`:''}</div>
      </div>`;
    const del=mk('button','di-del');del.innerHTML='&times;';del.title='Delete';
    del.onclick=async ()=>{
      if(!(await sysConfirm('Remove "'+h.name+'"? Past history entries that already mention it are kept.')))return;
      setBadHabits(getBadHabits().filter(x=>x.id!==h.id));
      const checked=getBadChecks().filter(id=>id!==h.id);setBadChecks(checked);refreshSavedToday();
      renderBadHabitSettings();renderBadHabits();renderCard();
    };
    row.appendChild(del);
    wrap.appendChild(row);
  });

  const addWrap=mk('div','dream-add');
  const addLbl=mk('div','lbl');addLbl.textContent='Add new';addWrap.appendChild(addLbl);

  const row1=mk('div','dream-inp-row');
  const iconInp=mk('input','icon-inp');iconInp.type='text';iconInp.placeholder='⚠️';iconInp.maxLength=8;
  const nameInp=mk('input','inf');nameInp.type='text';nameInp.placeholder='e.g. Doomscrolling';nameInp.maxLength=40;nameInp.style.cssText='margin-bottom:0;flex:1';
  row1.appendChild(iconInp);row1.appendChild(nameInp);addWrap.appendChild(row1);

  if(bhColor===null)bhColor=COLORS[5];
  const swLbl=mk('div','il');swLbl.textContent='Color';addWrap.appendChild(swLbl);
  const sww=mk('div','sww');
  sww.innerHTML=COLORS.map(c=>`<div class="sw${c===bhColor?' sel':''}" style="background:${c}" onclick="pickBhColor(this,'${c}')"></div>`).join('');
  addWrap.appendChild(sww);

  const addBtn=mk('button','btn bp');addBtn.textContent='+ Add bad habit';
  addBtn.onclick=()=>{
    const icon=iconInp.value.trim()||'⚠️';
    const name=nameInp.value.trim();
    if(!name){nameInp.focus();return;}
    const list=getBadHabits();
    list.push({id:'bh_'+Date.now(),name,icon,color:bhColor});
    setBadHabits(list);
    iconInp.value='';nameInp.value='';
    renderBadHabitSettings();renderBadHabits();
  };
  addWrap.appendChild(addBtn);
  wrap.appendChild(addWrap);

  el.innerHTML='';el.appendChild(wrap);
}
function pickBhColor(el,c){bhColor=c;el.parentElement.querySelectorAll('.sw').forEach(s=>s.classList.remove('sel'));el.classList.add('sel');}

// ── STATS TAB ────────────────────────────────────────────
// All hand-built SVG — no chart library, keeps the app a single offline file.

let totalsPeriod='day';
function setTotalsPeriod(p){
  totalsPeriod=p;
  ['day','week','month','year'].forEach(k=>document.getElementById('tpb-'+k).classList.toggle('sel',k===p));
  renderTotalsChart();
}

// v14: last-7-days review
function weeklyData(){
  const map=statsDailyMap(),days=[];
  let d=TODAY;for(let i=0;i<7;i++){days.unshift(d);d=dayBefore(d);}
  const w={days,done:0,total:0,xp:0,active:0,bad:0,subj:{},badN:{}};
  days.forEach(ds=>{const r=map[ds];if(!r)return;
    w.done+=r.done||0;w.total+=r.total||0;w.xp+=r.xp||0;if((r.done||0)>0)w.active++;w.bad+=r.badCount||0;
    (r.bySubject||[]).forEach(s=>{const o=w.subj[s.name]||(w.subj[s.name]={done:0,total:0});o.done+=s.done;o.total+=s.total;});
    (r.badHabits||[]).forEach(h=>{w.badN[h.name]=(w.badN[h.name]||0)+1;});
  });
  return w;
}
function renderWeekly(){
  const el=document.getElementById('stat-week');if(!el)return;
  const w=weeklyData(),pct=w.total?Math.round(w.done/w.total*100):0;
  el.innerHTML='<div class="sg" style="grid-template-columns:repeat(4,1fr)">'
    +'<div class="st"><div class="sv">'+w.active+'/7</div><div class="sl">Active days</div></div>'
    +'<div class="st"><div class="sv">'+pct+'%</div><div class="sl">Tasks done</div></div>'
    +'<div class="st"><div class="sv" style="color:var(--purple)">'+w.xp+'</div><div class="sl">XP</div></div>'
    +'<div class="st"><div class="sv" style="color:var(--incomplete)">'+w.bad+'</div><div class="sl">Bad habits</div></div></div>';
}
function renderStats(){
  renderWeekly();
  window.renderInsights&&renderInsights();
  renderHeatmap();
  renderXPChart();
  renderDailyOutputChart();
  renderTotalsChart();
  renderSubjectBreakdown();
}

// Merge saved history + today's live numbers into one lookup by date.
function statsDailyMap(){
  const map={};
  histXP().forEach(h=>{map[h.date]={done:h.done,total:h.total,xp:h.xp,bySubject:h.bySubject,badCount:h.badCount||0,badHabits:h.badHabits||[]};});
  const{done,tot,todXP,badCount}=stats();
  map[TODAY]={done,total:tot,xp:todXP,bySubject:subjectBreakdownToday(),badCount,badHabits:badHabitsToday()};
  return map;
}

function renderHeatmap(){
  const el=document.getElementById('stat-heatmap');if(!el)return;
  const map=statsDailyMap();
  // Pure LOCAL arithmetic throughout — every date operation uses local Date methods
  // consistently, so there's no local/UTC mixing anywhere in this variant.
  const today=new Date(TODAY+'T00:00:00');
  const end=new Date(today);
  const start=new Date(end);start.setDate(start.getDate()-363); // ~52 weeks back
  start.setDate(start.getDate()-start.getDay()); // snap back to the preceding Sunday

  const vw=(typeof window!=='undefined'&&window.innerWidth)?window.innerWidth:9999;
  const cell=vw<420?7:vw<820?9:11,gap=vw<420?2:3,step=cell+gap;
  const weeks=Math.ceil((Math.round((end-start)/86400000)+1)/7);
  const w=weeks*step+30,h=7*step+20;

  const purples=['rgba(255,255,255,.05)','rgba(139,92,246,.28)','rgba(139,92,246,.5)','rgba(139,92,246,.72)','#8B5CF6'];
  const reds=['rgba(185,28,28,.28)','rgba(185,28,28,.45)','rgba(185,28,28,.65)','#B91C1C'];

  let rects='';
  let monthLabels='';
  let lastMonth=-1;
  for(let day=new Date(start);day<=end;day.setDate(day.getDate()+1)){
    const ds=localDateStr(day);
    const dow=day.getDay();
    const weekIdx=Math.floor(Math.round((day-start)/86400000)/7); // round: clock changes make some days 23 h
    const cx=30+weekIdx*step,cy=10+dow*step;
    const rec=map[ds];
    let fill=purples[0],tip=`${ds}: no data`;
    if(rec&&(rec.total>0||rec.badCount>0)){
      const badOutweighs=rec.badCount>0&&rec.badCount>=rec.done;
      if(badOutweighs){
        const rl=rec.badCount>=4?3:rec.badCount>=3?2:rec.badCount>=1?1:0;
        fill=reds[rl];
        tip=`${ds}: ${rec.badCount} bad habit${rec.badCount===1?'':'s'} outweighed ${rec.done}/${rec.total} done`;
      }else{
        const pct=rec.total?rec.done/rec.total:0;
        const level=pct>=1?4:pct>=.67?3:pct>=.34?2:pct>0?1:0;
        fill=purples[level];
        tip=`${ds}: ${rec.done}/${rec.total} done`+(rec.badCount?` · ${rec.badCount} bad habit${rec.badCount===1?'':'s'}`:'');
      }
    }
    rects+=`<rect x="${cx}" y="${cy}" width="${cell}" height="${cell}" rx="2" fill="${fill}"><title>${x(tip)}</title></rect>`;
    if(dow===0&&day.getMonth()!==lastMonth){
      lastMonth=day.getMonth();
      const mlab=day.toLocaleDateString('en-US',{month:'short'});
      monthLabels+=`<text x="${cx}" y="8" font-size="9" fill="var(--text3)" font-family="var(--mono)">${mlab}</text>`;
    }
  }
  const dayLabels=['','Mon','','Wed','','Fri',''].map((l,i)=>l?`<text x="0" y="${10+i*step+9}" font-size="9" fill="var(--text3)" font-family="var(--mono)">${l}</text>`:'').join('');

  el.innerHTML=`<div style="overflow-x:auto;overflow-y:hidden;max-width:100%;-webkit-overflow-scrolling:touch;touch-action:pan-x" id="heatmap-scroll"><svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" style="min-width:${w}px;display:block">${monthLabels}${dayLabels}${rects}</svg></div>
    <div style="font-size:10px;color:var(--text3);margin-bottom:6px">Scroll to see earlier weeks →</div>
    <div style="display:flex;align-items:center;gap:4px;margin-top:8px;font-size:10px;color:var(--text3);flex-wrap:wrap">
      <span>Less</span>
      <span style="width:9px;height:9px;border-radius:2px;background:rgba(255,255,255,.05);display:inline-block"></span>
      <span style="width:9px;height:9px;border-radius:2px;background:rgba(139,92,246,.28);display:inline-block"></span>
      <span style="width:9px;height:9px;border-radius:2px;background:rgba(139,92,246,.5);display:inline-block"></span>
      <span style="width:9px;height:9px;border-radius:2px;background:rgba(139,92,246,.72);display:inline-block"></span>
      <span style="width:9px;height:9px;border-radius:2px;background:#8B5CF6;display:inline-block"></span>
      <span style="margin-left:4px">More</span>
      <span style="margin-left:14px;width:9px;height:9px;border-radius:2px;background:#B91C1C;display:inline-block"></span>
      <span>Bad habits outweighed the day</span>
    </div>`;
  // Show the current/most recent week by default — scroll back manually for older history.
  // Deferred via double rAF: on a real device, scrollWidth can still reflect the OLD/empty
  // layout in the same tick we just set innerHTML — reading it too early silently no-ops
  // the scroll. Waiting for the next two paint frames guarantees layout has caught up.
  const scroller=document.getElementById('heatmap-scroll');
  if(scroller){
    const doScroll=()=>{scroller.scrollLeft=scroller.scrollWidth;};
    if(typeof requestAnimationFrame==='function'){
      requestAnimationFrame(()=>requestAnimationFrame(doScroll));
    }else{
      setTimeout(doScroll,50);
    }
    setTimeout(doScroll,150); // extra safety net in case rAF still fires too early on some devices
  }
}

function renderXPChart(){
  const el=document.getElementById('stat-xpchart');if(!el)return;
  const hist=histXP().filter(h=>h.date!==TODAY).sort((a,b)=>a.date.localeCompare(b.date));
  const{totXP}=stats();
  let cum=0;
  const cumPoints=hist.map(h=>{cum+=h.xp||0;return{date:h.date,xp:Math.max(0,cum)};}); // same sum as stats(): only the shown total stops at 0
  cumPoints.push({date:TODAY,xp:totXP});

  if(cumPoints.length<2){
    el.innerHTML='<div style="color:var(--text3);font-size:13px;padding:.75rem 0">Not enough history yet — save a few more days to see your XP trend.</div>';
    return;
  }

  const W=680,H=180,padL=44,padB=22,padT=10,padR=10;
  const t0=new Date(cumPoints[0].date+'T00:00:00').getTime();
  const t1=new Date(cumPoints[cumPoints.length-1].date+'T00:00:00').getTime();
  const span=Math.max(1,t1-t0);
  const maxXP=Math.max(1,...cumPoints.map(p=>p.xp));

  const xAt=p=>padL+((new Date(p.date+'T00:00:00').getTime()-t0)/span)*(W-padL-padR);
  const yAt=p=>padT+(1-(p.xp/maxXP))*(H-padT-padB);

  const linePts=cumPoints.map(p=>`${xAt(p).toFixed(1)},${yAt(p).toFixed(1)}`).join(' ');
  const areaPts=`${padL},${H-padB} ${linePts} ${xAt(cumPoints[cumPoints.length-1]).toFixed(1)},${H-padB}`;

  const gridY=[0,.25,.5,.75,1].map(f=>{
    const y=padT+f*(H-padT-padB);
    const val=Math.round(maxXP*(1-f));
    return`<line x1="${padL}" y1="${y}" x2="${W-padR}" y2="${y}" stroke="var(--border)" stroke-width="1"/><text x="4" y="${y+3}" font-size="9" fill="var(--text3)" font-family="var(--mono)">${val}</text>`;
  }).join('');

  const firstLab=new Date(cumPoints[0].date+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'});
  const lastLab='Today';

  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}">
    ${gridY}
    <polygon points="${areaPts}" fill="rgba(139,92,246,.15)"/>
    <polyline points="${linePts}" fill="none" stroke="#8B5CF6" stroke-width="2"/>
    <text x="${padL}" y="${H-6}" font-size="10" fill="var(--text3)" font-family="var(--mono)">${x(firstLab)}</text>
    <text x="${W-padR-32}" y="${H-6}" font-size="10" fill="var(--text3)" font-family="var(--mono)">${x(lastLab)}</text>
  </svg>`;
}

// Day-over-day XP bars — theme color if that day matched/beat the day before, red if it dropped.
// (Cumulative XP can never go down by definition, so "upgrade/degrade" only makes sense day-to-day.)
function renderDailyOutputChart(){
  const el=document.getElementById('stat-daily');if(!el)return;
  const hist=histXP().filter(h=>h.date!==TODAY).sort((a,b)=>a.date.localeCompare(b.date));
  const{todXP}=stats();
  const pts=hist.map(h=>({date:h.date,xp:h.xp||0}));
  pts.push({date:TODAY,xp:todXP});
  const recent=pts.slice(-30); // last 30 saved days keeps bars readable

  if(recent.length<2){
    el.innerHTML='<div style="color:var(--text3);font-size:13px;padding:.75rem 0">Not enough history yet — save a few more days to see day-to-day changes.</div>';
    return;
  }

  const W=680,H=140,padL=8,padB=8,padT=8,padR=8;
  const maxAbs=Math.max(1,...recent.map(p=>Math.abs(p.xp)));
  const baseline=padT+(H-padT-padB)/2;
  const halfH=(H-padT-padB)/2;
  const bw=(W-padL-padR)/recent.length;

  const bars=recent.map((p,i)=>{
    const prev=i>0?recent[i-1].xp:p.xp;
    const barLen=Math.max(1,(Math.abs(p.xp)/maxAbs)*halfH);
    const bx=padL+i*bw;
    const by=p.xp>=0?baseline-barLen:baseline;
    const color=p.xp<0?'var(--incomplete)':(p.xp>=prev?'#8B5CF6':'var(--incomplete)');
    const dlab=new Date(p.date+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'});
    return`<rect x="${(bx+1).toFixed(1)}" y="${by.toFixed(1)}" width="${Math.max(1,bw-2).toFixed(1)}" height="${barLen.toFixed(1)}" rx="2" fill="${color}"><title>${x(dlab+': '+p.xp+' XP')}</title></rect>`;
  }).join('');
  const baselineLine=`<line x1="${padL}" y1="${baseline}" x2="${W-padR}" y2="${baseline}" stroke="var(--border)" stroke-width="1"/>`;

  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}">${baselineLine}${bars}</svg>`;
}

// Totals grouped by day/week/month/year, toggled via the buttons above the chart.
function renderTotalsChart(){
  const el=document.getElementById('stat-totals');if(!el)return;
  const map=statsDailyMap();
  const entries=Object.keys(map).map(ds=>({date:ds,xp:map[ds].xp||0})).sort((a,b)=>a.date.localeCompare(b.date));

  if(!entries.length){
    el.innerHTML='<div style="color:var(--text3);font-size:13px;padding:.75rem 0">No data yet.</div>';
    return;
  }

  const keyFor={
    day:e=>e.date,
    week:e=>{const d=new Date(e.date+'T00:00:00');const day0=new Date(d);day0.setDate(d.getDate()-d.getDay());return localDateStr(day0);},
    month:e=>e.date.slice(0,7),
    year:e=>e.date.slice(0,4)
  }[totalsPeriod];

  const grouped={};
  entries.forEach(e=>{const k=keyFor(e);grouped[k]=(grouped[k]||0)+e.xp;});
  const keys=Object.keys(grouped).sort();
  const recent=keys.slice(-24); // keep the bar count readable regardless of period

  if(recent.length<2){
    el.innerHTML='<div style="color:var(--text3);font-size:13px;padding:.75rem 0">Not enough history yet for this view — save a few more days to see totals build up.</div>';
    return;
  }

  const labelFor={
    day:k=>new Date(k+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'}),
    week:k=>'Wk of '+new Date(k+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'}),
    month:k=>new Date(k+'-01T12:00:00').toLocaleDateString('en-US',{month:'short',year:'2-digit'}),
    year:k=>k
  }[totalsPeriod];

  const W=680,H=150,padL=8,padB=20,padT=8,padR=8;
  const maxXP=Math.max(1,...recent.map(k=>grouped[k]));
  const bw=(W-padL-padR)/recent.length;

  const bars=recent.map((k,i)=>{
    const val=grouped[k];
    const bh=Math.max(1,(val/maxXP)*(H-padT-padB));
    const bx=padL+i*bw,by=H-padB-bh;
    return`<rect x="${(bx+1).toFixed(1)}" y="${by.toFixed(1)}" width="${Math.max(1,bw-2).toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="#8B5CF6"><title>${x(labelFor(k)+': '+val+' XP')}</title></rect>`;
  }).join('');

  const firstLab=recent.length?labelFor(recent[0]):'';
  const lastLab=recent.length?labelFor(recent[recent.length-1]):'';

  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}">
    ${bars}
    <text x="${padL}" y="${H-4}" font-size="9" fill="var(--text3)" font-family="var(--mono)">${x(firstLab)}</text>
    <text x="${W-padR-60}" y="${H-4}" font-size="9" fill="var(--text3)" font-family="var(--mono)">${x(lastLab)}</text>
  </svg>`;
}

function renderSubjectBreakdown(){
  const el=document.getElementById('stat-subjects');if(!el)return;
  const map=statsDailyMap();
  const trackedDays=Object.keys(map).length;

  const agg={};
  Object.values(map).forEach(rec=>{
    (rec.bySubject||[]).forEach(s=>{
      if(!agg[s.id])agg[s.id]={name:s.name,color:s.color,done:0,total:0,bad:false};
      agg[s.id].done+=s.done;agg[s.id].total+=s.total;
      agg[s.id].name=s.name;agg[s.id].color=s.color; // keep most recent name/color seen
    });
  });
  const subjectRows=Object.values(agg).filter(s=>s.total>0).sort((a,b)=>b.total-a.total);

  const badDaysCount=Object.values(map).filter(rec=>(rec.badCount||0)>0).length;
  const hasBadHabits=getBadHabits().length>0;
  const badPct=trackedDays?Math.round((badDaysCount/trackedDays)*100):0;

  const dates=Object.keys(map).sort().reverse(); // most recent first
  let clean=0;
  for(const ds of dates){if((map[ds].badCount||0)===0)clean++;else break;}

  if(!subjectRows.length&&!hasBadHabits){
    el.innerHTML='<div style="color:var(--text3);font-size:13px;padding:.75rem 0">No data yet — this builds up as you save days going forward.</div>';
    return;
  }

  const subjectHtml=subjectRows.map(s=>{
    const pct=Math.round((s.done/s.total)*100);
    return`<div style="padding:8px 0">
      <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text2);margin-bottom:4px">
        <span>${x(s.name)}</span><span style="color:var(--text3);font-family:var(--mono)">${s.done}/${s.total} · ${pct}%</span>
      </div>
      <div class="hbw"><div class="hbr" style="width:${pct}%;background:${s.color||'var(--purple)'}"></div></div>
    </div>`;
  }).join('');

  const badHtml=`<div style="padding:8px 0">
    <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text2);margin-bottom:4px">
      <span>⚠️ Days with a bad habit</span><span style="color:var(--text3);font-family:var(--mono)">${badDaysCount}/${trackedDays} days · ${badPct}%</span>
    </div>
    <div class="hbw"><div class="hbr" style="width:${badPct}%;background:var(--incomplete)"></div></div>
  </div>`;

  const cleanHtml=hasBadHabits?`<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0 12px;border-bottom:1px solid var(--border);margin-bottom:2px">
    <span style="font-size:12px;color:var(--text3)">Current clean streak</span>
    <span style="font-size:16px;font-weight:600;color:${clean>0?'var(--purple)':'var(--text3)'}">${clean} day${clean===1?'':'s'}</span>
  </div>`:'';

  const badHeading=hasBadHabits?`<div style="font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:var(--incomplete);margin:14px 0 2px;padding-top:10px;border-top:1px solid var(--border)">⚠️ Bad Habits</div>`:'';

  el.innerHTML=subjectHtml+(hasBadHabits?badHeading+cleanHtml+badHtml:'');
}

init();

// v14: TODAY is fixed when the page loads. If the app stays open past midnight, reload so
// the new day starts cleanly (an unsaved log line is kept on the day it was written).
function checkDayRollover(){
  if(localDateStr(new Date())===TODAY)return;
  const ta=document.getElementById('nta');
  if(ta&&ta.value.trim())addNoteEntry();
  location.reload();
}
setInterval(checkDayRollover,30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkDayRollover();});
addEventListener('focus',checkDayRollover);
addEventListener('pageshow',e=>{if(e.persisted)checkDayRollover();}); // page brought back from the browser's memory
addEventListener('pointerdown',checkDayRollover,true); // a tap after midnight never lands on yesterday

// v14: keyboard shortcuts for PC — 1-6 tabs, D done, S skip, N write log, Ctrl/Cmd+Z undo
document.addEventListener('keydown',e=>{
  const t=e.target,typing=t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  if(typing||document.querySelector('.sys-modal'))return;
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'){if(undoFn){e.preventDefault();undoFn();}return;}
  if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return; // holding D must not complete the whole list
  const k=e.key.toLowerCase(),tabs=[...document.querySelectorAll('.tab')];
  if(/^[1-6]$/.test(k)){const b=tabs[+k-1];if(b){e.preventDefault();b.click();}return;}
  const onToday=document.getElementById('panel-today').classList.contains('active');
  if(!onToday||document.querySelector('.sh.on'))return;
  if(k==='d'){const b=document.querySelector('#nextup .nb:not(.nb2)');if(b){e.preventDefault();b.click();}}
  else if(k==='s'){const b=document.querySelector('#nextup .nb2');if(b){e.preventDefault();b.click();}}
  else if(k==='n'){e.preventDefault();hsSheet('log');}
});
