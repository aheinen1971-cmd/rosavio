// SPDX-License-Identifier: MPL-2.0
(()=>{
'use strict';
const local=location.protocol==='about:',base='https://aheinen1971-cmd.github.io/rosavio/';
const $=id=>document.getElementById(id),selector=$('ubo-language');
const node=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n};
function link(text,url){const a=node('a',text);a.href=url;a.rel='noopener noreferrer';return a}
let l,t,w,pw,info,theme;

try{theme=localStorage.getItem('rose-mode')}catch{}
function paint(){
 const night=theme==='night';
 document.documentElement.dataset.mode=night?'night':'day';
 $('theme').textContent=night?'☀':'☾';$('theme').setAttribute('aria-pressed',String(night))
}
$('theme').onclick=()=>{theme=document.documentElement.dataset.mode==='night'?'day':'night';try{localStorage.setItem('rose-mode',theme)}catch{}paint()};
paint();
function choose(value){
 l=Object.keys(hubWords).find(x=>x.split('-')[0]===value?.toLowerCase().split('-')[0])||'de';
 selector.value=l;document.documentElement.lang=l;document.documentElement.dir=['ar','he'].includes(l)?'rtl':'ltr';
 t=hubWords[l];w=centerWords[l].split('|');pw=packageWords[l].split('|');
 document.title='Rosavio · '+t[0];
 for(const [id,title] of Object.entries({heading:local?t[0]:'Rosavio',intro:t[6],refresh:t[13],faq:t[5],video:t[9],stats:t[10],build:t[0],navBuild:local?'Rosavio ↗':t[5],navDown:(local?w[9]:w[12])+' ↓',report:t[12]+' ↗',summary:w[0]+' ↗',events:w[3]}))$(id).textContent=title;
 $('navBuild').href=base+(l==='de'?'index':l)+'.html#rosavio-news';
 $('summary').href=base+'status/?lang='+l;
 $('stable').href=base+(l==='de'?'':l+'.html');
 $('theme').title=w[1];$('theme').setAttribute('aria-label',w[1]);
 render();
}
let data,busy=false,qualification=null;
const repo='aheinen1971-cmd/rosavio', raw='https://raw.githubusercontent.com/'+repo+'/';
const meters=new Map();
const stepNames={
  "de": [
    "Bedienung prüfen",
    "Zwischenspeicher prüfen",
    "Prüfberichte sichern"
  ],
  "en": [
    "Check controls",
    "Check build cache",
    "Save test reports"
  ],
  "fr": [
    "Vérifier les commandes",
    "Vérifier le cache de compilation",
    "Enregistrer les rapports de test"
  ],
  "es": [
    "Comprobar controles",
    "Comprobar caché de compilación",
    "Guardar informes de pruebas"
  ],
  "nl": [
    "Bediening controleren",
    "Bouwcache controleren",
    "Testrapporten opslaan"
  ],
  "it": [
    "Verifica dei comandi",
    "Verifica della cache di compilazione",
    "Salvataggio dei rapporti di test"
  ],
  "pt-PT": [
    "Verificar controlos",
    "Verificar a cache de compilação",
    "Guardar relatórios de testes"
  ],
  "pl": [
    "Sprawdzenie sterowania",
    "Sprawdzenie pamięci podręcznej kompilacji",
    "Zapis raportów z testów"
  ],
  "cs": [
    "Ověřit ovládání",
    "Zkontrolovat mezipaměť sestavení",
    "Uložit zprávy o testech"
  ],
  "da": [
    "Kontrollér betjening",
    "Kontrollér bygningens cache",
    "Gem testrapporter"
  ],
  "sv-SE": [
    "Kontrollera reglage",
    "Kontrollera byggcache",
    "Spara testrapporter"
  ],
  "nb-NO": [
    "Kontroller betjening",
    "Kontroller byggbuffer",
    "Lagre testrapporter"
  ],
  "fi": [
    "Tarkista toiminnot",
    "Tarkista koontivälimuisti",
    "Tallenna testiraportit"
  ],
  "tr": [
    "Denetimleri doğrula",
    "Derleme önbelleğini denetle",
    "Test raporlarını kaydet"
  ],
  "uk": [
    "Перевірити елементи керування",
    "Перевірити кеш збірки",
    "Зберегти звіти про тести"
  ],
  "el": [
    "Έλεγχος στοιχείων ελέγχου",
    "Έλεγχος κρυφής μνήμης μεταγλώττισης",
    "Αποθήκευση αναφορών δοκιμών"
  ],
  "ja": [
    "操作を確認",
    "ビルドキャッシュを確認",
    "テスト結果を保存"
  ],
  "ko": [
    "조작 기능 확인",
    "빌드 캐시 확인",
    "테스트 보고서 저장"
  ],
  "ar": [
    "فحص عناصر التحكم",
    "فحص ذاكرة التخزين المؤقت للبناء",
    "حفظ تقارير الاختبار"
  ],
  "he": [
    "בדיקת פקדים",
    "בדיקת מטמון הבנייה",
    "שמירת דוחות הבדיקות"
  ]
};
const plans={
 Windows:[[/^Verify the internal pages/,16],[/^Look for a compatible/,17],[/^Build or verify the pinned Windows/,4],[/^Verify Windows qualification/,5],[/^Retain candidate and reports/,18]],
 Linux:[[/^Verify queue consent/,16],[/^Validate reusable packages/,3],[/^Build and test Linux candidate/,4],[/^Verify signed Linux update/,5]],
 Flatpak:[[/^Verify signed Linux update/,5],[/^Verify isolated signed Flatpak/,0]],
 DEB:[[/^Verify signed Linux update/,5],[/^Check isolated DEB/,11]]
};
async function readJSON(url){
 const res=await fetch(url,{credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
 if(!res.ok)throw Error('Unavailable');
 return res.json();
}
async function readBuild(){
 const a=await readJSON(raw+'main/.github/rosavio-approved.json');
 if(!a||!Number.isSafeInteger(a.run)||a.run<=0||a.publish!==true||!/^([0-9a-f]{40})$/.test(a.sha))return null;
 const result=await readJSON('https://api.github.com/repos/'+repo+'/actions/runs/'+a.run+'/jobs?per_page=100');
 if(result.total_count!==2||result.jobs.length!==2||!['windows','linux-flatpak'].every(name=>result.jobs.some(j=>j.name===name&&j.run_id===a.run&&j.head_sha===a.sha&&j.run_attempt===1)))return null;
 return {run:a.run,jobs:result.jobs,at:Date.now()};
}
function showMeter(box,key,pct,animate){
 const old=meters.get(box);
 if(old?.frame)cancelAnimationFrame(old.frame);
 const start=old?.key===key?old.value:0;
 const n=node('b','','pct'),bar=node('progress');
 n.dir='ltr';bar.max=100;bar.setAttribute('aria-label',box.id+' · '+pw[0]);
 box.append(n,bar);
 const state={key,value:pct};meters.set(box,state);
 function draw(v){state.value=v;n.textContent=v+' %';bar.value=v}
 if(!animate||start>=pct||document.hidden||typeof matchMedia!=='function'||matchMedia('(prefers-reduced-motion: reduce)').matches)return draw(pct);
 const began=performance.now();
 function frame(now){
  const u=document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,Math.max(0,(now-began)/650));
  draw(u===1?pct:Math.floor(start+(pct-start)*(1-(1-u)**3)));
  if(u<1)state.frame=requestAnimationFrame(frame);
 }
 draw(start);state.frame=requestAnimationFrame(frame);
}
function showBuild(box,label,q,open){
 const job=q.jobs.find(j=>j.name===(label==='Windows'?'windows':'linux-flatpak'));
 const titles=pw.concat(debWords[l].split('|'),stepNames[l]);
 const phases=plans[label].map(([pattern,i])=>[job.steps?.find(step=>pattern.test(step.name)),titles[i]]);
 const done=phases.filter(([s])=>s?.conclusion==='success').length;
 const active=phases.find(([s])=>s?.status==='in_progress');
 const failed=Boolean(job.conclusion&&job.conclusion!=='success')||phases.some(([s])=>s?.conclusion&&s.conclusion!=='success')||done<phases.length&&job.status==='completed';
 const known=phases.every(([s])=>s)&&!(failed&&done===phases.length);
 const mode=failed?'failed':!known?'unknown':done===phases.length?'checked':active?'running':'waiting';
 box.dataset.phase=mode;
 const details=node('details'),ol=node('ol');details.open=open;
 const icon={failed:'⚠',unknown:'—',checked:'✓',running:'▶',waiting:'◷'}[mode];
 details.append(node('summary',icon+' '+pw[0]+' · '+done+'/'+phases.length+(active?' · '+active[1]:'')),ol);
 for(const [step,title] of phases)ol.append(node('li',(phaseIcons[step?.conclusion||step?.status]||'—')+' '+title));
 if(known)showMeter(box,q.run,Math.floor(done*100/phases.length),!failed);
 else box.append(node('p',t[4]));
 box.append(details,link('GitHub · #'+q.run+' ↗','https://github.com/'+repo+'/actions/runs/'+q.run),node('small',w[11]+' · '+new Date(q.at).toLocaleTimeString(l)));
}
function render(){
 $('local').hidden=false;
 $('local').textContent=t[1]+' · '+(info?info.version+' · '+info.build:'—');
 $('shield').textContent='uBlock Origin · '+(info?.active?'✓ '+info.ubo:t[4]);
 $('filters').hidden=!info?.active;
 $('filters').textContent=t[11]+' ↗';
 $('history').replaceChildren();$('chart').replaceChildren();
 const fresh=data&&Math.abs(Date.now()-Date.parse(data.checkedAt))<5400000;
 for(const label of ['Windows','Linux','Flatpak','DEB']){
  const box=$(label.toLowerCase()),r=data?.rows.find(x=>x.label===label);
  const open=!!box.querySelector('details')?.open;
  box.replaceChildren(node('h3',label),node('strong',r?.available?.version?w[6]+' · '+r.available.version:'—'));
  delete box.dataset.phase;
  const pct=r?.progress?.percent;
  const q=qualification&&Date.now()-qualification.at<300000?qualification:null;
  if(q&&q.jobs.some(j=>j.status!=='completed'||j.conclusion!=='success'))showBuild(box,label,q,open);
  else if(fresh&&Number.isInteger(pct)&&pct>=0&&pct<=100){
   showMeter(box,r.available?.build||label,pct,r.state!=='red');
   box.append(node('p',r.state==='green'?'✓ '+w[6]:r.state==='yellow'?w[13]:'⚠ '+t[4]));
   if(q)box.append(link('GitHub · #'+q.run+' ↗','https://github.com/'+repo+'/actions/runs/'+q.run));
  }else box.append(node('p',t[4]));
  if(!box.querySelector('progress'))meters.delete(box);
  if(!q)box.append(link('GitHub · '+t[4]+' ↗','https://github.com/'+repo+'/actions/workflows/rosavio-feature-tests.yml'));
  box.append(link(w[0]+' ↗',$('summary').href));
 }
 $('history').append(node('p',w[11]+' · '+(data?new Date(data.checkedAt).toLocaleString(l):t[4])));
 for(const row of data?.downloadHistory?.slice(-7)||[]){
  $('chart').append(node('p',row.date+' · Rosavio '+row.rosavio+' · PDF Digital '+row.pdf));
 }
 document.dispatchEvent(new Event('rosavio-beta-checked'));
}
async function refresh(){
 if(busy)return;
 busy=true;
 document.dispatchEvent(new Event('BetaStatusRead'));
 try{
  const [next,current]=await Promise.all([readJSON(raw+'rosavio-status-data/status.json').catch(()=>null),readBuild().catch(()=>null)]);
  qualification=current;
  if(!Array.isArray(next.rows)||!Array.isArray(next.downloadHistory)||!Number.isFinite(Date.parse(next.checkedAt)))throw Error();
  data=next;
 }catch{data=null}finally{busy=false;render()}
}
selector.addEventListener('change',()=>choose(selector.value));
$('refresh').onclick=refresh;
choose(navigator.language);
document.addEventListener('BetaStatusReady',()=>{
 info=JSON.parse($('local').dataset.info);
 if(!document.body.dataset.ready)choose(info.locale);
 document.body.dataset.ready='true';render()
});
function visible(){if(!document.hidden)refresh()}
document.addEventListener('visibilitychange',visible);
setInterval(visible,120000);refresh();
})();
