// SPDX-License-Identifier: MPL-2.0
// Window-scoped, attached only to the non-private Beta library.
function atelier(){
 const words=null /*ATELIER*/;
 if(!words)return;
 const w=words[locale]||words['en-US'];
 const menu=add('details',body);menu.id='rv-atelier';
 add('summary',menu,w[0]);
 const rows=()=>eligible(gBrowser.visibleTabs).filter(r=>r.container==='0'&&!r.tab.splitview);
 const valid=r=>rows().some(x=>x.tab===r.tab&&x.url.href===r.url.href);
 const show=i=>{page();button(body,'‹ '+w[0],()=>{home();body.querySelector('#rv-atelier').open=true});
   const box=add('section',body);box.id='rv-tool-'+i;add('h2',box,w[i]);return box};
 const fail=()=>{status.textContent=t[12]};
 const action=(parent,label,fn)=>button(parent,label,()=>Promise.resolve().then(fn).catch(fail));
 function beside(box){
   const current=rows().find(r=>r.tab.selected);
   if(!current){add('p',box,t[8]);return}
   const key='rosavio-side-sites-v1',ss=store();
   const sites=JSON.parse(ss.getCustomWindowValue(window,key)||'[]').filter(v=>cleanURL(v)?.protocol==='https:').slice(0,8);
   const save=()=>{ss.setCustomWindowValue(window,key,JSON.stringify(sites));beside(show(1))};
   const pair=tab=>{
     if(!valid(current)||!current.tab.selected)throw Error();
     gBrowser.addTabSplitView([current.tab,tab],{});
     close();
   };
   const url=current.url.origin+'/';
   if(url.startsWith('https:')&&!sites.includes(url)&&sites.length<8)
     action(box,'＋ '+url,()=>{sites.push(url);save()});
   sites.forEach((v,i)=>{
     const line=add('div',box);
     action(line,v,()=>{
       if(!valid(current)||!current.tab.selected)return;
       pair(gBrowser.addTab(v,{inBackground:true,triggeringPrincipal:Services.scriptSecurityManager.createNullPrincipal({})}));
     });
     action(line,t[6],()=>{sites.splice(i,1);save()});
   });
   for(const r of rows())if(r.tab!==current.tab)
     action(box,r.tab.label+' · '+r.url.hostname,()=>{if(valid(r))pair(r.tab)});
 }
 async function picture(box){
   const browser=gBrowser.selectedBrowser,global=browser.browsingContext.currentWindowGlobal;
   if(!cleanURL(browser.currentURI.spec))throw Error();
   const rect=browser.getBoundingClientRect();
   const img=await global.drawSnapshot(null,Math.min(1,2400/Math.max(rect.width,rect.height)),'white');
   if(!box.isConnected||browser!==gBrowser.selectedBrowser||global!==browser.browsingContext.currentWindowGlobal){img.close();return}
   const bar=add('div',box),c=add('canvas',box);
   c.style.cssText='width:100%;height:auto;touch-action:none;cursor:crosshair;display:block';
   c.width=img.width;c.height=img.height;
   const ctx=c.getContext('2d');ctx.drawImage(img,0,0);img.close();
   let mode=10,start,last,base;
   const modes=[9,10,23].map(id=>action(bar,w[id],()=>{mode=id;highlight()}));
   function highlight(){modes.forEach((b,i)=>b.setAttribute('aria-pressed',String([9,10,23][i]===mode)))}
   highlight();
   const pos=e=>{const r=c.getBoundingClientRect();return [Math.round(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*c.width),Math.round(Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))*c.height)]};
   c.onpointerdown=e=>{if(e.button||!e.isPrimary)return;c.setPointerCapture(e.pointerId);start=pos(e);base=ctx.getImageData(0,0,c.width,c.height)};
   function paint(e,done){
     if(!start||!e.isPrimary)return;
     const [a,b]=start,[x,y]=pos(e),l=Math.min(a,x),u=Math.min(b,y),dx=Math.abs(a-x),dy=Math.abs(b-y);
     ctx.putImageData(base,0,0);
     if(mode===9){
       const angle=Math.atan2(y-b,x-a);
       ctx.strokeStyle='#0063ed';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(x,y);
       for(const d of [-.55,.55]){ctx.moveTo(x,y);ctx.lineTo(x-25*Math.cos(angle+d),y-25*Math.sin(angle+d))}ctx.stroke();
     }else if(mode===10){ctx.fillStyle='#000';ctx.fillRect(l,u,dx,dy)}
     else if(done&&dx&&dy){c.width=dx;c.height=dy;ctx.putImageData(base,-l,-u)}
     else if(!done){ctx.strokeStyle='#007aff';ctx.lineWidth=4;ctx.strokeRect(l,u,dx,dy)}
     if(done){last=base;start=base=null}
   }
   c.onpointermove=e=>paint(e,false);c.onpointerup=e=>paint(e,true);
   c.onpointercancel=()=>{if(base)ctx.putImageData(base,0,0);start=base=null};
   action(box,w[11],()=>{if(last&&!start){c.width=last.width;c.height=last.height;ctx.putImageData(last,0,0);last=null}});
   action(box,w[12],async()=>{
     if(start)return;
     const picker=Cc['@mozilla.org/filepicker;1'].createInstance(Ci.nsIFilePicker);
     picker.init(window.browsingContext,w[12],Ci.nsIFilePicker.modeSave);
     picker.defaultString='Rosavio.png';picker.defaultExtension='png';picker.appendFilter('PNG','*.png');
     const code=await new Promise(r=>picker.open(r));
     if(code===Ci.nsIFilePicker.returnCancel)return;
     const file=picker.file.path;
     if(!/\.png$/i.test(file))throw Error();
     const blob=await new Promise(r=>c.toBlob(r,'image/png'));
     await IOUtils.write(file,new Uint8Array(await blob.arrayBuffer()),{noOverwrite:code!==Ci.nsIFilePicker.returnReplace});
     status.textContent='✓ PNG';
   });
 }
 function focusLine(box){
   for(const lines of [1,3,5])action(box,String(lines),()=>{
     const browser=gBrowser.selectedBrowser,stack=browser.closest('.browserStack');
     if(!stack||!cleanURL(browser.currentURI.spec))throw Error();
     const mask=add('div',stack);
     mask.id='rv-line-focus';mask.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:5;overflow:hidden';
     const strip=add('div',mask);
     strip.style.cssText='position:absolute;left:0;right:0;height:'+lines*24+'px;box-shadow:0 0 0 200vh rgb(0 10 36 / 65%)';
     const move=e=>{strip.style.top=Math.max(0,Math.min(mask.clientHeight-lines*24,e.clientY-mask.getBoundingClientRect().top-lines*12))+'px'};
     const stop=()=>{mask.remove();controller.abort()};
     const controller=new AbortController(),opts={capture:true,signal:controller.signal};
     window.addEventListener('mousemove',move,opts);
     window.addEventListener('keydown',e=>{if(e.key==='Escape')stop()},opts);
     for(const name of ['TabClose','TabSelect'])gBrowser.tabContainer.addEventListener(name,stop,opts);
     window.addEventListener('unload',stop,opts);
     strip.style.top='40%';close();
   });
   add('p',box,'↕ · Esc');
 }
 async function rest(){
   const pause=add('dialog',document.documentElement);pause.id='rv-break';
   const resume=add('button',pause,w[13]);
   const actors=[];
   for(const tab of gBrowser.tabs){
     const b=tab.linkedBrowser;
     if(!tab.linkedPanel||!b?.browsingContext||!cleanURL(b.currentURI.spec))continue;
     try{
       const a=b.browsingContext.currentWindowGlobal.getActor('RosavioPlus');
       a.sendAsyncMessage('RosavioPlus:Break');actors.push(a);
     }catch{}
   }
   pause.onclose=()=>{for(const a of actors)try{a.sendAsyncMessage('RosavioPlus:Resume')}catch{}pause.remove()};
   resume.onclick=()=>pause.close();close();pause.showModal();
 }
 async function tidy(box){
   undoControl(box);
   const candidates=[],seen=new Set(),now=Date.now();
   const tabs=rows().sort((a,b)=>Number(b.tab.selected)-Number(a.tab.selected)||b.tab.lastAccessed-a.tab.lastAccessed);
   async function safe(r){
     const b=r.tab.linkedBrowser;
     if(!valid(r)||r.tab.selected||b.hasBeforeUnload||b.webProgress.isLoadingDocument)return false;
     try{return await b.browsingContext.currentWindowGlobal.getActor('RosavioPlus').sendQuery('RosavioPlus:Idle')===true}catch{return false}
   }
   for(const r of tabs){
     const dup=seen.has(r.url.href);seen.add(r.url.href);
     if(!dup&&!(now-r.tab.lastAccessed>=86400000))continue;
     if(!await safe(r))continue;
     const label=add('label',box),check=add('input',label);check.type='checkbox';
     add('bdi',label,(dup?w[14]:w[15]+' · 24 h')+' · '+r.tab.label+' · '+r.url.hostname);
     candidates.push({r,check,dup});
   }
   if(!candidates.length){add('p',box,t[8]);return}
   const apply=action(box,w[16],async()=>{
     apply.disabled=true;
     const token=Services.uuid.generateUUID().toString();
     let remaining=Services.prefs.getIntPref("browser.sessionstore.max_tabs_undo",25);
     for(const {r,check,dup} of candidates){
       if(remaining<=0){status.textContent=t[12];break}
       if(!box.isConnected||!check.checked||!await safe(r)||!valid(r)||r.tab.selected)continue;
       if(dup?!rows().some(x=>x.tab!==r.tab&&x.url.href===r.url.href):Date.now()-r.tab.lastAccessed<86400000)continue;
       if(!box.isConnected||!dialog.open)break;
       store().setCustomTabValue(r.tab,batchKey,token);
       gBrowser.removeTab(r.tab);
       if(r.tab.closing||!r.tab.isConnected){
         window.RosavioCleanupToken=token;
         remaining--;
       }else store().deleteCustomTabValue(r.tab,batchKey);
     }
     if(box.isConnected)await tidy(show(5));
   });
 }
 function themes(box){
   add('p',box,w[22]);
   const choices=[];
   const labels=window.rvOrbitWords;
   if(labels){
     const all=action(box,labels[0],()=>{
       const available=choices.filter(x=>valid(x.r));
       const select=available.some(x=>!x.check.checked);
       for(const item of choices)item.check.checked=select&&available.includes(item);
       all.textContent=labels[select?1:0];
     });
     all.id='rv-topic-select';
     box.addEventListener('change',()=>{all.textContent=labels[choices.every(x=>x.check.checked)?1:0]});
   }
   for(const r of rows().slice(0,20)){
     const name=r.tab.label?.trim().slice(0,120);
     if(!name||/^https?:/i.test(name))continue;
     const label=add('label',box),check=add('input',label);check.type='checkbox';
     add('bdi',label,name);choices.push({r,check,name});
   }
   const run=action(box,w[20],async()=>{
     const list=choices.filter(x=>x.check.checked&&valid(x.r));
     if(list.length<2||run.disabled)throw Error();
     run.disabled=true;out.textContent='…';
     const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),600000);
     const observer=new MutationObserver(()=>{if(!box.isConnected)abort.abort()});
     observer.observe(body,{childList:true});
     try{
       const answer=await window.rvLocalTopics(list.map(x=>x.name),abort.signal);
       if(!box.isConnected||abort.signal.aborted)return;
       const groups=readTopics(answer,list.length);
       out.replaceChildren();
       if(!groups.length)add('p',out,t[8]);
       for(const {name,ids} of groups){
         const members=ids.map(i=>list[i]);
         const view=add('details',out);view.open=true;add('summary',view,name);
         const title=add('input',view);title.value=name;title.maxLength=60;title.dir='auto';
         title.setAttribute('aria-label',blueText?.[5]||w[21]);
         for(const item of members)add('p',view,item.name);
         action(view,w[21],()=>{
           if(!members.every(x=>valid(x.r)&&x.check.checked&&x.r.tab.label.trim().slice(0,120)===x.name))throw Error();
           const label=title.value.trim();if(!label||label.length>60)throw Error();
           gBrowser.addTabGroup(members.map(x=>x.r.tab),{label});view.remove();
         });
       }
     }catch(e){out.textContent=t[12]}finally{run.disabled=false;clearTimeout(timer);observer.disconnect()}
   });
   run.disabled=choices.length<2;
   const out=add('section',box);
 }
 async function report(box){
   add('p',box,w[19]+' · UTC');
   const db=Cc['@mozilla.org/tracking-db-service;1'].getService(Ci.nsITrackingDBService);
   const today=new Date().toISOString().slice(0,10),start=Date.parse(today)-6*86400000;
   const previous=start-7*86400000;
   const data=await db.getEventsByDateRange(previous,Date.now());
   const counts=new Map();
   for(const result of data){
     const key=String(result.getResultByName('timestamp')).slice(0,10);
     const count=Number(result.getResultByName('count'));
     if(Number.isSafeInteger(count)&&count>=0)counts.set(key,(counts.get(key)||0)+count);
   }
   const format=n=>new Intl.NumberFormat(locale).format(n);
   add('h3',box,w[17]+' · '+format(counts.get(today)||0));
   const total=from=>Array.from({length:7},(_,i)=>
     counts.get(new Date(from+i*86400000).toISOString().slice(0,10))||0).reduce((a,b)=>a+b,0);
   const current=total(start),before=total(previous);
   const radar=add('details',box);radar.id='rv-radar';
   add('summary',radar,w[8]+' · '+w[18]);
   for(const [key,value] of [[w[17],counts.get(today)||0],[w[18],current],[care[1],before]]){
     const label=add('label',radar,key+' · '+format(value));
     const bar=add('meter',label);bar.max=Math.max(current,before,1);bar.value=value;
     bar.style.cssText='display:block;width:100%;height:1.2em';
   }
   const weekly=add('h3',box,w[18]+' · '+format(current));
   const share=current?(counts.get(today)||0)/current:0;
   const ring=add('span',weekly,current?new Intl.NumberFormat(locale,{style:'percent'}).format(share):'—');
   ring.className='rv-week-ring';
   ring.style.setProperty('--today-share',share*100+'%');
   ring.title=w[17]+' / '+w[18]+' · '+ring.textContent;
   ring.setAttribute('aria-label',ring.title);
   const badge=add('span',weekly);
   badge.className='rv-protection-emblem';
   badge.setAttribute('aria-hidden','true');
   weekly.prepend(badge,ring);
   const trend=add('div',box);
   trend.className='rv-seven-days';
   trend.setAttribute('aria-hidden','true');
   const range=add('p',box,care[1]+' · '+format(before)+' · Δ '+
     new Intl.NumberFormat(locale,{signDisplay:'exceptZero'}).format(current-before));
   range.className='rv-week-delta';
   for(let i=0;i<7;i++){
     const date=new Date(start+i*86400000),val=counts.get(date.toISOString().slice(0,10))||0;
     const point=add('span',trend);
     point.style.height=(val?Math.max(4,100*val/Math.max(1,...counts.values())):0)+'%';
     point.title=date.toLocaleDateString(locale,{timeZone:'UTC'})+' · '+format(val);
     const row=add('div',box);add('span',row,date.toLocaleDateString(locale,{timeZone:'UTC'})+' · '+format(val));
     const bar=add('progress',row);bar.max=Math.max(...counts.values(),1);bar.value=val;bar.setAttribute('aria-label',w[18]+' '+val);
     const past=counts.get(new Date(previous+i*86400000).toISOString().slice(0,10))||0;
     const caption=(blueText?.[6]||care[1])+' · '+format(past);
     add('small',row,caption);
     const prior=add('progress',row);prior.className='rv-prior';prior.max=bar.max;prior.value=past;
     prior.setAttribute('aria-label',caption);
   }
 }
 const tools=[beside,picture,focusLine,rest,tidy,themes,()=>timeline(),report];
 tools.forEach((fn,i)=>action(menu,w[i+1],()=>fn(i===3||i===6?null:show(i+1))));
 fiveTools(menu,action);
}
