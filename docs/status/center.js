'use strict';
(()=>{
 const lang=statusLanguage, w=centerWords[lang].split('|'), words=packageWords[lang].split('|');
 const by=id=>document.getElementById(id);
 function el(tag,txt='',cls=''){const e=document.createElement(tag);e.className=cls;e.textContent=txt;return e}
 function link(text,url){const a=el('a',text);a.href=url;return a}
 const time=t=>new Intl.DateTimeFormat(lang,{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Berlin'}).format(t);
 const switcher=by('switcher'),beta=by('beta-panel'),history=by('history');
 const theme=el('button','','mode'),toolbar=el('div','','center-tools');
 const prefers=matchMedia('(prefers-color-scheme: dark)');
 function paint(dark){
  document.documentElement.dataset.mode=dark?'night':'day';
  theme.textContent=(dark?'☀  ':'☾  ')+w[1];theme.setAttribute('aria-pressed',String(dark));
 }
 let saved;try{saved=localStorage.getItem('rose-mode')}catch{}
 paint(saved?saved==='night':prefers.matches);
 prefers.onchange=()=>{if(!saved)paint(prefers.matches)};
 theme.onclick=()=>{paint(document.documentElement.dataset.mode!=='night');saved=document.documentElement.dataset.mode;try{localStorage.setItem('rose-mode',saved)}catch{}};
 toolbar.append(document.querySelector('.language-switch'),theme);
 document.querySelector('header').before(toolbar);
 const tools=el('nav','','jump');
 const all=el('button',w[0]);tools.append(all,link(w[2],'#systems'),link(historyLabels[lang].split('|')[0],'#history'),link(w[3],'#timeline'));
 switcher.before(tools);
 const cards={},names={stable:'Rosavio Stable',beta:'Rosavio Beta',pdf:'PDF Digital'};
 let selected=null;
 const requested=new URLSearchParams(location.search).get('project');
 const icon=document.querySelector('link[rel="icon"]');
 function filter(key){
  if(selected!==key){
   selected=key;
   const blue=key==='beta';
   document.documentElement.dataset.project=key;
   icon.href=blue?'../beta/blue-bloom-64.png':'../red-bloom-64.png';
   const url=new URL(location.href);
   if(key==='all')url.searchParams.delete('project');
   else url.searchParams.set('project',key);
   if(url.href!==location.href)window.history.replaceState(window.history.state,'',url);
   for(const a of document.querySelectorAll('.language-switch a[hreflang]')){
    const next=new URL(a.href);
    if(key==='all')next.searchParams.delete('project');
    else next.searchParams.set('project',key);
    a.href=next.href;
   }
  }
  for(const [id,b] of Object.entries(cards))b.setAttribute('aria-pressed',String(id===key));
  all.setAttribute('aria-pressed',String(key==='all'));
  for(const tr of by('rows').children){
   const group=tr.dataset.platform.startsWith('PDF Digital')?'pdf':'stable';
   tr.hidden=key!=='all'&&group!==key;
  }
  document.querySelector('.table-wrap').hidden=key==='beta';
  beta.hidden=!['all','beta'].includes(key);
  by('all-clear').classList.toggle('away',key==='beta'||key==='pdf');
 }
 all.onclick=()=>filter('all');
 for(const [key,name] of Object.entries(names)){
  const b=el('button','','project '+key);cards[key]=b;
  const logo=key==='pdf'?el('b','PDF'):el('img');
  if(key!=='pdf'){logo.alt='';logo.src=key==='beta'?'../beta/blue-bloom.webp':'../red-bloom.webp'}
  const copy=el('span');copy.append(el('strong',name),el('small','…'));
  b.append(logo,copy,el('i','↘'));switcher.append(b);
  b.onclick=()=>{filter(selected===key?'all':key);const series=key==='pdf'?'pdf':'rosavio';history.querySelector('button[value="'+series+'"]')?.click()};
 }
 function ring(value,active=false){
  const wrap=el('span',value+'%','dial'+(active?' active':''));wrap.dir='ltr';
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 64 64');svg.setAttribute('aria-hidden','true');
  for(const amount of [100,value]){
   const c=document.createElementNS(ns,'circle');
   for(const [k,v] of Object.entries({cx:32,cy:32,r:28,pathLength:100,'stroke-dasharray':amount+' 100'}))c.setAttribute(k,v);
   svg.append(c)
  }
  wrap.append(svg);return wrap;
 }
 function elapsed(start,stop){
  const ms=stop-Date.parse(start);
  return Number.isFinite(ms)&&ms>=0?w[5]+' · '+new Intl.NumberFormat(lang,{style:'unit',unit:'minute'}).format(Math.floor(ms/60000)):'';
 }
 by('all-clear').dataset.scope='Rosavio Stable + PDF Digital';
 const channels={},stable=['Windows','Linux','Flatpak','DEB'];
 const betaGrid=el('div','','beta-grid');
 beta.append(el('h2',names.beta),betaGrid);
 for(const key of ['windows','linux']){
  const box=el('article');box.append(el('strong',key==='windows'?'Windows':'Linux'),el('p','…'));
  channels[key]={box,p:betaPlatforms.platform(key)};betaGrid.append(box);
 }
 function monitor(){
  const panel=by('systems'),group=el('div','','checks');
  const fresh=last&&!fetchFailed&&Date.now()-Date.parse(last.checkedAt)<5400000&&Date.now()+300000>=Date.parse(last.checkedAt);
  const live=fresh&&!liveFailed&&Math.abs(Date.now()-Date.parse(last.liveCheckedAt))<120000;
  function item(title,status,desc=''){
   const a=el('div');a.append(el('small',title),el('strong',statusText(labels[status]||labels.gray)));
   if(desc)a.append(el('small',desc));group.append(a)
  }
  const row=label=>last?.rows.find(x=>x.label===label);
  item('Cloudflare',live?'green':'gray',by('live-freshness').textContent);
  item('GitHub · '+w[9],fresh?'green':'gray',by('checked').textContent);
  for(const key of ['Webseite · 20 Sprachen','Weitersehen · GitHub','Weitersehen · Mozilla-Katalog','PDF Digital · Windows']){
   item(key.startsWith('PDF')?'PDF Digital · '+w[7]:statusText(key),fresh?row(key)?.state:'gray',key.startsWith('Weitersehen')?row(key)?.version:'');
  }
  for(const c of Object.values(channels)){
   const current=Date.now()-c.when<660000;
   item('Beta · '+c.p.label+' · XML',current&&c.pub?'green':'gray',current?c.pub?.version:'');
   item('uBlock Origin · '+c.p.label,current&&(c.proof||c.pub?.features?.startsWith('uBlock Origin ·'))?'green':'gray',w[11]+' · '+w[6]);
  }
  for(const c of Object.values(channels))item('Beta · '+c.p.label+' · '+w[8],c.proof&&Date.now()-c.when<660000?'green':'gray',words[0]+' · '+w[6]);
  panel.replaceChildren(el('h2',w[2]),group);
 }
 function timeline(){
  const list=el('ul'),panel=by('timeline');
  for(const c of Object.values(channels)){
   if(c.pub){
    const item=el('li');item.append(link('Rosavio Beta · '+c.p.label+' · '+c.pub.version+' · '+time(c.pub.timestamp)+' ↗',c.pub.release));list.append(item)
   }
   if(c.pending)list.append(el('li',w[13]+' · '+c.p.label+' · '+c.pending));
  }
  for(const r of last?.rows||[]){
   if(!stable.includes(r.label)&&r.label!=='PDF Digital · Windows')continue;
   const version=r.available?.version||(r.state==='green'?r.version:null);
   if(version){
    const item=el('li'),text=w[6]+' · '+statusText(r.label)+' · '+version+(r.available?.build?' · #'+r.available.build:'');
    if(r.url?.startsWith('https://github.com/aheinen1971-cmd/')&&r.url.includes('/releases/tag/')&&r.state==='green')item.append(link(text+' ↗',r.url));
    else item.textContent=text;
    list.append(item);
   }
   if(r.state==='yellow')list.append(el('li',w[13]+' · '+r.label+' · '+r.version));
  }
  for(const msg of recovered)list.prepend(el('li',msg));
  panel.replaceChildren(el('h2',w[3]),list,link(statusText('Details ansehen ↗'),document.querySelector('footer nav a').href+'#rosavio-news'));
 }
 const recovered=new Set();
 try{
  const log=JSON.parse(localStorage.getItem('rose-confirmed-'+lang)||'[]');
  if(Array.isArray(log))for(const item of log.slice(-6))if(typeof item==='string'&&item.length<200)recovered.add(item);
 }catch{}
 let previous={};
 try{previous=JSON.parse(localStorage.getItem('rose-incidents')||'{}')||{}}catch{}
 window.updateCenter=data=>{
  const get=label=>data.rows.find(x=>x.label===label);
  const versions=[...new Set(stable.map(k=>get(k)?.available?.version||(get(k)?.state==='green'?get(k).version:'—')))];
  cards.stable.querySelector('small').textContent=versions.join(' / ')+' · Windows · Linux · Flatpak · DEB';
  cards.pdf.querySelector('small').textContent=(get('PDF Digital · Windows')?.version||'—')+' · Windows';
  const next={};
  for(const tr of by('rows').children){
   const r=get(tr.dataset.platform),progress=tr.querySelector('.phase-progress progress');
   next[r.label]=r.state;
   if(previous[r.label]==='red'&&r.state==='green')recovered.add(w[4]+' · '+statusText(r.label)+' · '+time(new Date(data.checkedAt)));
   if(!progress)continue;
   tr.firstChild.prepend(ring(progress.value,r.liveActive===true));
   if(r.liveActive&&r.progress.startedAt)tr.firstChild.append(el('small',elapsed(r.progress.startedAt,Date.parse(data.liveCheckedAt))));
  }
  previous=next;try{localStorage.setItem('rose-incidents',JSON.stringify(next));localStorage.setItem('rose-confirmed-'+lang,JSON.stringify([...recovered].slice(-6)))}catch{}
  filter(selected);timeline();monitor();
 };
 async function load(c){
  if(c.busy||document.hidden||Date.now()-c.when<30000)return;
  c.busy=true;
  const {p,box}=c,parts=[el('strong',p.label)],opened=box.querySelector('details')?.open;
  const icon=by('platform-icons').content.querySelector('[data-os="'+p.label+'"]');
  if(icon)parts[0].prepend(icon.cloneNode(true));
  for(const a of box.querySelectorAll('a[download],a[href*="/releases/download/"]'))a.remove();
  c.pub=null;c.pending='';c.runLabel='';c.proof=false;
  try{
   const runs=await p.runs(),run=runs[0],jobs=await p.jobsFor(run);
   const steps=p.phases.map((name,i)=>jobs.jobs.find(j=>j.name===p.job(i))?.steps?.find(s=>s.name===name));
   const done=steps.filter(s=>s?.conclusion==='success').length;
   const running=run.status==='in_progress',failed=['failure','timed_out'].includes(run.conclusion);
   const words7=[w[9],words[4],words[0],w[7],p.label==='Windows'?words[6]:w[7],words[5],w[6]];
   const current=steps.findIndex(s=>s?.status==='in_progress'||s?.conclusion==='failure');
   const details=el('details'),ol=el('ol');
   details.open=!!opened;
   details.append(el('summary',words[0]+' · '+done+'/7'+(current>=0?' · '+words7[current]:'')),ol);
   steps.forEach((s,i)=>ol.append(el('li',(phaseIcons[s?.conclusion||s?.status]||'—')+' '+words7[i])));
   if(running)parts.push(el('small',elapsed(run.run_started_at,run.checkedAt)));
   if(run.status!=='completed'&&betaPlatforms.notes(run.head_sha).includes(' · ')&&betaPlatforms.notes(run.head_sha).split(' · ').length===6)c.pending=betaPlatforms.notes(run.head_sha);
   parts.push(details,el('small',w[9]+' · '+time(run.checkedAt)));
   try{c.pub=await p.verified(runs,jobs)}catch{}
   if(c.pub){
    // Published package jobs must have required the blocker checks. No access to visitor profiles.
    const base='https://raw.githubusercontent.com/aheinen1971-cmd/rosavio/'+c.pub.sha+'/';
    try{
     async function source(path){
      const response=await fetch(base+path,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});
      return response.ok?response.text():'';
     }
     const locales=await source('beta/control/package-locales.cjs');
     if(locales.includes('await require("../blocker-health.cjs").run(s)')){
       const [upgrade,test]=await Promise.all([source(p.label==='Windows'?'beta/check.cjs':'scripts/linux-beta-update.cjs'),source('beta/blocker-health.cjs')]);
       c.proof=upgrade.includes('blocker-health.cjs").run(session)')&&test.includes('!l.obsolete')&&test.includes('blocked.length>=2');
     }
    }catch{}
   }
   const complete=c.pub?.sha===run.head_sha&&run.conclusion==='success'&&done===7;
   c.runLabel=running?Math.floor(done*100/7)+'%':failed?'⚠':'';
   const state=complete?'green':failed?'red':run.status==='completed'?'gray':'yellow';
   if(done<7||complete)parts.unshift(ring(Math.floor(done*100/7),running));
   parts.splice(done<7||complete?2:1,0,el('span',statusText(running?'Bau / Prüfungen laufen':labels[state]),'badge '+state));
   if(c.pub){
    parts.push(el('small',w[6]+' · '+time(c.pub.timestamp)));
    parts.push(link(w[6]+' · '+c.pub.version+' ↗',c.pub.release),link(w[12]+' ↓',c.pub.archive.browser_download_url));
   }else parts.push(el('small',w[6]+' · '+statusText(labels.gray)));
  }catch{parts.push(el('p',statusText(labels.gray)))}
  finally{
   c.when=Date.now();c.busy=false;
   parts.push(link(statusText('Details ansehen ↗'),'../beta/status/?platform='+(p.label==='Windows'?'windows':'linux')+'&lang='+lang));
   box.replaceChildren(...parts);
   cards.beta.querySelector('small').textContent=Object.values(channels).map(x=>x.p.label+' '+(x.pub?.version||'—')+(x.runLabel?' ('+x.runLabel+')':'')).join(' · ');
   monitor();timeline();
  }
 }
 function update(){
  if(document.hidden)return;
  for(const c of Object.values(channels))if(!c.when||Date.now()-c.when>=600000)load(c);
  monitor();
  for(const x of document.querySelectorAll('#rows .dial'))if(liveFailed||fetchFailed||Date.now()-Date.parse(last?.liveCheckedAt)>120000)x.classList.remove('active');
 }
 by('refresh').addEventListener('click',()=>Object.values(channels).forEach(load));
 document.addEventListener('visibilitychange',update);
 setInterval(update,30000);
 filter(Object.hasOwn(names,requested)?requested:'all');update();if(last)window.updateCenter(last);
})();
