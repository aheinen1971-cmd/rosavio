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
let data,busy=false;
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
  box.replaceChildren(node('h3',label),node('strong',r?.available?.version||'—'));
  const pct=r?.progress?.percent;
  if(fresh&&Number.isInteger(pct)&&pct>=0&&pct<=100){
   const bar=node('progress');bar.max=100;bar.value=pct;
   bar.setAttribute('aria-label',label);
   box.append(node('p',(r.state==='green'?w[6]:r.state==='yellow'?w[13]:t[4])+' · '+pct+' %'),bar);
  }else box.append(node('p',t[4]));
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
  const res=await fetch('https://raw.githubusercontent.com/aheinen1971-cmd/rosavio/rosavio-status-data/status.json',{credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error();
  const next=await res.json();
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
setInterval(visible,300000);refresh();
})();
