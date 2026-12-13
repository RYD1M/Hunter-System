(()=>{ // swap emoji for line icons (original char kept hidden so app logic still reads it)
const P={'🔥':'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z','⚠':'M12 3 2 20h20L12 3zM12 10v4M12 17h.01','💾':'M5 3h11l3 3v15H5zM8 3v5h7V3M8 21v-7h8v7','⏳':'M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9','🤖':'M5 8h14v10H5zM12 4v4M9 13h.01M15 13h.01M3 12v3M21 12v3','💰':'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v10M15 9.5c-1-1.2-5-1.2-5 .8s5 1 5 3.2-4 2-5 .8','📱':'M8 2h8a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 18h2','🎮':'M6 8h12a4 4 0 0 1 4 4v2a3 3 0 0 1-5 2l-1-1H8l-1 1a3 3 0 0 1-5-2v-2a4 4 0 0 1 4-4zM8 11v3M6.5 12.5h3M16 12h.01M18 13.5h.01','😴':'M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z','🏠':'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6','💼':'M3 8h18v12H3zM9 8V5h6v3M3 13h18','🗾':'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18','🎯':'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h.01','🏆':'M8 4h8v6a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 4 3M16 6h4v1a3 3 0 0 1-4 3M12 14v4M8 21h8M10 18h4','⬇':'M12 4v12M7 11l5 5 5-5M5 20h14','⬆':'M12 20V8M7 13l5-5 5 5M5 4h14','✓':'M5 12.5l5 5 9-11'};
const D={'🔴':'#EF4444','🔵':'#3B82F6','⚪':'#94A3B8'};
const re=/(🔥|⚠|💾|⏳|🤖|💰|📱|🎮|😴|🏠|💼|🗾|🎯|🏆|⬇|⬆|✓|🔴|🔵|⚪)\uFE0F?/gu;
function mkIc(ch){const sp=document.createElement('span');sp.className='ic';
 const d=D[ch];sp.innerHTML=d?'<svg class="fl" viewBox="0 0 24 24" style="color:'+d+'"><circle cx="12" cy="12" r="6"/></svg>':'<svg viewBox="0 0 24 24"><path d="'+P[ch]+'"/></svg>';
 const h=document.createElement('span');h.className='he';h.textContent=ch;sp.appendChild(h);return sp;}
let busy=false;
function run(){if(busy)return;busy=true;mo.disconnect();
 const w=document.createTreeWalker(document.querySelector('.app'),NodeFilter.SHOW_TEXT),L=[];
 for(let n;n=w.nextNode();){const p=n.parentNode;if(/^(SCRIPT|STYLE|TEXTAREA|INPUT)$/.test(p.nodeName)||p.classList.contains('he'))continue;re.lastIndex=0;if(re.test(n.nodeValue))L.push(n);}
 L.forEach(n=>{const f=document.createDocumentFragment();let last=0,t=n.nodeValue;re.lastIndex=0;let m;
  while(m=re.exec(t)){f.appendChild(document.createTextNode(t.slice(last,m.index)));f.appendChild(mkIc(m[1]));last=re.lastIndex;}
  f.appendChild(document.createTextNode(t.slice(last)));n.parentNode.replaceChild(f,n);});
 mo.observe(document.querySelector('.app'),{childList:true,subtree:true,characterData:true});busy=false;}
let q=0;const mo=new MutationObserver(()=>{cancelAnimationFrame(q);q=requestAnimationFrame(run);});
run();
})();
