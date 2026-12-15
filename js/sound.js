// ════════════════════════════════════════════════════════
//  SOUNDS: cut and balanced from sounds the author chose (files in sounds/).
//  The app names the moment, hsSound('done'), and this plays it. Settings: on or off, volume.
// ════════════════════════════════════════════════════════
(()=>{
const LONG=['boot','wipe','pray','step','level','rank','win','close','bad','lost'],SHORT=['tab','open','add','focus','shut','warn','done','start','clear','undo','del','skip','fail'],NAMES=[...SHORT,...LONG];
const BIG=['wipe','level','rank','win','lost','bad']; // only one of these at a time
let out=null,ctx=null,loading=null,big=null,calls=0,booted=false;const ready={},raw={},last={};
const isOn=()=>getCfg().sound!=='off';
const volume=()=>{const c=getCfg().volume,v=Number(c);return c!==null&&c!==undefined&&Number.isFinite(v)?Math.max(0,Math.min(100,v))/100:.6;};
// The files are fetched as soon as the page is quiet, so even the very first tap can be heard.
const get=n=>raw[n]=raw[n]||fetch('sounds/'+n+(LONG.includes(n)?'.mp3':'.wav')).then(r=>r.ok?r.arrayBuffer():Promise.reject()).catch(()=>{delete raw[n];return null;});
const one={},prepare=n=>one[n]=one[n]||get(n).then(a=>a&&new Promise((y,x)=>ctx.decodeAudioData(a,y,x))).then(b=>{if(b)ready[n]=b;else delete one[n];delete raw[n];}).catch(()=>{delete one[n];});
const load=()=>{loading=true;return Promise.all(NAMES.map(prepare));};
addEventListener('load',()=>setTimeout(()=>{if(isOn())NAMES.forEach(get);},600));
// Browsers only allow sound after a real tap or key press.
function unlock(e){
  if(e&&!e.isTrusted)return;const A=window.AudioContext||window.webkitAudioContext;if(!A||!isOn())return;
  try{ctx=ctx||new A();if(!out){ // everything goes through one limiter: no crackle, even at full volume
      out=ctx.createDynamicsCompressor();out.threshold.value=-3;out.knee.value=2;out.ratio.value=20;out.attack.value=.002;out.release.value=.12;const trim=ctx.createGain();trim.gain.value=.89;out.connect(trim);trim.connect(ctx.destination);} // the browser adds about 1 dB to a limiter; this takes it back
    if(ctx.state==='suspended')ctx.resume();if(!loading||Object.keys(ready).length<NAMES.length)load();}catch{ctx=null;}
}
['pointerdown','keydown','touchend'].forEach(n=>addEventListener(n,unlock,{capture:true,passive:true}));
function hush(){if(!big)return;const b=big;big=null;try{b.g.gain.setTargetAtTime(0,ctx.currentTime,.06);b.s.stop(ctx.currentTime+.4);}catch{}}
window.hsSound=function(name,p,wait){
  calls++;
  if(!isOn()||!ctx||document.hidden)return;
  const now=performance.now();if(now-(last[name]||-1e9)<60)return;last[name]=now; // never a pile-up
  const go=()=>{const b=ready[name];if(!b)return false;
    try{const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;if(name==='done')s.playbackRate.value=1+(p||0)*.09; // climbs a little as the day fills up
      g.gain.value=Math.pow(volume(),1.6)*2.2;s.connect(g);g.connect(out);
      if(BIG.includes(name)||name==='undo')hush();if(BIG.includes(name)){big={s,g};s.onended=()=>{if(big&&big.s===s)big=null;};}
      s.start(ctx.currentTime+(wait||0));}catch{}
    return true;};
  if(!go())prepare(name).then(()=>{if(performance.now()-now<900)go();});
};
// Everything that can be pressed answers. Actions with their own sound (a finished task, a tab ...) keep
// it; this fills in the rest: adding and saving, removing, opening, choosing, and clicking into a field.
window.hsUiSound=function(t){
  if(!t||!t.closest||t.closest('.tab,[data-try],#snd-vol,.cb,.tt,.pry,.sys-win'))return''; // dialogs have their own, see sysConfirm
  if(t.classList.contains('sh'))return'shut'; // a tap beside a panel closes it
  const f=t.closest('input:not([type=checkbox]):not([type=range]):not([type=file]),textarea');if(f)return'focus';
  const b=t.closest('button,.file-label,.sw,select,input[type=checkbox],.pt-tog,[role=button],[onclick]');if(!b)return'';
  if(b.matches('.rm-danger')&&!b.dataset.arm)return'warn'; // "Tap again to confirm"
  if(b.matches('.sh-x,.bn-x,.back,#ask-s,#ask-no')||/^(cancel|close|skip|hide|done)\b/i.test(b.textContent.trim().replace(/^[^a-z]+/i,''))&&!b.matches('.nb'))return'shut';
  if(b.matches('.br,.di-del,.db.x,.ib.d,.rm-danger,[data-x],[onclick^=del]'))return'del';
  if(b.matches('[data-sheet]'))return'open'; // opens a panel
  if(b.matches('.bp,.ab,#ask-y,[data-k],[data-v="1"]')||/^(\+ ?)?(add|save|create|use)\b/i.test(b.textContent.trim())&&!b.matches('.lk'))return'add';
  return'open';
};
addEventListener('click',e=>{
  if(!e.isTrusted)return;const name=hsUiSound(e.target),had=calls,note=()=>document.querySelector('.sys-toast.msg'),old=note();if(!name)return;
  const form=[...document.querySelectorAll('.adding .inf,.ask .inf')].some(i=>i.offsetParent&&i===document.activeElement);
  setTimeout(()=>{if(calls!==had)return; // the action made its own sound
    let n=name;const a=document.activeElement;
    if(n==='add'&&a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)&&a.type!=='range'&&!a.value.trim()&&!e.target.closest('#ad-form,.aa')&&!form)n='undo'; // it was left empty, so nothing was added
    const m=note();if(n==='add'&&m&&m!==old&&/^(Enter|Pick|Choose|Give|Add at least)/.test(m.textContent))n='undo'; // the app asked for something first
    if(!booted&&(n==='open'||n==='focus'))n='boot';booted=true;hsSound(n);},0);
},true);
addEventListener('change',e=>{if(e.isTrusted&&e.target.matches('select'))hsSound('tab');},true); // a choice made in a list
addEventListener('keydown',e=>{ // adding with the Enter key
  const t=e.target;if(!e.isTrusted||e.key!=='Enter'||!t||t.tagName!=='INPUT'||!t.value.trim())return;const had=calls;setTimeout(()=>{if(calls===had)hsSound('add');},0);
},true);
// Big moments come just after the small sound of the tap that caused them.
window.hsBannerSound=title=>{
  const n=/RANK UP/.test(title)?'rank':/LOST|ZERO/.test(title)?'lost':/ALL QUESTS|PERFECT|ROADMAP CLEARED/.test(title)?'win':/LEVEL UP|WELCOME/.test(title)?'level':/SUBJECT/.test(title)?'clear':/ASSIGNED|FOCUS COMPLETE/.test(title)?'step':/BREAK OVER/.test(title)?'add':/^DAY/.test(title)?'close':'';
  if(n)hsSound(n,0,.14);
};
window.hsSoundInfo=()=>({files:NAMES.map(n=>n+(LONG.includes(n)?'.mp3':'.wav')),state:ctx?ctx.state:'waiting for a tap',ready:Object.keys(ready).length,on:isOn(),volume:volume()});
window.hsSoundLabel=()=>isOn()?'On':'Off';

// ── Settings page ──
const TRY=[['done','Task done'],['add','Added or saved'],['fail','Task un-ticked'],['skip','Skip'],['bad','Bad habit'],['step','Roadmap step'],['clear','Subject cleared'],['level','Level up'],['rank','Rank up'],['win','Whole day done'],['lost','Level or rank lost'],['pray','Prayer or quiet time'],['close','Close the day'],['tab','Switch tab'],['undo','Undo'],['del','Delete'],['warn','Warning'],['wipe','Reset']];
window.renderSoundSettings=function(){
  const el=document.getElementById('sound-body');if(!el)return;const on=isOn();
  el.innerHTML='<label class="pt-tog"><input type="checkbox" id="snd-on"'+(on?' checked':'')+'> Play sounds</label>'
    +(on?'<label class="il" for="snd-vol">Volume</label><input type="range" id="snd-vol" min="5" max="100" step="5" value="'+Math.round(volume()*100)+'"><label class="il">Listen</label><div class="snd-try">'+TRY.map(([k,n])=>'<button class="btn ba" data-try="'+k+'">'+n+'</button>').join('')+'</div>':'');
  document.getElementById('snd-on').onchange=e=>{const c=getCfg();c.sound=e.target.checked?'on':'off';setCfg(c);if(e.target.checked)unlock();else if(ctx)hush();renderSoundSettings();hsSound('done',.3);document.getElementById('snd-on').focus();};
  el.querySelectorAll('[data-try]').forEach(b=>b.onclick=()=>{hush();hsSound(b.dataset.try,.4);});
  const v=document.getElementById('snd-vol');if(v)v.onchange=()=>{const c=getCfg();c.volume=+v.value;setCfg(c);hsSound('done',.3);};
};
})();
