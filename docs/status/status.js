'use strict';
const endpoint='https://raw.githubusercontent.com/aheinen1971-cmd/rosavio/rosavio-status-data/status.json';
const liveEndpoint='https://rosavio-status-clock.a-heinen1971.workers.dev/status';
const labels={green:'🟢 Bestätigt',yellow:'🟡 In Arbeit / wartet',red:'🔴 Problem',gray:'⚪ Nicht bestätigt',neutral:'ℹ️ Information'};
const stageLabels={notStarted:'Wartet auf automatischen Start',queued:'In Warteschlange',building:'Wird gebaut',testing:'Wird geprüft',preparing:'Wird vorbereitet',verifying:'Bau beendet – Veröffentlichung wird bestätigt',checking:'Automatische Versionsprüfung',dependency:'Wartet auf Linux',published:'Geprüft und veröffentlicht',failed:'Problem',unknown:'Nicht bestätigt'};
let busy=false,last=null,fetchFailed=false,liveFailed=false;
function checksPassed(data){
 const platforms=['Windows','Linux','Flatpak','DEB'];
 const required=[...platforms,'Webseite · 20 Sprachen','Weitersehen · GitHub','Weitersehen · Mozilla-Katalog','PDF Digital · Windows'];
 const info=['Paketdownloads','PDF Digital · Downloads','Fehlerübersicht'];
 const rows=new Map(data.rows.map(row=>[row.label,row]));
 return /^\d+(?:\.\d+)+$/.test(data.upstream)&&rows.size===data.rows.length&&
  required.every(key=>rows.get(key)?.state==='green')&&
  info.every(key=>rows.get(key)?.state==='neutral')&&
  rows.get('Fehlerübersicht').version==='—'&&
  data.rows.every(r=>['neutral','green'].includes(r.state)&&!r.liveActive&&!r.awaiting&&
   (!r.liveStage||r.liveStage==='published'))&&
  platforms.every(key=>rows.get(key).progress?.percent===100&&rows.get(key).version===data.upstream);
}
function ageNotice(){
 if(!last)return;
 const age=Date.now()-Date.parse(last.checkedAt),future=age < -5*60*1000;
 const stale=age>90*60*1000;
 const freshness=document.getElementById('freshness');
 freshness.textContent=statusText(future?'Zeitangabe nicht plausibel':stale?'Aktualisierung verzögert':'Prüfstand aktuell')+' · '+new Intl.RelativeTimeFormat(statusLanguage,{numeric:'auto'}).format(-Math.max(0,Math.floor(age/60000)),'minute');
 freshness.className=stale||future?'warning':'';
 const live=document.getElementById('live-freshness');
 if(live){
  const liveAge=Date.now()-Date.parse(last.liveCheckedAt),valid=Number.isFinite(liveAge)&&liveAge>=-60000;
  const old=liveFailed||!valid||liveAge>120000;
  const clear=document.getElementById('all-clear');
  if(clear){
   clear.hidden=fetchFailed||old||stale||future||!checksPassed(last);
   clear.textContent=clear.hidden?'':'✓ '+statusText('Alle Prüfungen grün');
  }
  live.textContent=statusText(old?'Bauschritte veraltet':'Bauschritte aktuell')+(valid?' · '+new Intl.RelativeTimeFormat(statusLanguage,{numeric:'auto'}).format(-Math.max(0,Math.floor(liveAge/1000)),'second'):'');
  live.className=old?'warning':'';
  for(const ring of document.querySelectorAll('.activity-ring')){
   const deb=ring.closest?.('tr')?.dataset.platform==='DEB';
   const checked=deb&&last.rows.find(r=>r.label==='DEB')?.phaseCheckedAt;
   ring.hidden=old||(deb&&Date.now()-Date.parse(checked||last.checkedAt)>120000);
  }
 }
 if(fetchFailed)return;
 const el=document.getElementById('notice');
 el.textContent=statusText(liveFailed?'Live-Abruf nicht möglich; letzter Stand bleibt sichtbar.':future?'Zeitangabe nicht plausibel':stale?'Prüfstand veraltet – der Bau kann bereits weiter sein. Erneutes Abrufen bedeutet nicht, dass GitHub neu geprüft hat.':'Die sichtbare Seite prüft Bauschritte jede Minute. Veröffentlichungen und Downloadzahlen folgen dem gespeicherten Prüfstand.');
 el.className=stale||future||liveFailed?'warning':'';
}
function render(data){
 if(data.schema!==1||!Array.isArray(data.rows)||data.rows.length>30||!Number.isFinite(Date.parse(data.checkedAt)))throw Error('Ungültige Statusdaten');
 const expanded=new Set(Array.from(document.querySelectorAll('.package-box[open]'),box=>box.closest('tr').dataset.platform));
 const fragment=document.createDocumentFragment();
 for(const row of data.rows){
  if(!Object.hasOwn(labels,row.state)||!['label','version','detail'].every(k=>typeof row[k]==='string'))throw Error('Ungültige Statuszeile');
  if(row.url)new URL(row.url);
 }
 const changed=typeof statusEvents==='undefined'?new Set():statusEvents.observe(data);
 for(const row of data.rows){
  if(!Object.hasOwn(labels,row.state)||!['label','version','detail'].every(k=>typeof row[k]==='string'))throw Error('Ungültige Statuszeile');
  const tr=document.createElement('tr');tr.dataset.platform=row.label;
  for(const key of ['label','version','state','detail']){
   const td=document.createElement('td');
   if(key==='state'){
    const badge=document.createElement('span');
    badge.className='badge '+row.state;
    const active=row.liveStage?row.liveActive===true:row.state==='yellow'&&Array.isArray(row.progress?.steps)&&row.progress.steps.includes('in_progress');
    const stage=stageLabels[row.liveStage]||(row.state==='yellow'&&!active?(row.awaiting?'Wartet auf Linux':'Wartet auf automatischen Start'):null);
    if(active){
     const ring=document.createElement('span');ring.className='activity-ring';ring.setAttribute('aria-hidden','true');
     badge.append(ring,statusText(stage||'Bau / Prüfungen laufen'));
    }else badge.textContent=statusText(stage||labels[row.state]);
    td.append(badge);
   }
   else if(key==='detail'&&Object.hasOwn(packageLabels,row.label))showRelease(td,row,data.checkedAt);
   else td.textContent=statusText(row[key]);
   if(key==='label'&&row.label==='Paketdownloads')td.append(' · Windows + TAR.XZ');
   if(key==='label'&&changed.has(row.label)){
    const badge=document.createElement('small');badge.className='new-event';badge.textContent=statusText('Neu seit deinem letzten Stand');td.append(badge);
   }
   if(key==='version'&&/^\d+(?:\.\d+)*(?: → \d+(?:\.\d+)*)?$/.test(row.version))td.dir='ltr';
   if(key==='label'&&['Windows','Linux','Flatpak','DEB'].includes(row.label)){
    const icon=document.getElementById('platform-icons')?.content?.querySelector('[data-os="'+row.label+'"]');
    if(icon)td.prepend(icon.cloneNode(true));
    const p=row.progress, percent=p?.percent;
    const valid=Number.isInteger(percent)&&percent>=0&&percent<=100&&(percent!==100||row.state==='green');
    const box=document.createElement('div');box.className='phase-progress';
    const text=document.createElement('span');text.dir='ltr';text.textContent=valid?percent+' %':'— %';box.append(text);
    if(valid){const bar=document.createElement('progress');bar.max=100;bar.value=percent;bar.setAttribute('aria-label',row.label+' – '+statusText('abgeschlossene Updatephasen'));bar.className='phase-'+row.state;box.append(bar);}
    const note=document.createElement('small');note.textContent=statusText(valid&&typeof p.note==='string'?p.note:'Fortschritt nicht überprüfbar');if(!valid||percent!==100)box.append(note);td.append(box);
   }
   if(key==='detail'){const box=packageBox(row,expanded.has(row.label));if(box){
     if(row.state==='green' && row.progress?.percent===100 && row.available && (!row.liveStage||row.liveStage==='published')){
      // Keep public release metadata and phase checks together when idle.
      for(const line of Array.from(td.children).slice(0,2))box.append(line);
     }
     td.append(box);
    }}
   if(key==='detail'&&row.url){
    const url=new URL(row.url);
    if(url.protocol==='https:'&&['github.com','aheinen1971-cmd.github.io','addons.mozilla.org'].includes(url.hostname)){
     const a=document.createElement('a');a.href=url.href;a.textContent=statusText('Details ansehen ↗');a.target='_blank';a.rel='noopener noreferrer';a.className='details-link';td.append(a);
    }
   }
   tr.append(td);
  }
  fragment.append(tr);
 }
 document.getElementById('rows').replaceChildren(fragment);
 const seen=document.getElementById('mark-seen');if(seen)seen.hidden=!changed.size;
 const comparison=document.getElementById('comparison-note');if(comparison)comparison.textContent=typeof statusEvents!=='undefined'&&!statusEvents.persistent?statusText('Vergleich nur für diese Sitzung verfügbar.'):'';
 document.getElementById('upstream').textContent=data.upstream||'—';
 document.getElementById('checked').textContent=new Intl.DateTimeFormat(statusLanguage,{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Berlin'}).format(new Date(data.checkedAt));
 last=data;ageNotice();
 if(typeof renderDownloadHistory==='function')renderDownloadHistory(data);
 if(typeof window!=='undefined')window.updateCenter?.(data);
}
async function refresh(){
 if(busy)return;busy=true;document.getElementById('refresh').disabled=true;
 try{
  let data;
  try{
   const response=await fetch(liveEndpoint,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(20000)});
   if(!response.ok)throw Error('Live unavailable');
   data=await response.json();
   const liveTime=Date.parse(data.liveCheckedAt);
   if(!Number.isFinite(liveTime)||liveTime>Date.now()+60000||Date.now()-liveTime>120000)throw Error('Stale live data');
   liveFailed=false;
  }catch{
   liveFailed=true;
   if(last){ageNotice();return;}
   const response=await fetch(endpoint,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000)});
   if(!response.ok)throw Error('Snapshot unavailable');data=await response.json();
  }
  render(data);fetchFailed=false;ageNotice();document.getElementById('retrieved').textContent=new Intl.DateTimeFormat(statusLanguage,{dateStyle:'medium',timeStyle:'medium',timeZone:'Europe/Berlin'}).format(new Date());
 }
 catch(error){fetchFailed=true;const clear=document.getElementById('all-clear');if(clear)clear.hidden=true;const el=document.getElementById('notice');el.className='warning';el.textContent=statusText('Aktueller Abruf nicht möglich. ')+' '+statusText(last?'Die Tabelle zeigt den letzten abgerufenen Stand.':'Bitte später erneut abrufen.');}
 finally{busy=false;document.getElementById('refresh').disabled=false;}
}
document.getElementById('refresh').addEventListener('click',refresh);
document.getElementById('mark-seen')?.addEventListener('click',()=>{statusEvents.acknowledge();if(last)render(last);});
refresh();setInterval(()=>{if(!document.hidden)refresh();},60000);
setInterval(ageNotice,10000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){ageNotice();refresh();}});
