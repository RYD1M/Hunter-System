(()=>{ // ambient particles + interaction FX (visual only)
const c=document.getElementById('fx'),g=c.getContext('2d');let W,H,P=[];
const rs=()=>{const w=innerWidth,h=innerHeight;if(P.length&&w===W){if(h>H)c.height=H=h;return;} // a phone's address bar sliding away must not scatter the dots
W=c.width=w;H=c.height=h;P=Array.from({length:Math.min(70,Math.floor(W*H/22000))},()=>({x:Math.random()*W,y:Math.random()*H,vx:(Math.random()-.5)*.25,vy:(Math.random()-.5)*.25,r:Math.random()*1.6+.4}));};
rs();addEventListener('resize',rs);
const still=()=>window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
const mode=()=>{const m=getCfg().fx;return m==='off'||m==='calm'?m:'full';};
// The background follows the day: window.hsDay is today's progress from 0 to 1 (set in today.js).
// It starts violet and calm, turns blue and faster as quests are finished, and gold when all are done.
let E=-1,G=0,T0=0;const waves=[],mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
const VIO=[167,139,250],BLU=[88,200,255],GLD=[255,205,90],WAVE={good:BLU,bad:[255,77,94],gold:GLD};
window.hsWave=(x,y,kind)=>{if(mode()==='full'&&!still()&&(waves.length<6||kind==='gold'))waves.push({x,y,r:0,c:WAVE[kind]||BLU,max:kind==='gold'?Math.hypot(W,H):Math.max(260,Math.min(W,H)*.75)});};
(function f(){const now=performance.now(),ms=Math.min(1000,now-T0),ease=1-Math.exp(-ms/400);T0=now; // timed by the clock, so it looks the same on slow and fast screens
if(!document.hidden){g.clearRect(0,0,W,H);
const on=mode()!=='off',day=on?window.hsDay||0:0;
E=E<0?day:E+(day-E)*ease;G+=((day>=1?1:0)-G)*ease;
const T=window.hsTint||(c=>c),col=mix(T(mix(VIO,BLU,Math.min(1,E*1.4))),GLD,G),rgb=col.join(','),sp=still()?0:1+E*1.6;
if(E>.01){const q=g.createLinearGradient(0,H,0,H*(.75-E*.6));q.addColorStop(0,'rgba('+rgb+','+(.06+E*.2)+')');q.addColorStop(1,'rgba('+rgb+',0)');g.fillStyle=q;g.fillRect(0,0,W,H);}
for(let i=waves.length;i--;){const w=waves[i];w.r+=w.max*ms/(w.c===GLD?1500:850);const k=1-w.r/w.max;if(k<=0){waves.splice(i,1);continue;}
g.strokeStyle='rgba('+w.c.join(',')+','+k*.75+')';g.lineWidth=1+k*3;g.beginPath();g.arc(w.x,w.y,w.r,0,7);g.stroke();
g.strokeStyle='rgba('+w.c.join(',')+','+k*.2+')';g.lineWidth=18*k;g.beginPath();g.arc(w.x,w.y,w.r*.9,0,7);g.stroke();
for(const a of P){const dx=a.x-w.x,dy=a.y-w.y,d=Math.hypot(dx,dy)||1;if(Math.abs(d-w.r)<26){a.px=(a.px||0)+dx/d*k*1.3;a.py=(a.py||0)+dy/d*k*1.3;a.lit=1;}}}
const back=on&&window.hsScene?hsScene(g,W,H,now,{still:still(),calm:mode()==='calm',win:G,gold:GLD,waves}):0,dim=1-back*.72; // each tab has its own scene (scene.js)
g.lineWidth=1;
for(const a of P){a.px=(a.px||0)*.95;a.py=(a.py||0)*.95;a.lit=(a.lit||0)*.97;a.x+=a.vx*sp+a.px;a.y+=a.vy*sp+a.py;
if(a.x<0||a.x>W){a.vx=a.x<0?Math.abs(a.vx):-Math.abs(a.vx);a.px=0;a.x=Math.max(0,Math.min(W,a.x));}if(a.y<0||a.y>H){a.vy=a.y<0?Math.abs(a.vy):-Math.abs(a.vy);a.py=0;a.y=Math.max(0,Math.min(H,a.y));}
g.fillStyle='rgba('+rgb+','+Math.min(1,.7+E*.3)*dim+')';g.beginPath();g.arc(a.x,a.y,a.r*(1+E*.5+a.lit*1.6),0,7);g.fill();
for(const b of P){const d=Math.hypot(a.x-b.x,a.y-b.y);if(d<120){g.strokeStyle='rgba('+(E<.01?T([99,102,241]).join(','):rgb)+','+((.16+E*.16+a.lit*.3)*(1-d/120)*dim*dim)+')';g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();}}}}
requestAnimationFrame(f);})();
// A soft light follows the mouse inside the glass panels (cards have their own, just below).
{const spot=document.createElement('div');spot.id='spot';spot.setAttribute('aria-hidden','true');document.body.appendChild(spot);
 const SEL='.qw,.sh-b,.menu,.set-top,#panel-settings>.open,.rm-pg,.dsec .di,.dsec,.tabs,.hud-p,.hud-d,.dock';let on=null;const off=()=>{if(on){on=null;spot.style.opacity='0';}};
 addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return off();const t=e.target.closest&&e.target.closest(SEL);if(!t)return off();
   const r=t.getBoundingClientRect(),s=spot.style;s.setProperty('--x',e.clientX+'px');s.setProperty('--y',e.clientY+'px');
   if(on!==t){on=t;const c=getComputedStyle(t).getPropertyValue('--c').trim();s.setProperty('--sc',c||'120,200,255');}
   s.clipPath='inset('+r.top+'px '+(innerWidth-r.right)+'px '+(innerHeight-r.bottom)+'px '+r.left+'px)';s.opacity='1';},{passive:true});
 addEventListener('scroll',off,{passive:true,capture:true});document.addEventListener('pointerleave',off);addEventListener('blur',off);}
addEventListener('pointermove',e=>{const t=e.target.closest&&e.target.closest('.card,.sc,.nu');if(t){const r=t.getBoundingClientRect();t.style.setProperty('--mx',(e.clientX-r.left)+'px');t.style.setProperty('--my',(e.clientY-r.top)+'px');}},{passive:true});
// ── SYSTEM REACTIONS ──
// Good things glow, bad things go red. "Calm" keeps only the words; "Off" shows nothing.
const LINES={
  done:['Quest cleared','Target down','Well fought, Hunter','Your power grows','The System approves','One step closer to the next rank','Clean hit','Weakness defeated','Discipline +1','Keep the pressure on','Nothing can stop you','That is how Hunters rise'],
  pray:['Peace restored','Heart steady','Strength renewed','A moment well spent'],
  skip:['Quest avoided','The System saw that','Running away?','It will be back','No XP for skipping','Weakness detected','Your rank remembers'],
  skipMany:['Skipping is not a strategy','Pick one, Hunter','The quests are laughing','Even slimes work harder'],
  del:['Task erased','Quest abandoned','Deleted from memory','One less battle'],
  undo:['Time rewound','As if it never happened','Second chance granted'],
  untick:['Not done after all','Quest reopened','Back on the list','The System noticed','Honesty noted'],
  forgive:['Record cleared','Forgiven, this time'],
  learn:['Training started','New skill unlocked soon','The grind begins'],
  pass:['Skill acquired','Topic conquered','Knowledge +1'],
  back:['Back to training','Skill lost','Not mastered yet','The System takes it back']
};
const last={};
const line=k=>{const L=LINES[k];let i;do{i=Math.floor(Math.random()*L.length);}while(i===last[k]);last[k]=i;return L[i];};
function burst(X,Y,text,kind,word){ // word: a short line shown under the main text
  // kind: '' good, 'bad' red, 'calm' blue-grey, 'win' green
  if(mode()==='off')return;
  const bad=kind==='bad',n=document.createElement('div');n.className='fxp'+(kind?' '+kind:'');n.textContent=text;if(word){const w2=document.createElement('small');w2.textContent=word;n.appendChild(w2);n.classList.add('word');}document.body.appendChild(n);
  const w=n.offsetWidth; // keep the whole message on screen, also on phones
  n.style.left=Math.max(8,Math.min(innerWidth-w-8,X-w/2))+'px';n.style.top=Math.max(8,Y-(bad?44:20))+'px';setTimeout(()=>n.remove(),word?1900:kind?1500:1000);
  if(mode()!=='full'||still())return;
  for(let i=0;i<12;i++){const s=document.createElement('div'),a=Math.random()*6.28,d=30+Math.random()*40;s.className='fxs'+(kind?' '+kind:'');s.style.left=X+'px';s.style.top=Y+'px';
    s.style.setProperty('--dx',Math.cos(a)*d+'px');s.style.setProperty('--dy',(bad?Math.abs(Math.sin(a))*d+20:Math.sin(a)*d)+'px');document.body.appendChild(s);setTimeout(()=>s.remove(),700);}
}
window.hsBanner=(title,sub,kind)=>{
  hsBannerSound(title);
  if(mode()==='off')return;
  document.querySelectorAll('.sys-ban').forEach(b=>b.remove());
  const b=document.createElement('div');b.className='sys-ban'+(kind?' '+kind:'')+(mode()==='calm'?' still':'');b.setAttribute('role','status');
  const t=document.createElement('b'),s=document.createElement('span');t.textContent=title;s.textContent=sub||'';b.appendChild(t);b.appendChild(s);
  document.body.appendChild(b);setTimeout(()=>b.remove(),2600);
};
let skips=0;
addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('.nb,.pry,#focus .cb,#focus .tt,#board .cb,#board .tt,#bad-list .tr,.db.x,.undo,.rm-s');if(!t||t.dataset.sheet)return;
  let X=e.clientX,Y=e.clientY;if(!X&&!Y){const r=t.getBoundingClientRect();X=r.left+r.width/2;Y=r.top+r.height/2;} // keyboard: no pointer position
  const cfg=getCfg(),is=c=>t.classList.contains(c);
  if(is('nb2')){
    hsSound('skip');skips++;hsWave(X,Y,'bad');burst(X,Y,line(skips%4===0?'skipMany':'skip'),'bad');
    if(mode()!=='full')return;
    const q=document.getElementById('nextup');q.classList.remove('skipped');void q.offsetWidth;q.classList.add('skipped');setTimeout(()=>q.classList.remove('skipped'),500);
    return;
  }
  if(is('undo')){if(t.textContent==='UNDO')hsSound('undo'),burst(X,Y,line('undo'),'calm');return;}
  if(is('x')){hsSound('del');burst(X,Y,line('del'),'bad');return;}
  if(is('rm-s')){hsSound(is('todo')?'start':is('learning')?'step':'fail');is('todo')?burst(X,Y,line('learn'),'calm'):is('learning')?(hsWave(X,Y,'good'),burst(X,Y,cfg.xpPerStep?'+'+cfg.xpPerStep+' XP':line('pass'),'win',cfg.xpPerStep?line('pass'):'')):(hsWave(X,Y,'bad'),burst(X,Y,line('back'),'bad'));return;}
  if(t.closest('#bad-list')){const c=cfg.xpPerBadHabit;hsSound(t.querySelector('.cb.on')?'undo':'bad');t.querySelector('.cb.on')?burst(X,Y,line('forgive'),'calm'):(hsWave(X,Y,'bad'),burst(X,Y,c?'-'+c+' XP':'Bad habit logged','bad'));return;}
  const lost=()=>{hsSound('fail');hsWave(X,Y,'bad');burst(X,Y,line('untick'),'bad');};
  if(is('pry')&&is('on')){lost();return;}
  const row=t.closest('.tr,.fr');if(row&&row.classList.contains('other'))return;
  if(row&&row.querySelector('.cb.on')){lost();return;}
  skips=0;hsWave(X,Y,'good');
  const s=stats(),n=s.done+1,half=Math.ceil(s.tot/2); // runs just before the tick is saved
  hsSound(is('pry')?'pray':'done',n/Math.max(1,s.tot));
  burst(X,Y,'+'+cfg.xpPerTask+' XP','',n>=s.tot?'Final quest cleared':n===1?'The hunt begins':s.tot>3&&n===half?'Halfway there, Hunter':s.tot>3&&n===s.tot-1?'Only one left':line(is('pry')?'pray':'done'));
},true);
})();
