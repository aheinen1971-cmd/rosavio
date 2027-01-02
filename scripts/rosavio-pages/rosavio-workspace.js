 'use strict';
const l10n=RosavioWorkspaceL10n.forLocale(navigator.language),t=l10n.text;
document.documentElement.lang=l10n.locale;document.documentElement.dir=l10n.dir;
const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
while(walker.nextNode()){const node=walker.currentNode;if(!['SCRIPT','STYLE'].includes(node.parentElement?.tagName)){const original=node.textContent.trim();if(original)node.textContent=node.textContent.replace(original,t(original));}}
const urlLabel=document.querySelector('label[for="link-url"]');
urlLabel.textContent=t('Webadresse (https://…)').replace(/\s*[（(].*?[）)]/g,'')+' ';
const urlExample=document.createElement('bdi');urlExample.dir='ltr';urlExample.textContent='https://…';urlLabel.append(urlExample);

const $ = id => document.getElementById(id);
let data=null, savedData=null, pendingTrailDraft=null, dirty=false, busy=false;
const trailDirty=()=>['trail','trash'].some(k=>JSON.stringify(data?.[k])!==JSON.stringify(savedData?.[k]));
const isNotes=location.href==='about:rosavio-notes';
document.querySelector(isNotes?'nav a[href="about:rosavio-notes"]':'nav a[href="about:rosavio-home"]').setAttribute('aria-current','page');
$('title').textContent=document.title=isNotes?t("Meine Notizen · Rosavio"):t("Meine Startseite · Rosavio");
$(isNotes?'notes-panel':'home-panel').hidden=false;
function controls(enabled){for(const id of ['notes','link-title','link-url','add','save','reload'])$(id).disabled=!enabled;for(const button of document.querySelectorAll('#links button,#reading-places button,#rose-path button,#rose-path input,#rose-path textarea'))button.disabled=!enabled || button.dataset.unavailable==='true';$('trail-save').disabled=!enabled||!trailDirty();$('trail-export').disabled=!enabled||!savedData?.trail;}
function changed(){dirty=true;$('trail-save').disabled=busy||!trailDirty();renderNavigation();$('status').textContent=t("Noch nicht gespeichert");}
function render(){
 $('notes').value=data.notes;$('links').replaceChildren();
 const list=$('reading-places');
 list.replaceChildren();
 (data.places || []).forEach((place,index)=>{
   const row=document.createElement('li'), link=document.createElement('a'), remove=document.createElement('button');
   link.href=place.url;link.target='_blank';link.rel='noopener noreferrer';link.dir='auto';
   link.textContent=(Number.isInteger(place.position)?place.position+" % · ":"")+place.quote+' · '+new URL(place.url).host;
   remove.textContent=t('Entfernen');
   remove.addEventListener('click',()=>{data.places.splice(index,1);render();changed();});
   const add=trailButton('Zum Rosenpfad',()=>addToTrail(place),data.trail?.steps.some(s=>s.url===place.url) || data.trail?.steps.length>=30);
   row.append(link,remove,add);list.append(row);
 });
 renderTrail();
 data.links.forEach((link,index)=>{
  const li=document.createElement('li'),a=document.createElement('a'),button=document.createElement('button');
  a.textContent=link.title;a.href=link.url;a.target='_blank';a.rel='noopener noreferrer';
  button.textContent=t("Entfernen");button.addEventListener('click',()=>{data.links.splice(index,1);render();changed();});
  li.append(a,button);
   const order=document.createElement('span');
   order.className='rv-place-order';
   for(const step of [-1,1]){
     const move=document.createElement('button');
     move.type='button';move.textContent=step<0?'↑':'↓';
     move.setAttribute('aria-label',move.textContent+' '+a.textContent);
     const dest=index+step;
     move.disabled=dest<0||dest>=data.links.length;move.dataset.unavailable=String(move.disabled);move.dataset.unavailable=String(move.disabled);
     move.addEventListener('click',()=>{
       if(!li.isConnected||move.disabled||busy||dest<0||dest>=data.links.length||busy||dest<0||dest>=data.links.length)return;
       const item=data.links.splice(index,1)[0];
       data.links.splice(dest,0,item);render();changed();
       $('links').children[dest]?.querySelector('.rv-place-order button:not(:disabled)')?.focus();
     });
     order.append(move);
   }
   li.append(order);$('links').append(li);
 });
}
function trailButton(label,run,disabled=false) {
 const b=document.createElement('button');
 b.textContent=t(label);b.disabled=disabled;b.dataset.unavailable=String(disabled);
 b.addEventListener('click',run);return b;
}
function addToTrail(place) {
 const trail=data.trail ||= {name:t('Rosenpfad'),current:0,steps:[]};
 if(trail.steps.length>=30 || trail.steps.some(s=>s.url===place.url))return;
 trail.steps.push({...place,note:''});render();changed();
}
function discardTrail(){
 if(busy || !data?.trail)return;
 data.trash=[data.trail,...(data.trash||[])].slice(0,5);
 delete data.trail;
 render();changed();
}
$('trail-discard').addEventListener('click',discardTrail);
function renderTrash(){
 const bin=$('trail-trash');
 bin.replaceChildren();
 if(!data.trash?.length){bin.textContent='—';return;}
 data.trash.forEach((trail,index)=>{
  const row=document.createElement('p');
  row.dir='auto';
  row.textContent=(trail.name||t('Rosenpfad'))+' · '+trail.steps[0].quote.slice(0,80)+' ';
  row.append(trailButton('Wiederherstellen',()=>{
   if(busy || (data.trail && !confirm(t('Rosenpfad im Entwurf ersetzen? Erst „Speichern“ übernimmt die Sicherung.'))))return;
   data.trash.splice(index,1);
   if(data.trail)data.trash.unshift(data.trail);
   if(!data.trash.length)delete data.trash;
   data.trail=trail;
   render();changed();
  }),trailButton('Entfernen',()=>{
   if(busy || !confirm(t('Aus dem Papierkorb entfernen?')))return;
   data.trash.splice(index,1);
   if(!data.trash.length)delete data.trash;
   render();changed();
  }));
  bin.append(row);
 });
}
function editStep(index, direction) {
 const trail=data.trail, active=trail.steps[trail.current];
 if(direction===0 && trail.steps.length===1)return discardTrail();
 if(direction===0)trail.steps.splice(index,1);
 else {
  const other=index+direction;
  if(other<0 || other>=trail.steps.length)return;
  [trail.steps[index],trail.steps[other]]=[trail.steps[other],trail.steps[index]];
 }
 if(!trail.steps.length)delete data.trail;
 else trail.current=trail.steps.includes(active)?trail.steps.indexOf(active):Math.min(index,trail.steps.length-1);
 render();changed();
}
// Counts live only while this workspace tab is open.
const trailVisits = new Map();
function visited(step) {
 const count = trailVisits.get(step.url) || 0;
 trailVisits.delete(step.url);
 trailVisits.set(step.url, count+1);
 renderQuick();
}
function renderQuick() {
 const area=$('trail-quick');
 area.replaceChildren();
 const steps=new Map((data?.trail?.steps||[]).map(step=>[step.url,step]));
 for(const url of trailVisits.keys())if(!steps.has(url))trailVisits.delete(url);
 area.hidden=!trailVisits.size;
 if(area.hidden)return;
 const title=document.createElement('strong');
 title.textContent=t('Häufig geöffnet');area.append(title);
 for(const [url] of [...trailVisits].reverse().sort((a,b)=>b[1]-a[1]).slice(0,3)){
  const step=steps.get(url), destination=new URL(url);
  if(!['https:','http:'].includes(destination.protocol))continue;
  const link=document.createElement('a');
  link.href=destination.href;link.target='_blank';link.rel='noopener noreferrer';
  link.dir='auto';link.title=step.quote;
  link.textContent=(Array.from(step.quote).slice(0,42).join('') || destination.host);
  link.addEventListener('click',()=>visited(step));
  area.append(' · ',link);
 }
}
function renderNavigation() {
 const area=$('trail-navigation');area.replaceChildren();
 const trail=data?.trail;if(!trail)return;
 if(trailDirty() || busy){area.textContent=t('Änderungen werden erst mit „Speichern“ dauerhaft gesichert.');return;}
 for(const [index,label] of [[trail.current-1,'Zurück'],[trail.current,'Weiterlesen'],[trail.current+1,'Nächste Lesestelle']]){
  if(!trail.steps[index])continue;
  const a=document.createElement('a');a.href=trail.steps[index].url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=t(label);
  a.addEventListener('click',()=>{visited(trail.steps[index]);if(index!==trail.current){trail.current=index;changed();saveTrail();}});
  area.append(a);
 }
}
function renderMerge(){
 $('trail-merge')?.remove();
 const trail=data.trail;
 if(!trail)return;
 const indices=new Map(),steps=[],map=[];
 for(const step of trail.steps){
  const key=JSON.stringify(Object.entries(step).sort(([a],[b])=>a<b?-1:a>b?1:0));
  if(!indices.has(key)){indices.set(key,steps.length);steps.push(step);}
  map.push(indices.get(key));
 }
 if(steps.length===trail.steps.length)return;
 const button=trailButton("Identische Stellen zusammenführen",()=>{
  trail.current=map[trail.current];trail.steps=steps;render();changed();
 },busy);
 button.id='trail-merge';
 $('trail-steps').before(button);
}
function renderTrail(){
 renderMerge();
 renderQuick();
 renderTrash();
 $('trail-steps').replaceChildren();
 const trail=data.trail;$('trail-editor').hidden=!trail;
 if(!trail)return;
 $('trail-name').disabled=busy;$('trail-note').disabled=busy;
 $('trail-name').value=trail.name;$('trail-note').value=trail.steps[trail.current].note;
 $('trail-progress').textContent=t('Stelle {n} von {total}').replace('{n}',trail.current+1).replace('{total}',trail.steps.length);
 $('trail-quote').textContent=trail.steps[trail.current].quote;
 const list=$('trail-steps');list.replaceChildren();
 trail.steps.forEach((step,i)=>{
  const row=document.createElement('li');row.dataset.index=i;
  if(i===trail.current)row.setAttribute('aria-current','step');
  const label=document.createElement('span');label.dir='auto';label.textContent=step.quote+' · '+new URL(step.url).host;
  row.append(label,trailButton('↑',()=>editStep(i,-1),i===0),trailButton('↓',()=>editStep(i,1),i===trail.steps.length-1),trailButton('Entfernen',()=>editStep(i,0)));
  const open=document.createElement('a');open.className='trail-open-result';
  const destination=new URL(step.url);
  if(['http:','https:'].includes(destination.protocol))open.href=destination.href;
  open.target='_blank';open.rel='noopener noreferrer';open.textContent=t('Weiterlesen');
  open.setAttribute('aria-label',t('Weiterlesen')+' · '+step.quote);
  open.addEventListener('click',()=>visited(step));
  open.hidden=true;row.append(open);
  if(Number.isInteger(step.position)){
    const meter=document.createElement("progress");meter.value=step.position;meter.max=100;
    meter.setAttribute("aria-label",t("Rosenpfad")+" · "+step.position+" %");
    row.append(meter,document.createTextNode(" "+step.position+" %"));
  }
  row.children[1].setAttribute('aria-label',t('Nach oben'));row.children[2].setAttribute('aria-label',t('Nach unten'));
  list.append(row);
 });
 filterTrail();renderNavigation();
}
function highlightTrailText(node,text,tokens){
 // Match folded text but render only original text nodes, never HTML.
 const folded=text.toLocaleLowerCase(l10n.locale),offsets=[];
 let position=0;
 for(const char of text){
  for(let n=0;n<char.toLocaleLowerCase(l10n.locale).length;n++)offsets.push([position,position+char.length]);
  position+=char.length;
 }
 const ranges=[];
 for(const token of new Set(tokens)){
  let at=0;
  while(token && (at=folded.indexOf(token,at))!==-1){
   ranges.push([offsets[at][0],offsets[at+token.length-1][1]]);at+=token.length;
  }
 }
 ranges.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const merged=[];
 for(const range of ranges){const last=merged.at(-1);if(last&&range[0]<=last[1])last[1]=Math.max(last[1],range[1]);else merged.push(range.slice());}
 node.replaceChildren();let end=0;
 for(const [start,stop] of merged){
  node.append(document.createTextNode(text.slice(end,start)));
  const mark=document.createElement('mark');mark.className='trail-hit';mark.textContent=text.slice(start,stop);node.append(mark);end=stop;
 }
 node.append(document.createTextNode(text.slice(end)));
}
function filterTrail(){
 const tokens=$('trail-search').value.toLocaleLowerCase(l10n.locale).trim().split(/\s+/).filter(Boolean);
 let count=0;
 for(const row of $('trail-steps').children){
  const step=data.trail.steps[Number(row.dataset.index)];
  const text=[step.quote,step.url,step.note].join(' ').toLocaleLowerCase(l10n.locale);
  row.hidden=!tokens.every(token=>text.includes(token));
  const open=row.querySelector('.trail-open-result');
  if(open)open.hidden=!tokens.length||row.hidden||!open.hasAttribute('href');
  if(!row.hidden)count++;
  const label=row.firstElementChild;
  if(label){
   highlightTrailText(label,step.quote+' · '+new URL(step.url).host,row.hidden?[]:tokens);
   if(tokens.length&&!row.hidden){
    // Full URL and note expose hits that the compact label cannot show.
    for(const value of [step.url,step.note])if(value&&tokens.some(token=>value.toLocaleLowerCase(l10n.locale).includes(token))){
     const detail=document.createElement('small');detail.className='trail-hit-context';detail.dir='auto';
     highlightTrailText(detail,value,tokens);label.append(detail);
    }
   }
  }
 }
 if(data?.trail&&$('trail-quote'))highlightTrailText($('trail-quote'),data.trail.steps[data.trail.current].quote,tokens);
 $('trail-search-status').textContent=t('Treffer: {n} von {total}').replace('{n}',count).replace('{total}',data?.trail?.steps.length||0);
}
$('trail-search').addEventListener('input',filterTrail);
function saveTrail(){
 if(busy || !data || !trailDirty())return;
 pendingTrailDraft=data;
 const payload=structuredClone(savedData);
 if(data.trail)payload.trail=structuredClone(data.trail);
 else delete payload.trail;
 if(data.trash)payload.trash=structuredClone(data.trash);
 else delete payload.trash;
 busy=true;controls(false);renderNavigation();
 document.dispatchEvent(new CustomEvent('RosavioWorkspaceSave',{detail:payload}));
}
// Export only saved path data; unrelated notes and shortcuts are excluded.
$('trail-export').addEventListener('click',()=>{
 if(busy || !savedData?.trail)return;
 try{
  const blob=new Blob([RosavioTrailBackup.stringify(savedData.trail)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='Rosavio-Rosenpfad.json';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
 }catch{$('trail-backup-status').textContent=t('Sicherung konnte nicht verarbeitet werden.');}
});
function confirmTrail(trail){
  const rows=RosavioTrailBackup.changes(data.trail,trail);
  const preview=[t('Rosenpfad im Entwurf ersetzen? Erst „Speichern“ übernimmt die Sicherung.'),
   t('+ Neu · − Entfällt · ↔ Geändert oder verschoben'),
   ...['+','−','↔'].map(sign=>sign+' '+rows.filter(r=>r.startsWith(sign)).length),
   ...rows.slice(0,6)];
  if(rows.length>6)preview.push('… +'+(rows.length-6));
  return confirm(preview.join('\n'));
}
$('trail-import').addEventListener('click',()=>{if(!busy && data)$('trail-file').click();});
$('trail-file').addEventListener('change',async()=>{
 const file=$('trail-file').files[0];$('trail-file').value='';
 if(!file || busy || !data)return;
 busy=true;controls(false);renderNavigation();
 try{
  if(file.size>RosavioTrailBackup.limit)throw Error('Backup too large');
  const trail=RosavioTrailBackup.parse(await file.text());
  if(!confirmTrail(trail))return;
  data.trail=trail;render();changed();
  $('trail-backup-status').textContent=t('Sicherung geladen. Prüfe den Rosenpfad und klicke auf „Speichern“.');
 }catch{$('trail-backup-status').textContent=t('Sicherung konnte nicht verarbeitet werden.');}
 finally{busy=false;controls(true);renderNavigation();}
});
$('trail-save').addEventListener('click',saveTrail);
$('trail-name').addEventListener('input',()=>{data.trail.name=$('trail-name').value;changed();});
$('trail-note').addEventListener('input',()=>{data.trail.steps[data.trail.current].note=$('trail-note').value;changed();renderMerge();filterTrail();});
document.addEventListener('RosavioWorkspaceResult',event=>{
 const history = event.detail.history || [];
 delete event.detail.history;
 const list = $('trail-history');
 list.replaceChildren();
 if (!history.length) list.textContent = event.detail.historyError ? t('Sicherung konnte nicht verarbeitet werden.') : '—';
 delete event.detail.historyError;
 for (const {at,trail} of history) {
   const button = document.createElement('button');
   button.dir = 'auto';
   button.textContent = [t('Sicherung öffnen'),new Date(at).toLocaleString(l10n.locale),trail.name,trail.steps.length].join(' · ');
   button.onclick = () => {
     if (busy || !confirmTrail(trail)) return;
     data.trail = structuredClone(trail);
     render(); changed();
     $('trail-backup-status').textContent = t('Sicherung geladen. Prüfe den Rosenpfad und klicke auf „Speichern“.');
   };
   const preview = document.createElement('details');
   const title = document.createElement('summary');
   title.dir = 'auto';
   title.textContent = [new Date(at).toLocaleString(l10n.locale),trail.name,trail.steps.length].join(' · ');
   preview.append(title);
   for (const [index,step] of trail.steps.entries()) {
     const line = document.createElement('p');
     line.dir = 'auto';
     line.textContent = (index===trail.current ? '▶ ' : '') + (index+1) + '. ' + step.quote + (step.note ? ' — '+step.note : '');
     preview.append(line);
   }
   preview.append(button);
   list.append(preview);
 }
 savedData=structuredClone(event.detail);
 data=event.detail;
 if(pendingTrailDraft){
   for(const key of ['notes','links','places']){
     if(key in pendingTrailDraft)data[key]=pendingTrailDraft[key];
     else delete data[key];
   }
 }
 pendingTrailDraft=null;
 dirty=['notes','links','places'].some(key=>JSON.stringify(data[key])!==JSON.stringify(savedData[key]));
 busy=false;render();controls(true);
 $('status').textContent=t(dirty?'Noch nicht gespeichert':'Gespeicherter Stand geladen');
});
document.addEventListener('RosavioWorkspaceError',()=>{pendingTrailDraft=null;busy=false;controls(!!data);renderNavigation();$('reload').disabled=false;$('status').textContent=t("Nicht gespeichert: In privaten Fenstern nicht verfügbar oder Daten inzwischen geändert. Kopiere neue Notizen vor dem erneuten Laden.");});
$('notes').addEventListener('input',()=>{data.notes=$('notes').value;changed();});
$('add').addEventListener('click',()=>{
 try{const u=new URL($('link-url').value);const title=$('link-title').value.trim();
 if(!title||!['https:','http:'].includes(u.protocol)||u.username||u.password||data.links.length>=24)throw Error();
 data.links.push({title,url:u.href});$('link-title').value='';$('link-url').value='';render();changed();
 }catch{$('status').textContent=t("Bitte Name und gültige HTTP-/HTTPS-Adresse eingeben (höchstens 24 Webseiten).");}
});
$('save').addEventListener('click',()=>{if(busy||!data)return;busy=true;controls(false);document.dispatchEvent(new CustomEvent('RosavioWorkspaceSave',{detail:data}));});
$('reload').addEventListener('click',()=>{if(dirty&&!confirm(t("Ungespeicherte Änderungen verwerfen?")))return;controls(false);document.dispatchEvent(new CustomEvent('RosavioWorkspaceRead'));});
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
document.dispatchEvent(new CustomEvent('RosavioWorkspaceRead'));
