// ════════════════════════════════════════════════════════
//  STARTER SETUP — the app ships empty. People can load a ready-made example,
//  or download it as a JSON file, edit it into their own and upload it.
//  Loading only ADDS: existing XP, history and tasks are kept.
// ════════════════════════════════════════════════════════
(()=>{
const PRIOS=['CRITICAL','HIGH','KEEP_ALIVE','NORMAL'];
const arr=v=>Array.isArray(v)?v:[];
const str=(v,n)=>(typeof v==='string'||typeof v==='number')?String(v).trim().slice(0,n):'';
const same=(a,b)=>String(a).trim().toLowerCase()===String(b).trim().toLowerCase();
// "days" may be names or numbers: ["Mon","Wed"] or [1,3]. All seven, or none, means every day.
const dayList=v=>{const d=[...new Set(arr(v).map(z=>typeof z==='number'?z:DAY_N.findIndex(n=>str(z,20).toLowerCase().startsWith(n.toLowerCase()))).filter(z=>Number.isInteger(z)&&z>=0&&z<7))].sort();return d.length&&d.length<7?d:null;};
const isDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(new Date(v+'T12:00:00'));
const hex=v=>/^#[0-9a-f]{6}$/i.test(v||'')?v:'';
let seq=0;const uid=p=>p+Date.now().toString(36)+(seq++).toString(36)+Math.random().toString(36).slice(2,5);

// The built-in example. Also the template people download, so it uses every feature once.
function starter(){
  const d=new Date(TODAY+'T12:00:00');d.setDate(d.getDate()+30);
  return{
    app:'hunter-setup',
    subjects:[
      {name:'Health',priority:'CRITICAL',color:'#10B981',tasks:['Drink 8 glasses of water','In bed on time','Walk for 20 minutes',{text:'Workout',days:['Mon','Wed','Fri']}]},
      {name:'Study or Work',priority:'CRITICAL',color:'#3B82F6',tasks:['One focused hour, phone away','Finish the most important task of the day']},
      {name:'Learn a Skill',priority:'HIGH',color:'#8B5CF6',tasks:['Practise for 30 minutes','Write one line about what I learned']},
      {name:'Reading',priority:'NORMAL',color:'#F59E0B',tasks:['Read 10 pages']},
      {name:'Home and Life',priority:'NORMAL',color:'#06B6D4',tasks:['Tidy up for 10 minutes','Plan tomorrow']}
    ],
    roadmaps:[
      {name:'My First Skill',color:'#22D3EE',note:'Rename this to anything you want to learn. Tap a topic\'s status to move it forward.',topics:[
        {name:'Learn the basics',goal:'Explain it in simple words',source:'One beginner course or book'},
        {name:'Practise every day',goal:'7 days of practice in a row'},
        {name:'Make something small',goal:'Finish one tiny project',key:true},
        {name:'Show it to someone',goal:'Get feedback and fix one thing'}
      ]}
    ],
    badHabits:[{name:'Scrolling in bed',icon:'📱'},{name:'Slept too late',icon:'😴'}],
    deadlines:[{label:'First 30 days',date:localDateStr(d),note:'Keep the streak alive'}],
    goals:[{title:'Reach D-Rank',description:'Earn the first 500 XP',icon:'🏆'}],
    dreams:[]
  };
}

// Tolerates stray text around the JSON, such as a copied code block.
function parse(text){
  const a=text.indexOf('{'),b=text.lastIndexOf('}');
  if(a<0||b<=a)return null;
  try{const o=JSON.parse(text.slice(a,b+1));return o&&typeof o==='object'?o:null;}catch{return null;}
}
const isSetup=o=>!!o&&!Object.keys(o).some(k=>k.startsWith('hs:'))&&['subjects','roadmaps','badHabits','deadlines','goals','dreams'].some(k=>Array.isArray(o[k]));
window.hsIsSetup=text=>isSetup(parse(text));

// Works out everything that would be added, without saving anything yet.
function plan(o){
  const subjs=getSubjs(),R=getRM(),dls=getDeadlines(),bad=getBadHabits(),dreams=getDreams(),goals=getGoals();
  const n={subjects:0,tasks:0,roadmaps:0,topics:0,badHabits:0,deadlines:0,goals:0,dreams:0};
  const color=(v,i)=>hex(v)||COLORS[i%COLORS.length];
  arr(o.subjects).slice(0,20).forEach(s=>{
    const name=str(s&&s.name,40);if(!name)return;
    const tasks=arr(s.tasks).map(t=>({text:str(t&&typeof t==='object'?t.text||t.name:t,160),days:dayList(t&&t.days)})).filter(t=>t.text).slice(0,20);
    let f=subjs.find(z=>same(z.name,name));
    if(!f){
      const p=str(s.priority,20).toUpperCase().replace(/[ -]/g,'_');
      f={id:uid('s'),name,color:color(s.color,subjs.length),priority:PRIOS.includes(p)?p:'HIGH',active:true,warning:str(s.warning||s.note,120)||undefined,stat:/^(STR|VIT|INT|FOC|SPI|DIS)$/.test(s.stat)?s.stat:undefined,tasks:[]};
      subjs.push(f);n.subjects++;
    }
    f.tasks=f.tasks||[];
    tasks.forEach(t=>{if(!f.tasks.some(z=>same(z.text,t.text))){f.tasks.push(t.days?t:{text:t.text});n.tasks++;}});
  });
  arr(o.roadmaps).slice(0,20).forEach(r=>{
    const name=str(r&&r.name,60);if(!name)return;
    let t=R.tracks.find(z=>same(z.name,name));
    if(!t){t={id:uid('x'),name,color:color(r.color,R.tracks.length+1),note:str(r.note,300),topics:[]};
      if(r.due&&isDate(r.due.date))t.due={upTo:Math.max(1,parseInt(r.due.upTo,10)||1),date:r.due.date};
      R.tracks.push(t);n.roadmaps++;}
    arr(r.topics).slice(0,60).forEach(p=>{
      const nm=str(p&&typeof p==='object'?p.name:p,100);if(!nm||t.topics.some(z=>same(z.name,nm)))return;
      t.topics.push({id:uid('x'),n:t.topics.length+1,name:nm,goal:str(p.goal,240),src:str(p.source||p.src,160),key:p.key===true,status:'todo',passedOn:null});n.topics++;
    });
  });
  arr(o.badHabits).slice(0,20).forEach(h=>{const name=str(h&&typeof h==='object'?h.name:h,40);if(!name||bad.some(z=>same(z.name,name)))return;
    bad.push({id:uid('bh_'),name,icon:str(h.icon,8)||'⚠️',color:COLORS[5]});n.badHabits++;});
  arr(o.deadlines).slice(0,20).forEach(d=>{const label=str(d&&d.label,60),date=str(d&&d.date,10);if(!label||!isDate(date)||dls.some(z=>same(z.label,label)&&z.date===date))return;
    dls.push({id:uid('dl_'),label,date,subtext:str(d.note||d.subtext,120),icon:str(d.icon,8)||'⏳',color:COLORS[3]});n.deadlines++;});
  const cards=(src,list,k)=>arr(src).slice(0,20).forEach(g=>{const title=str(g&&typeof g==='object'?g.title||g.name:g,80);if(!title||list.some(z=>same(z.title,title)))return;
    list.push({id:uid(k+'_'),icon:str(g.icon,8)||'🎯',title,desc:str(g.description||g.desc,200)});n[k]++;});
  cards(o.goals,goals,'goals');cards(o.dreams,dreams,'dreams');
  const save=()=>{
    if(n.subjects||n.tasks)setSubjs(subjs);
    if(n.roadmaps||n.topics)setRM(R);
    if(n.badHabits)setBadHabits(bad);
    if(n.deadlines)setDeadlines(dls);
    if(n.goals)setGoals(goals);
    if(n.dreams)setDreams(dreams);
  };
  return{n,save};
}

window.hsLoadSetup=async function(text){
  const o=parse(text);
  if(!o){sysAlert('That file is not valid JSON. Check for a missing comma, quote or bracket, or download the template again.');return false;}
  if(Object.keys(o).some(k=>k.startsWith('hs:'))){sysAlert('That is a full backup, not a setup. Use "Import backup" in Settings, Your data.');return false;}
  if(!isSetup(o)){sysAlert('No subjects or roadmaps found in that file. Start from the template.');return false;}
  const{n,save}=plan(o),L=[],add=(c,one,many)=>{if(c)L.push('• '+c+' '+(c===1?one:many));};
  add(n.subjects,'subject','subjects');add(n.tasks,'task','tasks');add(n.roadmaps,'roadmap','roadmaps');add(n.topics,'roadmap topic','roadmap topics');
  add(n.badHabits,'bad habit','bad habits');add(n.deadlines,'deadline','deadlines');add(n.goals,'goal','goals');add(n.dreams,'dream','dreams');
  if(!L.length){sysAlert('Nothing new to add: you already have everything in that setup.');return false;}
  if(!(await sysConfirm('Add this to your app?\n\n'+L.join('\n')+'\n\nYour XP, history and existing tasks stay as they are.')))return false;
  save();shown();
  hsSound('clear');sysAlert('Your setup is ready. Change anything in Settings or Roadmap.');
  return true;
};

function shown(){ // everything that shows the plan is drawn again, and Today comes to the front
  window.updatePrayerTasks&&updatePrayerTasks();refreshSavedToday();
  renderCD();renderBoard();renderCard();renderSealed();renderBadHabits();renderSList();renderDeadlines();renderBadHabitSettings();renderDreams();window.renderPrayerStrip&&renderPrayerStrip();
  document.querySelector('.tab').click();scrollTo(0,0);
}
// Used by the Quest builder: adds what it was given, no question asked, and says what was added.
window.hsApplySetup=function(o){const{n,save}=plan(o);save();shown();return n;};

window.openSetupGuide=function(){
  document.querySelectorAll('.tab')[4].click();
  openSetting(document.getElementById('setup-card'));
};

function downloadTemplate(){
  const url=URL.createObjectURL(new Blob([JSON.stringify(starter(),null,2)],{type:'application/json'})),a=document.createElement('a');
  a.href=url;a.download='hunter-starter-setup.json';document.body.appendChild(a);a.click();
  setTimeout(()=>{a.remove();URL.revokeObjectURL(url);},1000);
}
window.hsLoadStarter=()=>hsLoadSetup(JSON.stringify(starter()));

(window.HS_HOOKS=window.HS_HOOKS||[]).push(()=>{
  const el=document.getElementById('setup-body');if(!el)return;
  el.innerHTML='<div class="info-txt">Build your own daily quests in four short steps, or start from a ready-made plan. Both only add: your XP, history and current tasks stay.</div>'
    +'<div class="btn-row"><button class="btn bp" id="setup-build">Open the Quest builder</button><button class="btn ba" id="setup-starter">Use a ready-made plan</button></div>'
    +'<div class="stit" style="margin-top:1.4rem">Setup files</div><div class="info-txt">For sharing a plan, or writing a big one in a text editor: download the example, change it, then upload it. You see what will be added before anything changes.</div>'
    +'<div class="btn-row" style="margin-bottom:0"><button class="btn ba" id="setup-dl">Download the example</button><label class="file-label">Upload a setup file<input type="file" accept=".json,application/json" id="setup-file"></label></div>';
  document.getElementById('setup-build').onclick=()=>openQuestBuilder();
  document.getElementById('setup-starter').onclick=hsLoadStarter;
  document.getElementById('setup-dl').onclick=downloadTemplate;
  document.getElementById('setup-file').onchange=async e=>{const f=e.target.files[0];if(!f)return;
    let t='';try{t=await f.text();}catch{sysAlert('Could not read that file.');}e.target.value='';if(t)hsLoadSetup(t);};
});
})();
