// SPDX-License-Identifier: MPL-2.0
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const load=file=>fs.readFileSync(path.join(__dirname,"../stable/control/status",file),"utf8");
const {locales}=require("../scripts/requested-languages.json");
const notes=require("../scripts/rosavio-pages/edition.json").notes;
for(const language of locales)test("Stable status, uBlock, notes and unavailable data "+language,async()=>{
 const ids=new Map(), listeners=new Map();
 function element(){
  return {dataset:{},addEventListener(){},setAttribute(){},querySelector:element,querySelectorAll:()=>[element(),element(),element()],
   replaceChildren(...list){this.children=list},append(...list){this.children=(this.children||[]).concat(list)}};
 }
 const html=load("index.html");
 for(const m of html.matchAll(/ id="([^"]+)"/g))ids.set(m[1],element());
 const document={documentElement:element(),body:element(),createElement:element,getElementById:id=>ids.get(id),
  addEventListener:(name,fn)=>listeners.set(name,fn),dispatchEvent:e=>listeners.get(e.type)?.()};
 const rows=["Windows","Linux","Flatpak","DEB"].map(label=>({label,state:"green",available:{version:"162.0.2"},progress:{percent:100}}));
 let ok=true;
 const context=vm.createContext({document,location:{protocol:"about:",search:""},navigator:{language},URLSearchParams,Event,AbortSignal,setInterval(){},
  fetch:async(url,options)=>({ok:ok&&url.endsWith("/rosavio-status-data/status.json")&&options.credentials==="omit",
   json:async()=>({rows,checkedAt:new Date().toISOString(),downloadHistory:[]})})});
 for(const [,file] of html.matchAll(/src="chrome:\/\/browser\/content\/rvhub-([^"]+\.js)"/g))vm.runInContext(load(file),context);
 ids.get("local").dataset.info=JSON.stringify({locale:language,build:"20261226100000",version:"162.0.2",active:true,ubo:"1.78.2"});
 listeners.get("BetaStatusReady")();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(document.documentElement.lang.split("-")[0],language.split("-")[0]);
 assert.equal(document.documentElement.dir,["he","ar"].includes(language)?"rtl":"ltr");
 assert.ok(ids.get("heading").textContent);
 assert.equal(ids.get("filters").hidden,false);
 for(const {label} of rows)assert.equal(ids.get(label.toLowerCase()).children[3].value,100);
 assert.ok(notes[language][0].includes("uBlock Origin")&&notes[language][1].includes("32"));
 // Keep package progress separate from the published release.
 const sha='a'.repeat(40);
 const steps=names=>names.map((name,i)=>({name,status:i<2?'completed':i===2?'in_progress':'pending',conclusion:i<2?'success':null}));
 const jobs=['windows','linux-flatpak'].map(name=>({name,run_id:42,run_attempt:1,head_sha:sha,status:'in_progress',
  steps:steps(name==='windows'?['Verify the internal pages','Look for a compatible','Build or verify the pinned Windows','Verify Windows qualification','Retain candidate and reports']:
    ['Verify queue consent','Validate reusable packages','Build and test Linux candidate','Verify signed Linux update','Verify isolated signed Flatpak','Check isolated DEB'])}));
 const original=context.fetch;
 context.fetch=async(url,options)=>{
   assert.equal(options.credentials,'omit');
   assert.equal(options.referrerPolicy,'no-referrer');
   if(url.endsWith('status.json'))return original(url,options);
   return {ok:true,json:async()=>url.endsWith('rosavio-approved.json')?{run:42,sha,publish:true}:{total_count:2,jobs}};
 };
 const frames=new Map();let seq=0;
 Object.assign(context,{performance:{now:()=>0},requestAnimationFrame:fn=>{frames.set(++seq,fn);return seq},
  cancelAnimationFrame:id=>frames.delete(id),matchMedia:()=>({matches:false})});
 const update=ids.get('refresh').onclick;
 await update();
 const win=ids.get('windows');
 assert.equal(win.dataset.phase,'running');
 assert.equal(win.children[3].value,0);
 for(const fn of [...frames.values()])fn(200);
 assert.ok(win.children[3].value>0&&win.children[3].value<40);
 for(const fn of [...frames.values()])fn(700);
 assert.deepEqual(['windows','linux','flatpak','deb'].map(id=>ids.get(id).children[3].value),[40,50,0,0]);
 for(const id of ['windows','linux','flatpak','deb']){
   const list=ids.get(id).children[4].children[1].children;
   assert.ok(list.every(n=>!n.textContent.includes('undefined')));
   if(id==='linux'||id==='windows')assert.doesNotMatch(list[0].textContent,/Flatpak/i);
 }
 context.matchMedia=()=>({matches:true});
 Object.assign(jobs[0].steps[2],{status:'completed',conclusion:'success'});
 await update();assert.equal(win.children[3].value,60);
 Object.assign(jobs[0].steps[3],{status:'completed',conclusion:'failure'});
 await update();assert.equal(win.dataset.phase,'failed');
 jobs[0].head_sha='b'.repeat(40);
 await update();assert.equal(win.dataset.phase,undefined);
 context.fetch=original;
 ok=false;await ids.get("refresh").onclick();
 assert.equal(ids.get("windows").children[1].textContent,"—");
});
