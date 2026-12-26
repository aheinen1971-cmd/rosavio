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
 ok=false;await ids.get("refresh").onclick();
 assert.equal(ids.get("windows").children[1].textContent,"—");
});
