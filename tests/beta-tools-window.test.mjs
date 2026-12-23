// SPDX-License-Identifier: MPL-2.0
// Test chrome handlers without access to the user's real profile, tabs or network.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { Control } from "../beta/control/RosavioControl.sys.mjs";
const read = f => readFileSync(new URL("../"+f,import.meta.url),"utf8");
const engine = vm.runInNewContext(read("scripts/rosavio-pages/RosavioActionEngine.sys.mjs")
  .replace("export const Control = null;", "").replaceAll("export ", "") +
  "\n({Control,cleanAction,executeAction})",{Control, URL});
const pause = () => new Promise(resolve=>setImmediate(resolve));

class Element {
  constructor(tag) {
    Object.assign(this,{tag,children:[],events:{},value:"",textContent:"",isConnected:true});
  }
  addEventListener(name,fn){ this.events[name]=fn; }
  setAttribute(name,val){ this[name]=val; }
  append(child){ this.children.push(child); child.parent=this; }
  remove(){ this.parent.children=this.parent.children.filter(c=>c!==this); this.isConnected=false; }
  replaceChildren(){ for(const c of this.children)c.isConnected=false; this.children=[]; }
  all(){return [this,...this.children.flatMap(n=>n.all())];}
  querySelector(sel){assert.equal(sel,'[aria-pressed="true"]');return this.all().find(n=>n["aria-pressed"]==="true");}
  get childElementCount(){return this.children.length;}
  showModal(){this.open=true;}
  close(){this.open=false;this.events.close();}
  focus(){}
}

function setup() {
  const calls = [], files = new Map(), timers = new Set(), body = new Element("body");
  const tab = (address,id=2) => ({
    label:address,hasAttribute:()=>false, linkedBrowser:{currentURI:{spec:address,scheme:"https"},
      browsingContext:{originAttributes:{userContextId:id},currentWindowGlobal:{
        getActor:()=>({sendQuery:async()=>"d".repeat(64)})}}}
  });
  const tabs = [tab("https://a.test/"),tab("https://b.test/"),tab("https://other.test/",8),tab("about:blank")];
  const gb = {tabs,selectedTab:tabs[0], selectedBrowser:tabs[0].linkedBrowser,
    tabContainer:new EventTarget(), discardBrowser(t) {calls.push("sleep:"+t.label); t.hasAttribute=k=>k==="pending";return true;}};
  const win = {document:{body,createElementNS:(_,tag)=>new Element(tag)},gBrowser:gb,
    openTrustedLinkIn:url=>calls.push(url),openWebLinkIn:(url,where,opt)=>calls.push(opt.userContextId+":"+url),
    addEventListener(){},setTimeout(fn){timers.add(fn);return fn;},clearTimeout(fn){timers.delete(fn);}};
  const IOUtils = {exists:async f=>files.has(f),readJSON:async f=>files.get(f),stat:async()=>({size:100}),
    writeJSON:async(f,d)=>{files.set(f,d);}};
  const toggles = {};
  const prefs = {addObserver(_,fn){this.observer=fn;},removeObserver(){},
    getBoolPref:(k,d)=>toggles[k]??d,setBoolPref(k,v){toggles[k]=v;this.observer();}};
  const create = vm.runInNewContext(read("beta/control/RosavioTools.sys.mjs").replaceAll("export ","")+
    "\ncreateTools",{IOUtils,PathUtils:{profileDir:"fake",join:(a,b)=>a+"/"+b},URL,TextEncoder});
  const ui = create(win,true,{engine,blocked:()=>false,prefs,prompt:{confirm:()=>true},
    actions:{layout:async()=>({slots:[{icon:"★",name:"Morgen",site:""},{name:"No",site:"https://other.test"}],revision:4}),
      run:async(_,i,sel,rev)=>calls.push("slot:"+i+":"+rev)}});
  const open = async()=>{ui.open();await pause();};
  const find = (tag,text) => body.all().find(n=>n.tag===tag && (text===undefined || n.textContent===text));
  const click = async(text, trusted=true) => {
    const b = find("button",text);
    assert.ok(b, "missing button "+text+" "+body.all().map(n=>n.textContent).filter(Boolean).join(" / "));
    await b.events.click({isTrusted:trusted});
    await pause();
  };
  return {gb,calls,files,open,click,find,timers,body};
}

test("all six panels, command filtering, local storage, per-container restoration and opt-out",async()=>{
  const {calls,files,open,click,find,timers,body}=setup();
  await open();
  assert.ok(!find("button","undefined  No"));
  await click("★  Morgen",false);
  assert.deepEqual(calls,[]);
  const q = find("input");
  q.value="morgen"; q.events.input();
  assert.ok(!find("button","Notizen"));
  await click("★  Morgen");
  await open();
  await click("Rosenkorb"); await click("Aktuelle Seite"); await click("+ Link");
  assert.ok(find("span","https://a.test/"));
  find("textarea").value="<b>nur Text</b>";await click("+ Text");
  assert.ok(find("span","<b>nur Text</b>"));
  find("textarea").value="https://pic.test/x.png";await click("+ Bildlink");
  assert.equal(files.get("fake/rosavio-tools-2.json").basket.length,3);
  await click("Arbeitsbereiche");
  find("input").value="Recherche";
  await click("Tabs speichern (2)");await click("Öffnen (2)");
  await open();await click("Tab-Schlafmodus");await click("Schlafen legen");
  assert.ok(find("footer","Keine geeigneten Hintergrundtabs."));
  await click("Makro-Rekorder");await click("Aufnahme starten");
  find("input").value="Morgen";find("input").events.input();
  await click("Startseite");await click("Befehlszentrale");await click("Notizen");
  await open();await click("Zur Aufnahme");await click("Aufnahme speichern");
  await click("Abspielen");
  await open();await click("Webseiten-Wächter");
  assert.equal(timers.size,0);
  await click("Diesen Tab beobachten");assert.equal(timers.size,1);
  await click("Überwachung beenden");assert.equal(timers.size,0);
  await click("Diesen Tab beobachten");await click("Einstellungen");
  for (let i=0;i<6;i++)await click("An");
  assert.equal(timers.size,0);
  assert.equal(find("nav").children.length,1);
  await click("Schließen");
  assert.equal(body.childElementCount,0);
  assert.deepEqual(calls,["slot:0:4","2:https://a.test/","2:https://b.test/",
    "sleep:https://b.test/","about:rosavio-notes","about:rosavio-home","about:rosavio-notes"]);
});
test("stale dialog cannot operate on another tab, close still works",async()=>{
  const h=setup();
  await h.open();h.gb.selectedBrowser=h.gb.tabs[1].linkedBrowser;
  await h.click("Notizen");assert.deepEqual(h.calls,[]);
  await h.click("Schließen");assert.equal(h.body.childElementCount,0);
});
test("content actor returns only a fingerprint for a top-level HTTPS document",async()=>{
  const Actor = vm.runInNewContext(read("beta/control/RosavioWatchChild.sys.mjs").replace("export ","")+
    "\nRosavioWatchChild",{JSWindowActorChild:class {},TextEncoder,crypto});
  const actor = new Actor();
  const values = ["one","sensitive"];
  actor.document = {body:{},contentType:"text/html",readyState:"complete",documentURI:"https://a.test/",
    createTreeWalker() {let i=0;return {nextNode(){if(i>=values.length)return null;
      const pos=i++;return {nodeType:3,data:values[pos],parentElement:{closest:()=>pos===1}};}};}};
  // No page-world crypto object should be accessed.
  actor.browsingContext={parent:null};
  const hash=()=>actor.receiveMessage({name:"Watch:Digest"});
  const old=await hash();assert.match(old,/^[a-f0-9]{64}$/);
  values[1]="different user value";assert.equal(await hash(),old);
  values[0]="two";assert.notEqual(await hash(),old);
  actor.browsingContext.parent={};assert.equal(await hash(),null);
});
