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
addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('.cb:not(.on),.nb');if(!t)return;
const row=t.closest('.tr'),xp=row&&row.querySelector('.txp');let X=e.clientX,Y=e.clientY;if(!X&&!Y){const r=t.getBoundingClientRect();X=r.left+r.width/2;Y=r.top+r.height/2;}
const n=document.createElement('div');n.className='fxp';n.textContent=xp?xp.textContent:'+XP';n.style.left=X-20+'px';n.style.top=Y-20+'px';document.body.appendChild(n);setTimeout(()=>n.remove(),1000);
for(let i=0;i<12;i++){const s=document.createElement('div'),a=Math.random()*6.28,d=30+Math.random()*40;s.className='fxs';s.style.left=X+'px';s.style.top=Y+'px';s.style.setProperty('--dx',Math.cos(a)*d+'px');s.style.setProperty('--dy',Math.sin(a)*d+'px');document.body.appendChild(s);setTimeout(()=>s.remove(),700);}
},true);
})();
