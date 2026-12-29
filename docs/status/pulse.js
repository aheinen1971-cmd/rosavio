'use strict';
(()=>{
 const origin='rosavio-live.a-heinen1971.workers.dev/status';
 const single=location.pathname.includes('/beta/status/');
 const language=single?new URLSearchParams(location.search).get('lang'):statusLanguage;
 const lang=Object.hasOwn(pulseWords,language)?language:'de',w=pulseWords[lang].split('|');
 const fmt=new Intl.DateTimeFormat(lang,{dateStyle:'short',timeStyle:'medium',timeZone:'Europe/Berlin'});
 const time=x=>fmt.format(new Date(x));
 const pct=new Intl.NumberFormat(lang,{style:'percent',roundingMode:'floor'});
 function el(tag,text,cls){const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node}
 const panel=el('section','','pulse'),top=el('div','','pulse-top'),clock=el('small'),grid=el('div','','pulse-grid');
 panel.lang=lang;panel.dir=['ar','he'].includes(lang)?'rtl':'ltr';
 top.append(el('strong',w[0]),clock);panel.append(top,grid);
 if(single)document.querySelector('main').prepend(panel);else document.getElementById('switcher').after(panel);
 const channels={stable:'Rosavio Stable',beta:'Rosavio Beta',pdf:'PDF Digital'};
 let data,ws,busy=false,pending=false,retry,stamp=0;
 function link(text,repo,path){
  const a=el('a',text+' ↗');a.href='https://github.com/aheinen1971-cmd/'+repo+'/'+path;a.dir='auto';return a
 }
 function paint(){
  if(!data)return;
  const filter=single?'beta':document.documentElement.dataset.project;
  const cards=[];
  for(const [ch,name] of Object.entries(channels)){
   if(filter&&filter!=='all'&&filter!==ch)continue;
   const box=el('article','','pulse-card '+ch);
   box.append(el('strong',name));
   const releases=Object.values(data.releases).filter(r=>r.ch===ch);
   const runs=Object.values(data.runs).filter(r=>r.ch===ch).sort((a,b)=>b.at.localeCompare(a.at));
   const active=runs.filter(r=>r.state!=='completed');
   for(const r of active.length?active:runs.slice(0,1)){
    const row=el('div','','pulse-run');
    const k=r.state==='completed'?({success:3,cancelled:5,skipped:10,neutral:10}[r.result]||4):r.state==='in_progress'?2:1;
    const label=el('b',w[k],'pulse-state s'+k);
    const title=r.name.replace(/\s+[0-9a-f]{32}$/,'');
    row.append(label,link(title+' #'+r.id,r.repo,'actions/runs/'+r.id));
    if(ch==='beta'){
     const info=betaProgress.get(r);
     if(info){
      const step=el('small',w[9]+' '+info.done+'/7 · '+info.percent+'%');
      const bar=el('progress');bar.max=100;bar.value=info.percent;
      bar.setAttribute('aria-label',step.textContent);
      row.append(step,bar);
      if(info.phase)row.append(el('strong',info.phase,'beta-phase'));
     }
    }else for(const job of Object.values(r.jobs).filter(j=>j.state==='in_progress'&&j.total>0)){
     const step=el('small');step.dir='auto';
     step.textContent=job.name+' · '+w[9]+' '+job.done+'/'+job.total+' · '+pct.format(job.done/job.total);
     const bar=el('progress');bar.max=job.total;bar.value=job.done;bar.setAttribute('aria-label',step.textContent);
     row.append(step,bar);
     if(job.step){const line=el('small',job.step);line.dir='auto';row.append(line)}
    }
    row.append(el('small',time(r.at)+' · Berlin'));box.append(row)
   }
   for(const r of releases.sort((a,b)=>b.at.localeCompare(a.at))){
    const line=el('div','','pulse-release');
    const platform=ch==='pdf'?'Windows':r.tag.includes('linux-x64')?'Linux':'Windows';
    line.append(el('small',w[6]+' · '+platform),link(r.tag,r.repo,'releases/tag/'+encodeURIComponent(r.tag)),el('small',time(r.at)+' · Berlin'));box.append(line)
   }
   if(!runs.length&&!releases.length)box.append(el('p',w[11]));
   cards.push(box)
  }
  grid.replaceChildren(...cards)
 }
 function note(bad){
  clock.textContent=(bad?w[8]+' · ':'')+w[7]+' '+(stamp?time(stamp)+' · Berlin':'—');
  panel.classList.toggle('pulse-old',bad)
 }
 let rendered='';
 async function refresh(){
  if(document.hidden)return;
  if(busy){pending=true;return}
  busy=true;
  try{
   const r=await fetch('https://'+origin,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15500)});
   if(!r.ok)throw Error();
   const v=await r.json();
   if(!v.runs||!v.releases||!v.sync||Math.abs(Date.now()-v.now)>120000)throw Error();
   data=v;stamp=v.now;
   const next=JSON.stringify([v.runs,v.releases]);
   if(next!==rendered){paint();rendered=next}
   note(v.delayed||v.now-v.sync>90000)
  }catch{note(true)}finally{busy=false;if(pending){pending=false;setTimeout(refresh,400)}}
 }
 function connect(){
  if(document.hidden||ws)return;
  try{
   const s=ws=new WebSocket('wss://'+origin);
   s.onmessage=()=>refresh();
   s.onclose=()=>{if(ws===s){ws=null;retry=setTimeout(connect,30000)}};
  }catch{ws=null}
 }
 function toggle(){
  clearTimeout(retry);
  if(document.hidden){ws?.close();ws=null;return}
  connect();refresh()
 }
 document.addEventListener('beta-progress',paint);
 if(!single)new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['data-project']});
 document.addEventListener('visibilitychange',toggle);
 document.getElementById('refresh')?.addEventListener('click',refresh);
 setInterval(refresh,30000);toggle()
})();
