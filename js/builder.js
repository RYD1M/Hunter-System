// ════════════════════════════════════════════════════════
//  QUEST BUILDER: a guided setup with no files and no Settings. Four short steps:
//  pick the areas of your life, tap suggested daily quests (or type your own), say which
//  area matters most, and add extras if you like. It hands the result to the same code that
//  loads a setup file (hsApplySetup in setup.js), so everything it makes is a normal
//  subject and task that Settings and Today can change later.
// ════════════════════════════════════════════════════════
(()=>{
const AREAS=[
  {name:'Health',stat:'VIT',icon:'💧',color:'#10B981',tasks:['Drink 8 glasses of water','In bed before 11 pm','Walk for 20 minutes','Eat one fruit','No phone in the first hour after waking']},
  {name:'Fitness',stat:'STR',icon:'💪',color:'#EF4444',tasks:['30 push-ups','10 minutes of stretching',{text:'Workout',days:['Mon','Wed','Fri']},'Run 2 km','50 squats']},
  {name:'Study',stat:'INT',icon:'📚',color:'#3B82F6',tasks:['Two focused study hours','Review today\'s class notes','Solve 10 practice questions','Revise one old topic','Pack my bag for tomorrow']},
  {name:'Coding',stat:'INT',icon:'💻',color:'#06B6D4',tasks:['Code for one hour','Solve one coding problem','Read one page of documentation','Push my code to GitHub']},
  {name:'A new skill',stat:'INT',icon:'🎯',color:'#8B5CF6',tasks:['Practise for 30 minutes','Watch one lesson','Write one line about what I learned']},
  {name:'Reading',stat:'INT',icon:'📖',color:'#F59E0B',tasks:['Read 10 pages','Read for 20 minutes before sleep']},
  {name:'Work',stat:'FOC',icon:'💼',color:'#64748B',tasks:['Do the most important task first','Check messages only twice','Plan tomorrow\'s work']},
  {name:'Mind',stat:'SPI',icon:'🧘',color:'#A78BFA',tasks:['5 minutes of slow breathing','Write 3 good things about today','10 minutes outside without my phone']},
  {name:'Home and family',stat:'DIS',icon:'🏠',color:'#FB923C',tasks:['Tidy my room for 10 minutes','Help at home','Talk to my family']},
  {name:'Money',stat:'DIS',icon:'💰',color:'#F472B6',tasks:['Write down what I spent today','Save a little today','Skip one thing I don\'t need']}
];
const HABITS=[['Scrolling in bed','📱'],['Sleeping late','😴'],['Junk food','🍔'],['Gaming too long','🎮'],['Skipping class','🏫'],['Putting things off','⏳']];
const LEVELS=[['CRITICAL','Most important'],['HIGH','Important'],['NORMAL','Normal']];
const STEPS=['Areas','Daily quests','What matters most','Extras'];
const OWN_COLORS=['#22D3EE','#84CC16','#E879F9','#FACC15','#2DD4BF','#F87171'];
const tx=t=>typeof t==='object'?t.text:t,same=(a,b)=>String(a).trim().toLowerCase()===String(b).trim().toLowerCase();
const DAYS={Mon:'Mon',Tue:'Tue',Wed:'Wed',Thu:'Thu',Fri:'Fri',Sat:'Sat',Sun:'Sun'};

let o=null,step=0,S=null;
const fresh=()=>({areas:[],habits:[],ownHabits:[],dl:{label:'',date:''},goal:''});

// What you picked: each area keeps its suggestions, the quests you chose and how much it matters.
function pickArea(a){
  const have=S.areas.find(z=>same(z.name,a.name));
  if(have){S.areas=S.areas.filter(z=>z!==have);return;}
  S.areas.push({name:a.name,stat:a.stat,icon:a.icon,color:a.color,sugg:a.tasks.slice(),sel:a.tasks.slice(0,2).map(t=>typeof t==='object'?{...t}:{text:t}),prio:S.areas.length?'HIGH':'CRITICAL'});
}
function ownArea(name){
  name=name.trim().slice(0,40);if(!name)return false;
  const known=AREAS.find(a=>same(a.name,name));if(known){if(!S.areas.some(z=>same(z.name,name)))pickArea(known);return true;}
  if(S.areas.some(z=>same(z.name,name)))return true;
  const used=S.areas.length;S.areas.push({name,icon:'⭐',color:OWN_COLORS[used%OWN_COLORS.length],sugg:[],sel:[],prio:used?'HIGH':'CRITICAL'});return true;
}

// The window is made once (it unfolds once); each tap only redraws what is inside it.
function frame(body,foot){
  if(!q('.qb'))o.innerHTML='<section class="qw qb" role="dialog" aria-modal="true" aria-labelledby="qb-t"><header class="qw-h"><span class="qw-i">!</span><h2 id="qb-t">Quest builder</h2></header>'
    +'<div class="qb-steps"></div><div class="qb-body"></div><div class="ask-b qb-foot"></div></section>';
  const st=q('.qb-steps');st.setAttribute('aria-label','Step '+(step+1)+' of '+STEPS.length+': '+STEPS[step]);
  st.innerHTML=STEPS.map((n,i)=>'<i class="'+(i<step?'done':i===step?'on':'')+'"></i>').join('');
  q('.qb-body').innerHTML=body;q('.qb-foot').innerHTML=foot;
}
const q=s=>o.querySelector(s),qa=s=>[...o.querySelectorAll(s)];
const chip=(cls,on,inner,data)=>'<button class="'+cls+(on?' on':'')+'" aria-pressed="'+!!on+'" '+data+'>'+inner+'</button>';
const ownRow=(id,ph,label)=>'<div class="qb-own"><input class="inf" id="'+id+'" type="text" maxlength="160" autocomplete="off" placeholder="'+ph+'" aria-label="'+label+'"><button class="btn ba" data-own="'+id+'">Add</button></div>';
function onOwn(id,fn){ // typing your own: the Add button or the Enter key
  const i=q('#'+id),go=()=>{if(!i.value.trim()){i.focus();return;}if(fn(i.value)!==false){i.value='';draw(id);}};
  q('[data-own="'+id+'"]').onclick=go;i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go();}};
}

function draw(focusId){
  const keep=q('.qb-body')?q('.qb-body').scrollTop:0;
  if(step===0){
    const mine=getSubjs();
    frame('<p class="ask-p">What do you want to level up?</p><p class="qb-sub">Pick one or more. Each one becomes a group of daily quests.</p>'
      +'<div class="qb-grid">'+AREAS.map((a,i)=>chip('qb-area',S.areas.some(z=>same(z.name,a.name)),'<span class="qb-ic">'+a.icon+'</span><b>'+x(a.name)+'</b>'+(mine.some(z=>same(z.name,a.name))?'<small>on your board</small>':''),'data-a="'+i+'" style="--c:'+a.color+'"')).join('')
      +S.areas.filter(z=>!AREAS.some(a=>same(a.name,z.name))).map(z=>chip('qb-area',true,'<span class="qb-ic">'+z.icon+'</span><b>'+x(z.name)+'</b>','data-own-area="'+x(z.name)+'" style="--c:'+z.color+'"')).join('')+'</div>'
      +ownRow('qb-oa','Something else? Type it here','Another area'),
      '<button class="btn ba" id="qb-x">Not now</button><button class="btn bp" id="qb-n">Next</button>');
    qa('[data-a]').forEach(b=>b.onclick=()=>{pickArea(AREAS[+b.dataset.a]);draw();q('[data-a="'+b.dataset.a+'"]').focus({preventScroll:true});});
    qa('[data-own-area]').forEach(b=>b.onclick=()=>{S.areas=S.areas.filter(z=>!same(z.name,b.dataset.ownArea));draw();});
    onOwn('qb-oa',ownArea);
    q('#qb-x').onclick=close;
    q('#qb-n').onclick=()=>{if(!S.areas.length){sysAlert('Pick at least one area.');return;}go(1);};
  }else if(step===1){
    const n=S.areas.reduce((t,a)=>t+a.sel.length,0);
    frame('<p class="ask-p">What will you do every day?</p><p class="qb-sub">Tap to choose. <b class="qb-n">'+n+' daily quest'+(n===1?'':'s')+'</b> so far. Start small: you can add more any time.</p>'
      +S.areas.map((a,ai)=>{
        const all=[...a.sugg.map(t=>typeof t==='object'?t:{text:t})];a.sel.forEach(t=>{if(!all.some(z=>same(z.text,t.text)))all.push(t);});
        return '<div class="qb-sec" style="--c:'+a.color+'"><h3><span>'+a.icon+'</span>'+x(a.name)+'</h3><div class="qb-chips">'
          +all.map(t=>chip('qb-chip',a.sel.some(z=>same(z.text,t.text)),x(t.text)+(t.days?'<small>'+t.days.map(d=>DAYS[d]||d).join(' ')+'</small>':''),'data-ai="'+ai+'" data-t="'+x(t.text)+'"')).join('')
          +'</div>'+ownRow('qb-ot'+ai,'Your own quest for '+x(a.name),'Your own quest for '+x(a.name))+'</div>';
      }).join(''),
      '<button class="btn ba" id="qb-b">Back</button><button class="btn bp" id="qb-n">Next</button>');
    qa('.qb-chip').forEach(b=>b.onclick=()=>{
      const a=S.areas[+b.dataset.ai],t=b.dataset.t,had=a.sel.find(z=>same(z.text,t));
      if(had)a.sel=a.sel.filter(z=>z!==had);else{const s=a.sugg.find(z=>same(tx(z),t));a.sel.push(typeof s==='object'?{...s}:{text:t});}
      draw();const f=qa('.qb-chip').find(z=>z.dataset.ai===b.dataset.ai&&z.dataset.t===t);if(f)f.focus({preventScroll:true});
    });
    S.areas.forEach((a,ai)=>onOwn('qb-ot'+ai,v=>{v=v.trim().slice(0,160);if(!a.sel.some(z=>same(z.text,v)))a.sel.push({text:v});}));
    q('#qb-b').onclick=()=>go(0);
    q('#qb-n').onclick=()=>{const e=S.areas.find(a=>!a.sel.length);if(e){sysAlert('Add at least one quest to '+e.name+', or go back and remove it.');const i=q('#qb-ot'+S.areas.indexOf(e));i.scrollIntoView({block:'center',behavior:'smooth'});i.focus({preventScroll:true});return;}go(2);}; // shows you the area that still needs one
  }else if(step===2){
    frame('<p class="ask-p">Which matters most?</p><p class="qb-sub">Quests from your most important areas come first in <b>Do now</b>.</p>'
      +S.areas.map((a,ai)=>'<div class="qb-row" style="--c:'+a.color+'"><span class="qb-rn"><span>'+a.icon+'</span>'+x(a.name)+'</span><div class="qb-seg" role="group" aria-label="How much '+x(a.name)+' matters">'
        +LEVELS.map(([k,n])=>chip('qb-lv',a.prio===k,n,'data-ai="'+ai+'" data-p="'+k+'"')).join('')+'</div></div>').join(''),
      '<button class="btn ba" id="qb-b">Back</button><button class="btn bp" id="qb-n">Next</button>');
    qa('.qb-lv').forEach(b=>b.onclick=()=>{S.areas[+b.dataset.ai].prio=b.dataset.p;draw();q('.qb-lv[data-ai="'+b.dataset.ai+'"][data-p="'+b.dataset.p+'"]').focus({preventScroll:true});});
    q('#qb-b').onclick=()=>go(1);q('#qb-n').onclick=()=>go(3);
  }else{
    const hab=[...HABITS,...S.ownHabits.map(n=>[n,'⚠️'])];
    frame('<p class="ask-p">A few extras</p><p class="qb-sub">All optional. Skip anything you don\'t need.</p>'
      +'<div class="qb-sec" style="--c:#ff6b7a"><h3><span>🚫</span>Bad habits to avoid</h3><p class="qb-hint">Marking one on a day costs a little XP. Being honest keeps the System fair.</p><div class="qb-chips">'
      +hab.map(([n,i])=>chip('qb-chip qb-bad',S.habits.includes(n),i+' '+x(n),'data-h="'+x(n)+'"')).join('')+'</div>'+ownRow('qb-oh','Another bad habit','Another bad habit')+'</div>'
      +'<div class="qb-sec" style="--c:#fbbf24"><h3><span>⏳</span>A deadline</h3><div class="qb-two"><input class="inf" id="qb-dl" type="text" maxlength="60" placeholder="e.g. Final exams" aria-label="Deadline name" value="'+x(S.dl.label)+'"><input class="inf" id="qb-dd" type="date" min="'+TODAY+'" aria-label="Deadline date" value="'+x(S.dl.date)+'"></div></div>'
      +'<div class="qb-sec" style="--c:#38bdf8"><h3><span>🏆</span>A goal</h3><input class="inf" id="qb-g" type="text" maxlength="80" placeholder="e.g. Reach D-Rank this month" aria-label="A goal" value="'+x(S.goal)+'"></div>',
      '<button class="btn ba" id="qb-b">Back</button><button class="btn bp" id="qb-n">Create my quests</button>');
    qa('.qb-bad').forEach(b=>b.onclick=()=>{const h=b.dataset.h;S.habits=S.habits.includes(h)?S.habits.filter(z=>z!==h):[...S.habits,h];keepExtras();draw();});
    onOwn('qb-oh',v=>{v=v.trim().slice(0,40);keepExtras();if(!S.ownHabits.some(z=>same(z,v))&&!HABITS.some(([z])=>same(z,v)))S.ownHabits.push(v);if(!S.habits.includes(v))S.habits.push(v);});
    q('#qb-b').onclick=()=>{keepExtras();go(2);};q('#qb-n').onclick=create;
  }
  const b=q('.qb-body');if(b)b.scrollTop=keep;
  if(focusId&&q('#'+focusId))q('#'+focusId).focus({preventScroll:true});
}
function keepExtras(){if(step!==3)return;S.dl={label:q('#qb-dl').value,date:q('#qb-dd').value};S.goal=q('#qb-g').value;}
function go(n){step=n;draw();const b=q('.qb-body');if(b)b.scrollTop=0;const f=q('.qb-area,.qb-chip,.qb-lv,#qb-n');if(f)f.focus({preventScroll:true});}

function create(){
  keepExtras();
  if(S.dl.label.trim()&&!S.dl.date){sysAlert('Pick a date for "'+S.dl.label.trim()+'", or clear its name.');q('#qb-dd').focus();return;}
  if(S.dl.date&&!S.dl.label.trim()){sysAlert('Give the deadline a name, or clear its date.');q('#qb-dl').focus();return;}
  const habitIcon=n=>(HABITS.find(([z])=>same(z,n))||[0,'⚠️'])[1];
  const setup={app:'hunter-setup',
    subjects:S.areas.map(a=>({name:a.name,stat:a.stat,color:a.color,priority:a.prio,tasks:a.sel.map(t=>t.days?{text:t.text,days:t.days}:t.text)})),
    badHabits:S.habits.map(n=>({name:n,icon:habitIcon(n)})),
    deadlines:S.dl.label.trim()&&S.dl.date?[{label:S.dl.label.trim(),date:S.dl.date}]:[],
    goals:S.goal.trim()?[{title:S.goal.trim(),icon:'🏆'}]:[]};
  const n=hsApplySetup(setup);close(true);
  if(window.hsBanner)hsBanner('QUESTS ASSIGNED',n.tasks?n.tasks+' daily quest'+(n.tasks===1?'':'s')+' ready':'Your board is ready');
}

function close(made){
  if(!o)return;document.removeEventListener('keydown',key,true);o.remove();o=null;
  if(made!==true&&back&&back.isConnected)back.focus({preventScroll:true});
}
let back=null;
function key(e){
  if(!o)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(step>0){keepExtras();go(step-1);}else close();}
  else if(e.key==='Tab'){const f=qa('button,input').filter(z=>z.offsetParent),i=f.indexOf(document.activeElement)+(e.shiftKey?-1:1);e.preventDefault();f[(i+f.length)%f.length].focus();}
}
// The phone's Back button steps back through the builder instead of leaving the app.
addEventListener('popstate',()=>{if(!o)return;if(step>0){keepExtras();go(step-1);window.hsOpened&&hsOpened();}else close();});
window.hsBuilderOpen=()=>!!o;

window.openQuestBuilder=function(){
  if(o)return;if(window.hsSheet)hsSheet(null);
  back=document.activeElement;S=fresh();step=0;
  o=mk('div','sys-modal ask qb-wrap');document.body.appendChild(o);document.addEventListener('keydown',key,true);
  window.hsOpened&&hsOpened();draw();hsSound('open');
  const f=q('.qb-area');if(f)f.focus({preventScroll:true});
};
// Do you have anything to do yet? (A board with only prayer or quiet time counts as empty.)
window.hsBoardEmpty=()=>{const P=window.hsPrayers&&hsPrayers();return !getSubjs().some(s=>!P||s.id!==P.sid);};
})();
