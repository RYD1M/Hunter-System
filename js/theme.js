// ════════════════════════════════════════════════════════
//  THE SYSTEM REACTS TO YOU
//  · Rank colours: the whole interface takes the colour of your rank (E blue, D green,
//    C violet ...). Ranks never end, so past the named ones the colours keep turning.
//  · Penalty: lose a level or a rank and everything turns red. It stays red until you
//    climb one level or one rank above where you fell.
//  · Clock and greetings: the bar on top keeps the time and greets you by the time of day.
//  · Warnings: marking a bad habit gets a warning, harder the more it happens.
//  · Motivation: streak milestones and perfect days get a message from the System.
// ════════════════════════════════════════════════════════
(()=>{
// ── colours ──
const HUE=[205,150,268,315,42,22,335,175,55,282]; // E D C B A S SS SSS National Monarch
const MORE=[235,165,318,32,195,290,58,140];        // Monarch II, III ... keep turning, never red
const PEN=356,BASE=205;
const hueFor=ri=>ri<HUE.length?HUE[ri]:MORE[(ri-HUE.length)%MORE.length];
const toHsl=([r,g,b])=>{r/=255;g/=255;b/=255;const M=Math.max(r,g,b),m=Math.min(r,g,b),l=(M+m)/2;if(M===m)return[0,0,l];const d=M-m,s=l>.5?d/(2-M-m):d/(M+m);
  const h=M===r?(g-b)/d+(g<b?6:0):M===g?(b-r)/d+2:(r-g)/d+4;return[h*60,s,l];};
const toRgb=([h,s,l])=>{h=((h%360)+360)%360/360;if(!s)return[l,l,l].map(v=>Math.round(v*255));const q=l<.5?l*(1+s):l+s-l*s,p=2*l-q,f=t=>{t=(t+1)%1;return t<1/6?p+(q-p)*6*t:t<.5?q:t<2/3?p+(q-p)*(2/3-t)*6:p;};
  return[f(h+1/3),f(h),f(h-1/3)].map(v=>Math.round(v*255));};
let cur=null,base=null,turn=x=>x;
function paint(target,pen){
  const key=target+(pen?'p':'');if(key===cur)return;cur=key;
  const root=document.documentElement,st=getComputedStyle(root);
  if(!base){base=[];for(let i=1;;i++){const v=st.getPropertyValue('--t'+i).trim();if(!v)break;base.push(v.split(',').map(Number));}}
  // pen: every blue moves close to red; otherwise each blue turns by the same amount, so the light and dark shades keep their order
  turn=c=>{const[h,s,l]=toHsl(c);if(s<.08)return c;return toRgb([pen?PEN+(h-BASE)*.25:h+(target-BASE),pen?Math.min(1,s*1.05):s,l]);};
  base.forEach((c,i)=>{if(!pen&&target===BASE)root.style.removeProperty('--t'+(i+1));else root.style.setProperty('--t'+(i+1),turn(c).join(','));});
  document.body.classList.toggle('pen',!!pen);document.body.dataset.rank=pen?'pen':String(target);
}
window.hsTint=c=>turn(c); // used by the moving backgrounds (fx.js, scene.js)

// ── penalty: kept with your data (hs:pen), so it follows a backup to another device ──
const getPen=()=>{const v=_g('hs:pen',null);return v&&typeof v.at==='number'?v:null;};
function watch(){
  // a level OR a rank was lost (they use different XP steps, so either can fall alone)
  const s=stats(),last=_g('hs:lastLv',null),ri=rankIndexForXP(s.totXP),lastRi=_g('hs:lastRi',null);let pen=getPen();
  const lostLv=typeof last==='number'&&s.level<last,lostRk=typeof lastRi==='number'&&ri<lastRi;
  if(lostLv||lostRk){
    if(!pen){pen={at:s.level,ri,from:typeof last==='number'?last:s.level,since:TODAY,why:lostRk?'rank':'level'};_s('hs:pen',pen);}
    else{let ch=false;if(s.level<pen.at){pen.at=s.level;ch=true;}if(!(pen.ri<=ri)){pen.ri=ri;ch=true;}if(lostRk&&pen.why!=='rank'){pen.why='rank';ch=true;}if(ch)_s('hs:pen',pen);}
  }
  if(pen&&typeof pen.ri!=='number'){pen.ri=ri;_s('hs:pen',pen);} // from before ranks were remembered
  if(pen&&(s.level>pen.at||ri>pen.ri)){localStorage.removeItem('hs:pen');pen=null; // climb one level OR one rank
    setTimeout(()=>{if(window.hsBanner)hsBanner('PENALTY LIFTED','The System restores your colours. Stay on this path.','green');},1300);}
  if(last!==s.level)_s('hs:lastLv',s.level);if(lastRi!==ri)_s('hs:lastRi',ri);
  paint(hueFor(ri),!!pen);
  const bar=document.getElementById('pen-bar');
  if(bar){bar.hidden=!pen;if(pen)bar.innerHTML='<b>Penalty</b><span>'+(pen.why==='rank'?'Rank':'Level')+' lost. Reach <b>Lv. '+(pen.at+1)+'</b> or <b>'+rankNameForIndex(pen.ri+1)+'-Rank</b> to restore the System.</span>';}
}
window.hsPenalty=getPen;

// ── clock and greeting ──
const part=h=>h<5?'late':h<12?'morning':h<17?'afternoon':h<20?'evening':'night';
const GREET={morning:'Good morning',afternoon:'Good afternoon',evening:'Good evening',night:'Good night',late:'Late night'};
const nm=()=>{const n=(getCfg().hunterName||'').trim();return n&&n!==DEFAULT_CFG.hunterName?n:'Hunter';};
function clockLine(){const b=document.querySelector('.sysbar span');if(!b)return;const p=part(new Date().getHours());
  b.innerHTML='<i></i>'+GREET[p]+', '+x(nm())+(p==='late'?'. Rest soon':'');}
function greet(){ // once for each part of the day, when the app is opened
  const p=part(new Date().getHours()),k=TODAY+':'+p;if(_g('hsr:greet','')===k||document.querySelector('.sys-modal'))return;_s('hsr:greet',k);
  const s=stats(),left=s.tot-s.done,str=liveStreak();
  const sub=s.tot&&!left?'Every quest is cleared. Rest well.':left?left+' quest'+(left===1?'':'s')+' waiting'+(str>1?' · '+str+'-day streak':''):'Set your quests and begin.';
  if(window.hsBanner)hsBanner(GREET[p].toUpperCase()+', '+nm().toUpperCase(),sub);
}

// ── warnings for bad habits: harder each time ──
const WARN1=['Weakness detected. The System is watching.','You traded your goals for a moment of comfort. Was it worth it?','Every bad habit is a vote for the person you do not want to become.','That is XP you will not get back. Do one quest now to make up for it.'];
const WARN2=['Second failure today. Your future self is paying for this.','Twice in one day. This is how levels are lost.','You know better than this. Stop, and do one quest instead.'];
const WARN3=['CRITICAL: a pattern is forming. Keep going like this and your level will fall.','Enough. Put the phone down and finish one quest. Right now.','The System does not reward excuses. Turn this day around.'];
const pick=a=>a[Math.floor(Math.random()*a.length)];
function warn(id){
  const n=getBadChecks().length,h=getBadHabits().find(z=>z.id===id),name=h?h.name:'This habit';
  let days=0;for(let i=0;i<7;i++){const d=new Date(TODAY+'T12:00:00');d.setDate(d.getDate()-i);if(getBadChecks(localDateStr(d)).includes(id))days++;}
  const msg=days>=3?'"'+name+'": '+days+' of the last 7 days. This is becoming who you are. Break it today.':pick(n>=3?WARN3:n===2?WARN2:WARN1);
  sysWarn(n>=3||days>=3?'CRITICAL WARNING':'WARNING',msg);
}
function sysWarn(title,msg){
  document.querySelectorAll('.sys-warn').forEach(z=>z.remove());
  const w=mk('div','sys-warn');w.setAttribute('role','alert');w.innerHTML='<b>⚠ '+x(title)+'</b><span>'+x(msg)+'</span>';
  document.body.appendChild(w);requestAnimationFrame(()=>w.classList.add('on'));setTimeout(()=>{w.classList.remove('on');setTimeout(()=>w.remove(),500);},6000);
}
window.hsWarn=sysWarn;

// ── motivation: a message from the System at milestones, never more than once a day ──
const SPEECH={
  3:'Three days in a row. Most people quit before this point. You did not.',
  7:'One full week. This is not luck any more: a habit is forming, and the System has noticed.',
  14:'Two weeks of showing up. The person who started this would not recognise you.',
  21:'Twenty-one days. The hardest part is behind you. From here it gets easier, and you get stronger.',
  30:'A whole month. Discipline is no longer something you do. It is who you are.',
  50:'Fifty days. Others talk about change. You are living it.',
  100:'One hundred days. Few hunters ever reach this. Remember this day.'};
const MILES=[3,7,14,21,30,50,75,100,150,200,250,300,365];
function speech(n){return SPEECH[n]||n+' days without breaking. You are becoming someone others look up to. Do not stop now.';}
function motivate(){
  if(_g('hsr:motiv','')===TODAY||document.querySelector('.sys-modal'))return;
  const s=stats(),str=liveStreak();let seen=_g('hs:motivStreak',0);if(str<seen){seen=str;_s('hs:motivStreak',str);} // a broken streak can earn its milestones again
  let msg=null,title='System message';
  if(MILES.includes(str)&&str>seen&&s.done>0){msg=speech(str);title=str+'-day streak';_s('hs:motivStreak',str);}
  else if(s.tot&&s.done===s.tot){const y=new Date(TODAY+'T12:00:00');y.setDate(y.getDate()-1);const h=getHist().find(z=>z.date===localDateStr(y));
    if(h&&h.total>0&&h.done>=h.total){msg='Every quest cleared, two days running. Keep this pace and the next rank is close.';title='Perfect days';}}
  if(!msg)return;_s('hsr:motiv',TODAY);
  setTimeout(()=>showSpeech(title,msg),2900); // after the cheer of the moment itself
}
function showSpeech(title,msg){
  if(document.querySelector('.sys-modal'))return;
  const o=mk('div','sys-modal ask motiv');
  o.innerHTML='<section class="qw" role="dialog" aria-modal="true" aria-labelledby="mv-t"><header class="qw-h"><span class="qw-i">!</span><h2 id="mv-t">'+x(title)+'</h2></header><p class="ask-p">'+x(msg)+'</p><p class="mv-by">The System</p><button class="btn bp" id="mv-ok">Keep going</button></section>';
  const close=()=>{document.removeEventListener('keydown',key,true);o.remove();},key=e=>{if(e.key==='Escape'||e.key==='Enter'){e.preventDefault();close();}};
  document.body.appendChild(o);document.addEventListener('keydown',key,true);o.querySelector('#mv-ok').onclick=close;o.querySelector('#mv-ok').focus({preventScroll:true});hsSound('win');
}
window.hsSpeech=showSpeech;

HS_HOOKS.push(()=>{
  const app=document.querySelector('.app'),hud=document.querySelector('.hud');
  if(hud&&!document.getElementById('pen-bar')){const b=mk('div','pen-bar');b.id='pen-bar';b.hidden=true;b.setAttribute('role','status');hud.after(b);}
  watch();setInterval(clockLine,30000);if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',clockLine);else clockLine(); // the bar itself is made by intro.js, which runs after this
  const o=window.renderCard;window.renderCard=function(){const r=o.apply(this,arguments);watch();motivate();return r;};
  const t=window.toggleBadHabit;window.toggleBadHabit=function(id){const on=!getBadChecks().includes(id),r=t.apply(this,arguments);if(on)setTimeout(()=>warn(id),350);return r;};
  // greet after the start-up screen and the first-visit questions
  setTimeout(()=>{if(!(window.hsNeedsName&&(hsNeedsName()||hsNeedsFaith())))greet();},document.querySelector('.boot')?2500:700);
  if(app)app.dataset.themed='1';
});
})();
