// SPDX-License-Identifier: MPL-2.0
(()=>{
'use strict';
const local=location.protocol==='about:',base='https://aheinen1971-cmd.github.io/rosavio/';
const $=id=>document.getElementById(id),selector=$('ubo-language');
const node=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n};
function link(text,url){const a=node('a',text);a.href=url;a.rel='noopener noreferrer';return a}
const channels=['windows','linux'].map(key=>({key,p:betaPlatforms.platform(key)}));
let l,t,w,pw,info,theme;
const dark=matchMedia('(prefers-color-scheme:dark)');
try{theme=localStorage.getItem('rose-mode')}catch{}
function paint(){
 const night=theme?theme==='night':dark.matches;
 document.documentElement.dataset.mode=night?'night':'day';
 $('theme').textContent=night?'☀':'☾';$('theme').setAttribute('aria-pressed',String(night))
}
$('theme').onclick=()=>{theme=document.documentElement.dataset.mode==='night'?'day':'night';try{localStorage.setItem('rose-mode',theme)}catch{}paint()};
dark.onchange=paint;paint();
function choose(value){
 l=Object.keys(hubWords).find(x=>x.split('-')[0]===value?.toLowerCase().split('-')[0])||'de';
 selector.value=l;document.documentElement.lang=l;document.documentElement.dir=['ar','he'].includes(l)?'rtl':'ltr';
 t=hubWords[l];w=centerWords[l].split('|');pw=packageWords[l].split('|');
 const [question,help,rows,features]=hubCompare[l];
 $('features').textContent=features.slice(0,7).join(' · ');
 document.title='Rosavio Beta · '+t[0];
 for(const [id,title] of Object.entries({heading:local?t[0]:'Rosavio Beta',intro:t[6],refresh:t[13],faq:t[5],video:t[9],compare:question,tools:help,stats:t[10],build:t[0],navBuild:local?'Rosavio Beta ↗':t[5],navDown:(local?w[9]:w[12])+' ↓',report:t[12]+' ↗',summary:w[0]+' ↗',events:w[3]}))$(id).textContent=title;
 $('navBuild').href=local?base+'beta/?lang='+l:'#faq';
 $('summary').href=base+'status/?lang='+l;
 $('stable').href=base+(l==='de'?'':l+'.html');
 $('theme').title=w[1];$('theme').setAttribute('aria-label',w[1]);
 $('compareRows').replaceChildren(...rows.map(([name,a,b])=>{
  const section=node('article');section.append(node('h3',name));
  for(const [label,body] of [['Rosavio Stable',a],['Rosavio Beta',b]]){
   const line=node('p');line.append(node('b',label+' · '),body);section.append(line)
  }
  return section;
 }));
 $('extra').hidden=local||l!=='de';
 render()
}
const motion=matchMedia('(prefers-reduced-motion: reduce)');
function meter(c,box,value,mode){
 const identity=[c.run.id,c.run.run_attempt,c.run.head_sha].join('/');
 const old=c.meter;
 const from=old?.identity===identity&&old.value!=null&&old.value<=value?old.value:value;
 const label=node('b','','pct'),track=node('div','','phase-track'),fill=node('span');
 box.dataset.phase=mode;
 track.append(fill);track.setAttribute('aria-hidden','true');
 const text=n=>n==null?'—':n+'%';
 label.setAttribute('aria-label',c.p.label+' · '+text(value));
 label.dir='ltr';
 box.append(label);
 const draw=n=>{
  c.meter={identity,value:n};
  label.textContent=text(n);
  if(n!=null) label.style.setProperty('--rv-filled',Math.min(100,Math.max(0,n))+'%');
  fill.style.width=(n||0)+'%';
 };
 function frame(now){
  const u=motion.matches||document.hidden?1:Math.min(1,Math.max(0,(now-start)/650));
  draw(u===1?value:Math.floor(from+(value-from)*(1-(1-u)**3)));
  if(u<1)c.frame=requestAnimationFrame(frame);
 }
 const start=performance.now();
 if(from<value&&!motion.matches&&!document.hidden&&mode!=='failed'){
  draw(from);c.frame=requestAnimationFrame(frame);
 }else draw(value);
 return track;
}
function render(){
 const date=n=>new Intl.DateTimeFormat(l,{dateStyle:'medium',timeStyle:'short'}).format(n);
 const own=channels.find(c=>c.key===info?.platform),pub=own?.pub;
 $('local').hidden=!local;
 if(local){
  const valid=info?.build&&pub;
  const state=!valid?t[4]:info.build===pub.build&&pub.version===info.version?t[3]:pub.build>info.build?t[2]:t[4];
  $('local').replaceChildren(node('strong',t[1]+' · '+(info?info.version+' · '+info.build:'—')),node('span',state));
  $('shield').textContent='uBlock Origin · '+(info?.active?'✓ '+info.ubo:t[4]);
  $('filters').hidden=!info?.active;$('filters').textContent=t[11]+' ↗';
 }
 $('history').replaceChildren();$('chart').replaceChildren();
 for(const c of channels){
  const {p,run,steps,pub,key}=c,box=$(key),open=box.querySelector('details')?.open;
  cancelAnimationFrame(c.frame);
  delete box.dataset.phase;
  if(!run||!steps)c.meter=null;
  box.dataset.shield=pub?.features?.startsWith('uBlock Origin ·')?'verified':'';
  box.replaceChildren(node('h3',p.label+' · x64'));
  if(!local)box.append(link(t[0]+' ↗','status/?platform='+key+'&lang='+l));
  if(run&&steps){
   const count=steps.filter(s=>s?.conclusion==='success').length;
   const failed=[run,...steps].some(s=>['failure','timed_out','action_required','startup_failure'].includes(s?.conclusion));
   const complete=!failed&&run.status==='completed'&&run.conclusion==='success'&&run.head_sha===pub?.sha&&count===7;
   const pct=count===7&&!complete?null:Math.floor(count*100/7);
   const titles=[w[9],pw[4],pw[0],w[7],key==='windows'?pw[6]:w[7],pw[5],w[6]];
   const index=steps.findIndex(s=>s?.status==='in_progress'||s?.conclusion==='failure');
   const d=node('details'),ol=node('ol');d.open=!!open;
   d.append(node('summary',pw[0]+' · '+count+'/7'+(index>=0?' · '+titles[index]:'')),ol);
   steps.forEach((s,i)=>ol.append(node('li',(phaseIcons[s?.conclusion||s?.status]||'—')+' '+titles[i])));
   const running=!failed&&run.status==='in_progress';
   const mode=failed?'failed':complete?'published':running?'running':'waiting';
   const track=meter(c,box,pct,mode);
   const state=node('p',failed?'⚠ '+w[15]:complete?'✓ '+w[6]:running?w[13]:run.status==='completed'?'⚠ '+t[4]:'◷ '+w[9],'state');
   if(running){
    const rose=node('img','','phase-rose');
    rose.alt='';rose.src=document.querySelector('.hero img').src;
    state.prepend(rose);
   }
   box.append(state,track);
   const mins=Math.floor((run.checkedAt-Date.parse(run.run_started_at))/60000);
   if(running&&mins>=0)box.append(node('small',w[5]+' · '+new Intl.NumberFormat(l,{style:'unit',unit:'minute'}).format(mins)));
   box.append(d,link(w[9]+' · '+date(run.checkedAt)+' ↗','https://github.com/aheinen1971-cmd/rosavio/actions/runs/'+run.id));
   const next=betaPlatforms.notes(run.head_sha);
   if(run.status!=='completed'&&next.split(' · ').length===6)$('history').append(node('p',p.label+' · '+w[13]+' · '+next));
  }
  if(!pub){
   box.append(node('p',w[6]+' · '+(c.busy?'…':t[4])));
   if(!c.busy){
    if(betaPlatforms.retryAt())box.append(node('small','GitHub · API · '+w[9]+' → '+date(betaPlatforms.retryAt())));
    box.append(link('GitHub · '+p.label+' ↗','https://github.com/aheinen1971-cmd/rosavio/actions?query=branch%3A'+encodeURIComponent(p.branch)));
   }
   continue
  }
  box.append(node('h4',w[6]+' · '+pub.version),node('small',date(pub.timestamp)+' · '+pub.build));
  const down=link(w[12]+' ↓',pub.archive.browser_download_url);down.className='cta';
  if(!local)box.append(down,node('p',key==='windows'?t[7]:t[8]+' ./rosaviobeta/rosaviobeta'));
  const check=node('details');check.append(node('summary','SHA-256'),node('code',pub.archive.digest.slice(7)));box.append(check);
  const entry=node('p');entry.append(link(p.label+' · '+pub.version+' · '+date(pub.timestamp)+' ↗',pub.release));
  if(pub.features.split(' · ').length===6)entry.append(node('small',pub.features));
  $('history').append(entry);
  if(Number.isSafeInteger(pub.archive.download_count)){
   const n=pub.archive.download_count,bar=node('progress');bar.max=Math.max(1,...channels.map(x=>x.pub?.archive.download_count||0));bar.value=n;
   const row=node('details'),caption=node('summary',p.label+' · '+new Intl.NumberFormat(l).format(n));
   row.append(caption,node('small',pub.archive.name+' · '+pub.version+' · '+date(pub.timestamp)));
   bar.setAttribute('aria-label',caption.textContent);$('chart').append(row,bar)
  }
 }
 for(const id of ['chart','history'])if(!$(id).children.length)$(id).textContent=channels.some(c=>c.busy)?'…':t[4];
 $('refresh').disabled=channels.some(c=>c.busy);
 document.dispatchEvent(new Event('rosavio-beta-checked'));
}
async function refresh(c){
 if(c.busy||document.hidden)return;
 c.busy=true;$('refresh').disabled=true;
 try{
  const list=await c.p.runs(),run=list[0],jobs=await c.p.jobsFor(run);
  const steps=c.p.phases.map((name,i)=>jobs.jobs.find(j=>j.name===c.p.job(i))?.steps?.find(s=>s.name===name));
  const pub=await c.p.verified(list,jobs).catch(()=>null);
  Object.assign(c,{run,steps,pub});
 }catch{c.run=c.steps=c.pub=null}finally{c.busy=false;c.at=Date.now();render()}
}
window.addEventListener('pageshow',e=>{if(e.persisted){channels.forEach(refresh);if(local)document.dispatchEvent(new Event('BetaStatusRead'))}});
function due(){for(const c of channels)if(!c.at||Date.now()-c.at>=(c.run?.status==='in_progress'?300000:600000))refresh(c)}
selector.addEventListener('change',()=>{choose(selector.value);if(!local){const u=new URL(location.href);u.searchParams.set('lang',l);history.replaceState(null,'',u)}});
$('refresh').onclick=()=>{channels.forEach(refresh);if(local)document.dispatchEvent(new Event('BetaStatusRead'))};
choose(new URLSearchParams(location.search).get('lang')||navigator.language);
if(local){
 document.addEventListener('BetaStatusReady',()=>{info=JSON.parse($('local').dataset.info);if(!document.body.dataset.ready)choose(info.locale);document.body.dataset.ready='true';render()});
 document.dispatchEvent(new Event('BetaStatusRead'));
}
document.addEventListener('visibilitychange',()=>{
 if(local&&!document.hidden)document.dispatchEvent(new Event('BetaStatusRead'));
 due()
});setInterval(due,60000);due();
})();
