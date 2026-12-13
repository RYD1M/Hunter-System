(()=>{ // ambient particles + interaction FX (visual only)
const c=document.getElementById('fx'),g=c.getContext('2d');let W,H,P=[];
const rs=()=>{W=c.width=innerWidth;H=c.height=innerHeight;P=Array.from({length:Math.min(70,Math.floor(W*H/22000))},()=>({x:Math.random()*W,y:Math.random()*H,vx:(Math.random()-.5)*.25,vy:(Math.random()-.5)*.25,r:Math.random()*1.6+.4}));};
rs();addEventListener('resize',rs);
(function f(){if(!document.hidden){g.clearRect(0,0,W,H);
for(const a of P){a.x+=a.vx;a.y+=a.vy;if(a.x<0||a.x>W)a.vx*=-1;if(a.y<0||a.y>H)a.vy*=-1;
g.fillStyle='rgba(167,139,250,.7)';g.beginPath();g.arc(a.x,a.y,a.r,0,7);g.fill();
for(const b of P){const d=Math.hypot(a.x-b.x,a.y-b.y);if(d<120){g.strokeStyle='rgba(99,102,241,'+(.16*(1-d/120))+')';g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();}}}}
requestAnimationFrame(f);})();
addEventListener('pointermove',e=>{const t=e.target.closest&&e.target.closest('.card,.sc,.nu');if(t){const r=t.getBoundingClientRect();t.style.setProperty('--mx',(e.clientX-r.left)+'px');t.style.setProperty('--my',(e.clientY-r.top)+'px');}},{passive:true});
// ── SYSTEM REACTIONS ──
// Good things glow, bad things go red. "Calm" keeps only the words; "Off" shows nothing.
const still=()=>window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
const mode=()=>{const m=getCfg().fx;return m==='off'||m==='calm'?m:'full';};
const LINES={
  skip:['Quest avoided','The System saw that','Running away?','It will be back','No XP for skipping','Weakness detected','Your rank remembers'],
  skipMany:['Skipping is not a strategy','Pick one, Hunter','The quests are laughing','Even slimes work harder'],
  del:['Task erased','Quest abandoned','Deleted from memory','One less battle'],
  undo:['Time rewound','As if it never happened','Second chance granted'],
  untick:['Not done after all','XP returned','Honesty noted'],
  forgive:['Record cleared','Forgiven, this time'],
  learn:['Training started','New skill unlocked soon','The grind begins'],
  pass:['Skill acquired','Topic conquered','Knowledge +1'],
  back:['Back to training','Skill reset']
};
const last={};
const line=k=>{const L=LINES[k];let i;do{i=Math.floor(Math.random()*L.length);}while(i===last[k]);last[k]=i;return L[i];};
function burst(X,Y,text,kind){ // kind: '' good, 'bad' red, 'calm' blue-grey, 'win' green
  if(mode()==='off')return;
  const bad=kind==='bad',n=document.createElement('div');n.className='fxp'+(kind?' '+kind:'');n.textContent=text;document.body.appendChild(n);
  const w=n.offsetWidth; // keep the whole message on screen, also on phones
  n.style.left=Math.max(8,Math.min(innerWidth-w-8,X-w/2))+'px';n.style.top=Math.max(8,Y-(bad?44:20))+'px';setTimeout(()=>n.remove(),kind?1500:1000);
  if(mode()!=='full'||still())return;
  for(let i=0;i<12;i++){const s=document.createElement('div'),a=Math.random()*6.28,d=30+Math.random()*40;s.className='fxs'+(kind?' '+kind:'');s.style.left=X+'px';s.style.top=Y+'px';
    s.style.setProperty('--dx',Math.cos(a)*d+'px');s.style.setProperty('--dy',(bad?Math.abs(Math.sin(a))*d+20:Math.sin(a)*d)+'px');document.body.appendChild(s);setTimeout(()=>s.remove(),700);}
}
window.hsBanner=(title,sub,kind)=>{
  if(mode()==='off')return;
  document.querySelectorAll('.sys-ban').forEach(b=>b.remove());
  const b=document.createElement('div');b.className='sys-ban'+(kind?' '+kind:'')+(mode()==='calm'?' still':'');b.setAttribute('role','status');
  const t=document.createElement('b'),s=document.createElement('span');t.textContent=title;s.textContent=sub||'';b.appendChild(t);b.appendChild(s);
  document.body.appendChild(b);setTimeout(()=>b.remove(),2600);
};
let skips=0;
addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('.nb,#board .cb,#board .tt,#bad-list .tr,.db.x,.undo,.rm-s');if(!t)return;
  let X=e.clientX,Y=e.clientY;if(!X&&!Y){const r=t.getBoundingClientRect();X=r.left+r.width/2;Y=r.top+r.height/2;} // keyboard: no pointer position
  const cfg=getCfg(),is=c=>t.classList.contains(c);
  if(is('nb2')){
    skips++;burst(X,Y,line(skips%4===0?'skipMany':'skip'),'bad');
    if(mode()!=='full')return;
    const q=document.getElementById('nextup');q.classList.remove('skipped');void q.offsetWidth;q.classList.add('skipped');setTimeout(()=>q.classList.remove('skipped'),500);
    return;
  }
  if(is('undo')){if(t.textContent==='UNDO')burst(X,Y,line('undo'),'calm');return;}
  if(is('x')){burst(X,Y,line('del'),'bad');return;}
  if(is('rm-s')){is('todo')?burst(X,Y,line('learn'),'calm'):is('learning')?burst(X,Y,line('pass'),'win'):burst(X,Y,line('back'),'bad');return;}
  if(t.closest('#bad-list')){const c=cfg.xpPerBadHabit;t.querySelector('.cb.on')?burst(X,Y,line('forgive'),'calm'):burst(X,Y,c?'-'+c+' XP':'Bad habit logged','bad');return;}
  const row=t.closest('.tr');if(row&&row.classList.contains('other'))return;
  if(row&&row.querySelector('.cb.on')){burst(X,Y,line('untick'),'calm');return;}
  skips=0;burst(X,Y,'+'+cfg.xpPerTask+' XP','');
},true);
})();
