(()=>{ // System boot screen + status bar
  const app=document.querySelector('.app');if(!app)return;
  const pad=n=>String(n).padStart(2,'0'),clk=()=>{const d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds());};
  const bar=document.createElement('div');bar.className='sysbar';bar.innerHTML='<span><i></i>System online</span><b id="sys-clk">'+clk()+'</b>';
  app.insertBefore(bar,app.firstChild);
  if(localStorage.getItem('hsync:token')){const sp=bar.querySelector('span');if(sp)sp.innerHTML='<i></i>Synced';}
  setInterval(()=>{const c=document.getElementById('sys-clk');if(c)c.textContent=clk();},1000);
  let seen=false;try{seen=sessionStorage.getItem('hs:_boot')==='1';sessionStorage.setItem('hs:_boot','1');}catch(e){}
  if(seen||(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches))return;
  let nm='HUNTER';try{nm=(getCfg().hunterName||'HUNTER').toUpperCase();}catch(e){}
  const o=document.createElement('div');o.className='boot';o.innerHTML='<span>System initializing</span><b>WELCOME, '+nm.replace(/[<>&]/g,'')+'</b><div class="bl"><i></i></div>';
  document.body.appendChild(o);setTimeout(()=>o.classList.add('off'),1500);setTimeout(()=>o.remove(),2300);
})();

(()=>{ // run a short glitch on the Hunter name + rank letter when the page loads
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const delay=document.querySelector('.boot')?1700:250;
  setTimeout(()=>{
    const els=[...document.querySelectorAll('.hid,.rv')];
    els.forEach(e=>{e.setAttribute('data-t',e.textContent.trim());e.classList.add('gl-run');});
    setTimeout(()=>els.forEach(e=>e.classList.remove('gl-run')),1150);
  },delay);
})();
