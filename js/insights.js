// ════════════════════════════════════════════════════════
//  INSIGHTS — patterns in your history: best/worst weekdays, each subject's
//  last 4 weeks, per-subject streaks, and subjects that are slipping.
// ════════════════════════════════════════════════════════
(()=>{
const DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const pct=(a,b)=>b?Math.round(a/b*100):null;
const shift=(ds,n)=>{const d=new Date(ds+'T12:00:00');d.setDate(d.getDate()+n);return localDateStr(d);};

function computeInsights(){
  const map=statsDailyMap(),dates=Object.keys(map).sort();
  // weekday averages (only days with something on the board)
  const wd=DOW.map(()=>({done:0,total:0,days:0}));
  dates.forEach(ds=>{const r=map[ds];if(!r.total)return;const w=wd[new Date(ds+'T12:00:00').getDay()];w.done+=r.done;w.total+=r.total;w.days++;});
  // per subject: 4 weekly buckets (oldest → newest), streak of fully-completed days, 7 vs previous 7
  const subjs=getSubjs().filter(s=>s.active),out=[];
  subjs.forEach(s=>{
    const day=ds=>{const r=map[ds];const b=r&&(r.bySubject||[]).find(z=>z.id===s.id);return b&&b.total?b:null;};
    const weeks=[3,2,1,0].map(w=>{let d=0,t=0;for(let i=0;i<7;i++){const b=day(shift(TODAY,-(w*7+i)));if(b){d+=b.done;t+=b.total;}}return pct(d,t);});
    let streak=0;
    // today counts only once it's complete; otherwise start from yesterday
    let ds=TODAY;const tb=day(TODAY);if(!(tb&&tb.done>=tb.total))ds=shift(TODAY,-1);
    for(let i=0;i<400;i++){const b=day(ds);if(b){if(b.done<b.total)break;streak++;}
      else if(!s.tasks||!s.tasks.length||dueIdx(s,ds).length||ds<dates[0])break; // no record: only a planned day off keeps it going
      ds=shift(ds,-1);}
    const last=weeks[3],prev=weeks[2];
    out.push({s,weeks,streak,last,prev,slip:last!==null&&prev!==null&&prev-last>=15});
  });
  return{wd,subjects:out,days:dates.filter(d=>map[d].total).length};
}

window.renderInsights=function(){
  const el=document.getElementById('stat-insights');if(!el)return;
  const I=computeInsights();
  if(I.days<3){el.innerHTML='<div class="ins-empty">Patterns show up after a few days of use. Come back once you have 3 or more days of history.</div>';return;}
  const vals=I.wd.map(w=>pct(w.done,w.total)),valid=vals.filter(v=>v!==null);
  const best=Math.max(...valid),worst=Math.min(...valid);
  // Monday-first order reads more naturally for a week
  const order=[1,2,3,4,5,6,0];
  let h='<div class="ins-sub">Average completion by weekday</div><div class="ins-wd">'+order.map(i=>{
    const v=vals[i],cls=v===null?'':v===best?' best':v===worst&&best!==worst?' worst':'';
    return '<div class="ins-col'+cls+'" title="'+DOW[i]+': '+(v===null?'no data':v+'% over '+I.wd[i].days+' days')+'"><div class="ins-bar"><i style="height:'+(v||0)+'%"></i></div><b>'+(v===null?'–':v+'%')+'</b><span>'+DOW[i]+'</span></div>';}).join('')+'</div>';
  if(valid.length>1&&best!==worst){
    const bi=order.find(i=>vals[i]===best),wi=order.find(i=>vals[i]===worst);
    h+='<div class="ins-note">Strongest on <b>'+DOW[bi]+'</b> ('+best+'%), weakest on <b>'+DOW[wi]+'</b> ('+worst+'%).</div>';
  }
  const slipping=I.subjects.filter(z=>z.slip);
  if(slipping.length)h+='<div class="ins-warn">Slipping this week: '+slipping.map(z=>'<b>'+x(z.s.name)+'</b> ('+z.prev+'% → '+z.last+'%)').join(', ')+'</div>';
  h+='<div class="ins-sub" style="margin-top:14px">Subjects · last 4 weeks · streak of fully done days</div>';
  h+=I.subjects.map(z=>'<div class="ins-row"><span class="ins-name"><i style="background:'+z.s.color+'"></i>'+x(z.s.name)+'</span><span class="ins-weeks">'
    +z.weeks.map((v,i)=>'<span title="'+(i===3?'This week':(3-i)+' week'+(3-i>1?'s':'')+' ago')+': '+(v===null?'no data':v+'%')+'"><i style="height:'+(v||0)+'%;background:'+z.s.color+(v===null?';opacity:.15':'')+'"></i></span>').join('')
    +'</span><span class="ins-pct">'+(z.last===null?'–':z.last+'%')+'</span><span class="ins-streak'+(z.streak?'':' zero')+'">'+z.streak+'d</span></div>').join('');
  el.innerHTML=h;
};
})();
