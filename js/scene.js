// ════════════════════════════════════════════════════════
//  SCENES: every tab has its own place behind it, drawn with the same dots and lines.
//  Today keeps the open net. Switching tabs makes the dots fly into the next shape:
//  Roadmap a road (lit as far as you have come), History streams of falling records,
//  Stats a moving landscape, Settings turning rings, Dreams a galaxy.
//  Own small 3D projection on the 2D canvas, so there is no library to download.
// ════════════════════════════════════════════════════════
(()=>{
const TAU=Math.PI*2,hash=(i,k)=>{const s=Math.sin(i*127.1+k*311.7)*43758.5453;return s-Math.floor(s);};
let N=0,R=[],from=[],cur=[],tab='today',old='today',at=-1e9,mx=0,my=0,tx=0,ty=0,px=-1e4,py=-1e4,prog=0,progAt=0;
const COL={today:[150,170,255],roadmap:[88,185,255],history:[158,132,255],stats:[64,222,226],settings:[150,196,232],dreams:[255,172,222]};
function setup(W){const n=W<=640?150:W<=1100?230:320;if(n===N)return;N=n;R=Array.from({length:N},(_,i)=>[hash(i,1),hash(i,2),hash(i,3),hash(i,4)]);from=[];cur=[];}
// Where dot i belongs: [x, y, z, brightness, size]. x and y are about -1..1, z is depth away from the viewer.
const S={
  today:(i,t)=>{const r=R[i];return[(r[0]-.5)*3.4,(r[1]-.5)*2.4,r[2]*2,0,1];},
  roadmap:(i,t)=>{const n=Math.floor(N*.8/2)*2;if(i>=n){const r=R[i];return[(r[0]-.5)*5,-.9+r[1]*1.1,2+r[2]*3,.18+.25*Math.abs(Math.sin(t*.8+r[3]*9)),.8];}
    const s=(i>>1)/(n/2),side=i%2?1:-1,c=Math.sin(s*7.5+.5)*(1.05+s*1.1),lit=s<=prog,run=Math.max(0,1-Math.abs(s-((t*.11)%1)*Math.max(.12,prog+.05))*28);
    return[c+side*(.2+s*.06),.82-s*.75+Math.sin(s*5+t*.4)*.04,.35+s*4.6,(lit?1:.55)+run*.6,(lit?1.6:1.1)+run*1.6];},
  history:(i,t)=>{const c=Math.floor(i/12),j=i%12,cols=Math.ceil(N/12),z=.4+hash(c,5)*2.6,len=.075+hash(c,6)*.05, // records falling in quiet streams, brightest at the front
      edge=z*.95+1.25,y=((c*.618+hash(c,7)*.2+t*(.03+hash(c,8)*.035))%1)*(edge*2+len*12)-edge-j*len; // from just above the screen until its tail has left
    return[((c+.5)/cols-.5)*(3.6+z*1.5)+(hash(c,9)-.5)*.16,y,z,Math.pow(1-j/12,1.05)*(1.35-z*.2),j?1.25:2.3];},
  stats:(i,t)=>{const c=N<200?15:N<300?19:22,x=i%c,z=Math.floor(i/c),rows=Math.ceil(N/c),h=.5+.5*Math.sin(x*.55+t*.7+z*.35)*Math.cos(z*.6-t*.45);
    return[(x/(c-1)-.5)*4.4,.86-h*.62,.5+z/rows*4,.3+h*.65,.8+h*.9];},
  settings:(i,t)=>{const k=i%3,n=Math.ceil(N/3),j=Math.floor(i/3),a=j/n*TAU,tooth=k===0&&j%4<2?.09:0,r=[1.5,1.08,.7][k]+tooth,s=[.16,-.24,.36][k]*t,q=[.5,1.15,.8][k]+Math.sin(t*.16+k)*.35;
    let x=Math.cos(a+s)*r,y=Math.sin(a+s)*r,z=0;const y2=y*Math.cos(q),z2=y*Math.sin(q),b=k*1.05+t*.06,x2=x*Math.cos(b)+z2*Math.sin(b),z3=-x*Math.sin(b)+z2*Math.cos(b);
    return[x2,y2,1.7+z3,.5+.4*(z3<0?1:.2),1.05];},
  dreams:(i,t)=>{const r=R[i],u=Math.pow(r[0],.75),d=.1+u*2.9,arm=i%3,a=arm*TAU/3+d*1.55+(r[1]-.5)*(.95-u*.35)+t*.05,x=Math.cos(a)*d,z=Math.sin(a)*d,y=(r[2]-.5)*.3*(1.25-u);
    return[x*1.15,y*.8+z*.42,2.2-z*.55+y*.3,(.4+.55*Math.pow(Math.sin(t*(.5+r[3])+i),2))*(1.1-u*.45),.7+r[3]*1.3*(u<.2?1.5:1)];}
};
// Which dots are joined by a line.
function links(name,draw){
  if(name==='roadmap'){const n=Math.floor(N*.8/2)*2;for(let i=0;i<n;i++){if(i+2<n)draw(i,i+2,.55);if(i%2===0)draw(i,i+1,.28);}}
  else if(name==='history'){for(let i=0;i+1<N;i++)if((i+1)%12)draw(i,i+1,.5);}
  else if(name==='stats'){const c=N<200?15:N<300?19:22;for(let i=0;i<N;i++){if((i+1)%c&&i+1<N)draw(i,i+1,.38);if(i+c<N)draw(i,i+c,.22);}}
  else if(name==='settings'){const n=Math.ceil(N/3);for(let i=0;i<N;i++){const e=i+3<N?i+3:i%3;draw(i,e,.6);}}
  else if(name==='dreams'){for(let i=0;i+9<N;i+=7)draw(i,i+3,.12);}
}
addEventListener('pointermove',e=>{tx=e.clientX/innerWidth*2-1;ty=e.clientY/innerHeight*2-1;px=e.clientX;py=e.clientY;},{passive:true});
addEventListener('pointerleave',()=>{px=py=-1e4;});
function road(){ // share of roadmap steps that are finished
  try{let a=0,p=0;getRM().tracks.forEach(t=>t.topics.forEach(z=>{a++;if(z.status==='passed')p++;}));prog=a?Math.max(.03,p/a):.03;}catch{prog=.03;}
}
// Draws one frame. Returns how much of the scene is showing (0 on Today), so the open net can step back.
window.hsScene=function(g,W,H,now,o){
  setup(W);const want=document.body.dataset.tab||'today';
  if(want!==tab&&S[want]){from=cur.map(c=>c.slice());old=tab;tab=want;at=now;}
  if(now-progAt>1500){progAt=now;road();}
  const b0=o.still?1:Math.min(1,(now-at)/1150),b=b0<.5?4*b0*b0*b0:1-Math.pow(-2*b0+2,3)/2;
  if(tab==='today'&&b0>=1){cur=[];return 0;}
  const t=o.still?0:now/1000*(o.calm?.35:1);mx+=(tx-mx)*.06;my+=(ty-my)*.06;
  const yaw=o.still?0:mx*.16,pit=o.still?0:my*.1,cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pit),sp=Math.sin(pit),f=Math.max(W*.42,H*.5),zc=1.15;
  const A=COL[old],B=COL[tab],mixc=A.map((v,i)=>v+(B[i]-v)*b),tc=window.hsTint?hsTint(mixc):mixc,rgb=tc.map((v,i)=>Math.round(v+(o.gold[i]-v)*o.win)).join(','),fly=Math.sin(Math.PI*b0);
  const nx=new Array(N),half=Math.min(W/2+1,425);
  for(let i=0;i<N;i++){
    const p=S[tab](i,t);let x=p[0]*cy+p[2]*sy*.35,z=p[2]-p[0]*sy*.6,y=p[1]*cp+(z-1.5)*sp*.35;
    const k=f/(z+zc);let X=W/2+x*k,Y=H/2+y*k,a=p[3],r=Math.max(.5,Math.min(3.4,p[4]*(.7+1.5/(z+.9))));
    if(b<1){const q=from[i]||[R[i][0]*W,R[i][1]*H,0,1],sw=fly*(R[i][2]-.5);X=q[0]+(X-q[0])*b+sw*W*.22;Y=q[1]+(Y-q[1])*b+Math.cos(i)*fly*H*.07;a=q[2]+(a-q[2])*b+fly*.25;r=q[3]+(r-q[3])*b;}
    for(const w of o.waves){const dx=X-w.x,dy=Y-w.y,d=Math.hypot(dx,dy)||1,h=1-Math.abs(d-w.r)/46;if(h>0){const s=(1-w.r/w.max)*h;X+=dx/d*s*16;Y+=dy/d*s*16;a+=s*.8;r+=s*1.4;}}
    if(!o.still){const dx=X-px,dy=Y-py,d=Math.hypot(dx,dy);if(d<130){const h=1-d/130;a+=h*.45;r+=h*.9;X+=dx/(d||1)*h*9;Y+=dy/(d||1)*h*9;}} // the dots notice the pointer
    const side=Math.abs(X-W/2)/half;a*=side<1?.5+.12*side*side:1; // quieter behind the text, full at the sides
    nx[i]=[X,Y,Math.max(0,Math.min(1,a)),r];
  }
  if(tab==='dreams'||old==='dreams'){const sa=tab==='dreams'?b:1-b;if(sa>.01)sky(g,W,H,t,now,sa,o.still);if(tab!=='dreams')shot=null;}
  cur=nx;const far=Math.max(W,H)*.45,line=m=>(i,j,v)=>{const p=nx[i],q=nx[j],a=Math.min(p[2],q[2])*v*m;if(a<.02||Math.abs(p[0]-q[0])>far||Math.abs(p[1]-q[1])>far)return;g.strokeStyle='rgba('+rgb+','+a.toFixed(3)+')';g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(q[0],q[1]);g.stroke();};
  g.lineWidth=1;if(b<1&&old!=='today')links(old,line(Math.max(0,1-b*2.2)));links(tab,line(Math.max(0,(b-.45)/.55)));
  for(let i=0;i<N;i++){const p=nx[i];if(p[2]<.02||p[0]<-9||p[0]>W+9||p[1]<-9||p[1]>H+9)continue;g.fillStyle='rgba('+rgb+','+(p[2]*.9).toFixed(3)+')';g.beginPath();g.arc(p[0],p[1],p[3],0,7);g.fill();}
  return tab==='today'?1-b:old==='today'?b:1;
};
let SK=[],skW=0,shot=null,nextShot=0;
function sky(g,W,H,t,now,a,still){
  if(skW!==W*1e4+H){skW=W*1e4+H;const n=Math.round(Math.min(560,Math.max(240,W*H/1900)));SK=Array.from({length:n},(_,i)=>{const r=[hash(i,21),hash(i,22),hash(i,23),hash(i,24),hash(i,25)];
    return{x:r[0],y:r[1],z:.3+r[2]*.7,s:r[3]>.965?2:r[3]>.85?1.25:.7,ph:r[4]*TAU,sp:.6+r[2]*2.2,c:r[4]<.18?'255,190,230':r[4]<.3?'170,210,255':'255,255,255'};});}
  const ox=still?0:mx*14,oy=still?0:my*9;
  for(const s of SK){let tw=still?.75:.55+.45*Math.sin(t*s.sp+s.ph);const X=s.x*W+ox*s.z,Y=s.y*H+oy*s.z,side=Math.abs(X-W/2)/Math.min(W/2+1,425);
    const al=a*tw*s.z*(side<1?.55+.45*side*side:1);if(al<.03)continue;g.fillStyle='rgba('+s.c+','+al.toFixed(3)+')';
    if(s.s<1){g.fillRect(X,Y,1.1,1.1);continue;}g.beginPath();g.arc(X,Y,s.s*.75,0,7);g.fill();
    if(s.s>1.5){const L=(4+tw*7)*s.z,gr=(x1,y1,x2,y2)=>{const q=g.createLinearGradient(x1,y1,x2,y2);q.addColorStop(0,'rgba('+s.c+',0)');q.addColorStop(.5,'rgba('+s.c+','+al.toFixed(3)+')');q.addColorStop(1,'rgba('+s.c+',0)');return q;};
      g.lineWidth=1;g.strokeStyle=gr(X-L,Y,X+L,Y);g.beginPath();g.moveTo(X-L,Y);g.lineTo(X+L,Y);g.stroke();g.strokeStyle=gr(X,Y-L,X,Y+L);g.beginPath();g.moveTo(X,Y-L);g.lineTo(X,Y+L);g.stroke();}}
  if(still)return;
  if(!shot&&now>nextShot&&a>.9){const r=Math.random();shot={x:W*(.15+r*.7),y:H*(.05+Math.random()*.3),vx:(r<.5?1:-1)*(W*.55+200),vy:H*.28+120,at:now,life:900+Math.random()*500};nextShot=now+3500+Math.random()*5000;}
  if(shot){const k=(now-shot.at)/shot.life;if(k>=1){shot=null;return;}const x=shot.x+shot.vx*k*shot.life/1000,y=shot.y+shot.vy*k*shot.life/1000,len=.16,x0=x-shot.vx*len,y0=y-shot.vy*len,fade=a*Math.sin(Math.PI*k);
    const q=g.createLinearGradient(x0,y0,x,y);q.addColorStop(0,'rgba(255,200,235,0)');q.addColorStop(1,'rgba(255,240,250,'+(.85*fade).toFixed(3)+')');g.strokeStyle=q;g.lineWidth=1.6;g.beginPath();g.moveTo(x0,y0);g.lineTo(x,y);g.stroke();
    g.fillStyle='rgba(255,255,255,'+fade.toFixed(3)+')';g.beginPath();g.arc(x,y,1.6,0,7);g.fill();}
}
window.hsSceneInfo=()=>({tab,old,dots:N,stars:SK.length,names:Object.keys(S)});
})();
