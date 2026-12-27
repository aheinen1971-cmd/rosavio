// SPDX-License-Identifier: MPL-2.0
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { Control } from "../beta/control/RosavioControl.sys.mjs";
import * as standard from "../scripts/rosavio-pages/RosavioActionEngine.sys.mjs";

const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const engine = vm.runInNewContext(read("scripts/rosavio-pages/RosavioActionEngine.sys.mjs")
  .replace("export const Control = null;", "").replaceAll("export ", "") +
  "\n({SLOTS,cleanAction,cleanState,executeAction})", {Control, URL});
const legacy = () => ({version:1, revision:17, slots:Array(8).fill(null)});
const item = (action = "notes") => ({name:"Morgen", steps:[{action}]});
function sample() {
  const data = legacy();
  data.slots[2] = item();
  return engine.cleanState(data);
}

test("eight old shortcuts retain their positions, no auto-enrolment or change to standard edition", () => {
  const data = sample();
  assert.equal(standard.SLOTS, 8);
  assert.throws(() => standard.cleanState(data));
  assert.equal(engine.SLOTS,32);
  assert.equal(data.revision,17);
  assert.equal(data.slots.length,32);
  assert.equal(data.slots[2].name,"Morgen");
  assert.deepEqual(data.slots[2].options,{site:"", icon:"★", gesture:"", toolbar:false, menu:false});
  assert.equal(data.slots.filter(Boolean).length,1);
  assert.deepEqual(engine.cleanState(data),data);
  const old = legacy();
  old.slots[3] = item("search");
  assert.throws(() => engine.cleanState(old));
});

test("reject arbitrary code, unknown fields, excessive macros, untrusted engines and duplicate gestures", () => {
  for (const change of [
    (s,x) => x.steps.push({action:"exec"}), (s,x) => x.options.command = "test",
    (s,x) => x.steps = [{action:"openTab", url:"javascript:void(0)"}],
    (s,x) => x.steps = [{action:"timer"}, {action:"home"}],
    (s,x) => x.steps = Array(13).fill({action:"notes"}),
    (s,x) => x.options.icon = "<img>", (s,x) => x.options.gesture = "swipe",
    (s,x) => { x.options.gesture="up"; s.slots[31]=x; },
    s => s.settings.engines = ["Bing","Bing"], s => s.settings.engines = ["Google","__proto__"],
    s => s.settings.interval = 0, s => s.settings.compact = "true", s => s.slots.length = 5,
    s => s.version = 3, s => s.settings.foo = true,
  ]) {
    const s = sample();
    change(s,s.slots[2]);
    assert.throws(() => engine.cleanState(s));
  }
  const s = sample();
  s.slots[2].steps = [...Array(11).fill({action:"notes"}),{action:"search"}];
  assert.equal(engine.cleanState(s).slots[2].steps.length,12);
});

test("origin rules include port, reject credentials, lookalikes, subdomains and paths", async () => {
  const s = sample(), x = s.slots[2];
  for (const site of ["http://example.org","https://u@a.org","https://a.org/a","https://a.org?b","*"]) {
    x.options.site = site;
    assert.throws(() => engine.cleanState(s));
  }
  x.options.site = "https://Example.org:8443/";
  const action = engine.cleanState(s).slots[2];
  const site = action.options.site;
  assert.equal(site, "https://example.org:8443");
  assert.ok(Control.matches(site,site+"/page"));
  for (const url of ["https://example.org", "https://a.example.org:8443", "https://example.org.evil.test:8443",
    "blob:"+site+"/foo", "https://user@example.org:8443"]) assert.equal(Control.matches(site,url),false);
  let ran = 0;
  const global = {};
  const b = {currentURI:{spec:"https://example.org/"},browsingContext:{currentWindowGlobal:global,originAttributes:{}}};
  const win = {gBrowser:{selectedBrowser:b},openTrustedLinkIn(){ran++;}};
  await assert.rejects(engine.executeAction(action,win,b,global,s.settings));
  assert.equal(ran,0);
  b.currentURI.spec=site+"/page";
  await engine.executeAction(action,win,b,global,s.settings);
  assert.equal(ran,1);
});

function parentWithStorage(readJSON, writeJSON) {
  return vm.runInNewContext(read("scripts/rosavio-pages/RosavioActionsParent.sys.mjs")
    .replace(/^import .*;$/gm,"").replace("export class","class") + "\nRosavioActionsParent", {
    ...engine, Control, TextEncoder, JSWindowActorParent:class {},
    PrivateBrowsingUtils:{isWindowPrivate:w=>w.private}, Services:{obs:{notifyObservers(){}}},
    PathUtils:{join:()=>"actions"}, IOUtils:{exists:async()=>true,stat:async()=>({size:512}),
      readJSON, writeJSON}
  });
}

test("all windows share one read of the 32-slot layout without caching the macro steps", async () => {
  const full = sample();
  full.slots = Array.from({length:32}, (_, i) => ({
    ...full.slots[2], name:"Action " + i,
    steps:Array.from({length:12}, () => ({action:"openTab", url:"https://example.org/private/"}))
  }));
  let reads = 0;
  const Parent = parentWithStorage(async () => { reads++; return structuredClone(full); },
    () => assert.fail("reading should never write to the profile"));
  const windows = Array.from({length:10}, () => ({gBrowser:{}}));
  const results = await Promise.all(windows.map(async w => Promise.all([Parent.names(w), Parent.layout(w)])));
  assert.equal(reads, 1);
  for (const [names, layout] of results) {
    assert.equal(names[31], "Action 31");
    assert.equal(layout, results[0][1]);
    assert.ok(Object.isFrozen(layout.slots[31]));
    assert.doesNotMatch(JSON.stringify(layout), /steps|example\.org/);
  }
  assert.throws(() => Parent.layout({gBrowser:{}, private:true}));
});

test("preview does not write or run, stale layouts cannot execute reassigned macros", async () => {
  let disk = legacy(), writes = 0, calls = 0;
  const Parent = parentWithStorage(async()=>structuredClone(disk),
    async(_,next)=>{disk=structuredClone(next); writes++;});
  const actor = new Parent();
  actor.manager = {documentURI:{spec:"about:rosavio-control"}};
  const browser = {currentURI:{spec:"about:rosavio-control"}};
  const win = browser.documentGlobal = {gBrowser:{selectedBrowser:browser},openTrustedLinkIn(){calls++;},setTimeout:f=>f()};
  browser.browsingContext = actor.browsingContext = {currentWindowGlobal:actor.manager, embedderElement:browser, originAttributes:{}};
  const query = (name,data)=>actor.receiveMessage({name:"Actions:"+name,data});
  const data = await query("Preview",sample());
  assert.equal(writes,0);
  await assert.rejects(query("Run",data));
  await query("Save",data);
  assert.equal(writes,1);
  await Parent.run(win,2,"",17);
  assert.equal(calls,0);
  await Parent.run(win,2,"",18);
  assert.equal(calls,1);
  win.private=true;
  await assert.rejects(query("Preview",sample()));
  await assert.rejects(Parent.run(win,2));
  win.private=false;
  actor.manager.documentURI.spec="https://example.org";
  await assert.rejects(query("Save",sample()));
  assert.equal(writes,1);
});

function host({privateWindow=false, assigned=true}={}) {
  const calls = [], timers = new Map(), nodes = {};
  function node() {
    return {children:[],events:{}, setAttribute(k,v){this[k]=v;},toggleAttribute(){},
      addEventListener(k,f){this.events[k]=f;},removeEventListener(k){delete this.events[k];},
      append(...items){for(const x of items){this.children.push(x);x.parentNode=this;}},
      replaceChildren(){this.children=[];},get childElementCount(){return this.children.length;},
      hasAttribute(){return false;}};
  }
  const window = node(), document = {...node(),documentElement:node(),createXULElement:node,hasFocus:()=>true,
    getElementById:id=>nodes[id]??=node()};
  const browser = {currentURI:{scheme:"https",spec:"https://example.org/"},
    browsingContext:{currentWindowGlobal:{},originAttributes:{userContextId:7}}};
  const gBrowser = {selectedBrowser:browser,selectedTab:node(),tabContainer:node(),
    addProgressListener(p){this.progress=p;},removeProgressListener(){this.progress=null;}};
  const layout = {revision:42,compact:false,accent:"blue",slots:assigned ?
    [{toolbar:true, menu:true, name:"Test", icon:"★", site:"https://example.org", gesture:"right"}] : []};
  const actions = {layout:async()=>layout,run:async(_, ...args)=>calls.push(args)};
  const prompt = {confirm:()=>true,prompt:()=>true};
  const context = {window,document,gBrowser,URL,PrivateBrowsingUtils:{isWindowPrivate:()=>privateWindow},
    gContextMenu:{browser,isTextSelected:true,selectionInfo:{fullText:"Tee & Eis"}},
    ChromeUtils:{importESModule:()=>({Control,RosavioActionsParent:actions})},
    Services:{locale:{appLocaleAsBCP47:"de"},obs:{addObserver(){},removeObserver(){}},prompt},
    openWebLinkIn:(...args)=>calls.push(args), setTimeout:(f,n)=>{timers.set(f,n);return f;},
    clearTimeout:f=>timers.delete(f)};
  const words=Object.fromEntries(read("beta/control/center.txt").trim().split(/\r?\n/).map(line=>{
    const [locale,...labels]=line.split("|");
    return [locale,labels];
  }));
  vm.runInNewContext(read("beta/control/rosavio-control-host.js").replace("null /*CENTER*/",JSON.stringify(words)),context);
  return {window,document,browser,gBrowser,nodes,calls,timers,prompt,layout,load:window.events.load,
    prepare:window.RosavioControlHost.prepare};
}

test("private windows install nothing, default configuration has no gesture, progress or timer work", async () => {
  for (const privateWindow of [false,true]) {
    const h=host({privateWindow,assigned:false});
    await h.load();
    if(privateWindow) assert.deepEqual(h.nodes,{});
    assert.equal(h.window.events.mousedown,undefined);
    assert.ok(!h.gBrowser.progress);
    assert.equal(h.timers.size,0);
  }
});

test("trusted gesture and menu dispatch use the displayed revision, ignore diagonal drags and changed tabs", async () => {
  const h=host();
  await h.load();
  const bar=h.nodes["navigator-toolbox"].children[0];
  const button=bar.children[1].children[0];
  button.events.command({target:button,isTrusted:false});
  assert.equal(h.calls.length,0);
  button.events.command({target:button,isTrusted:true});
  const menu=h.nodes.contentAreaContextMenu;
  menu.events.popupshowing({target:menu});
  const entry=menu.children[0].children[0].children[0];
  entry.events.command({target:entry,isTrusted:true});
  const e={target:h.browser,isTrusted:true,altKey:true,button:2,screenX:10,screenY:10,timeStamp:50,preventDefault(){}};
  for (const [screenX,screenY] of [[110,10],[40,10],[110,105]]) {
    h.window.events.mousedown(e);
    h.window.events.mouseup({...e,screenX,screenY});
  }
  h.window.events.mousedown(e);
  h.browser.browsingContext.currentWindowGlobal={};
  h.window.events.mouseup({...e,screenX:110});
  assert.deepEqual(h.calls,[[0,"",42],[0,"Tee & Eis",42],[0,"",42]]);
  h.browser.currentURI.spec="https://sub.example.org/";
  h.gBrowser.progress.onLocationChange({isTopLevel:true});
  assert.equal(bar.hidden,true);
});

test("search needs confirmation, escapes input and preserves containers, cancellation has no side effects", async () => {
  const h=host();
  await h.load();
  const s=sample();
  const x=s.slots[2];
  x.steps=[{action:"notes"},{action:"search"}];
  h.prompt.prompt=()=>false;
  await engine.executeAction(x,{...h.window,gBrowser:h.gBrowser},h.browser,
    h.browser.browsingContext.currentWindowGlobal,s.settings);
  assert.equal(h.calls.length,0);
  h.prompt.prompt=()=>true;
  h.prepare("search",h.browser,s.settings,"Tee & Eis")();
  assert.equal(h.calls.length,2);
  assert.deepEqual(h.calls.map(([url,,o])=>[url.endsWith("Tee%20%26%20Eis"),o.userContextId,o.inBackground]),
    [[true,7,true],[true,7,false]]);
});

test("single opt-in reload timer skips inactive windows and stops at navigation or tab switch", async () => {
  const h=host({assigned:false});
  await h.load();
  const s=sample();
  h.prompt.confirm=()=>false;
  assert.equal(h.prepare("timer",h.browser,s.settings),null);
  h.prompt.confirm=()=>true;
  h.prepare("timer",h.browser,s.settings)();
  const [tick,ms]=[...h.timers][0];
  assert.equal(ms,300000);
  h.document.hasFocus=()=>false;
  tick();
  assert.equal(h.calls.length,0);
  h.document.hasFocus=()=>true;
  tick();
  assert.equal(h.calls[0][1],"current");
  h.browser.currentURI.spec+="different";
  h.gBrowser.progress.onLocationChange({isTopLevel:true});
  assert.equal(h.timers.size,0);
  h.prepare("timer",h.browser,s.settings)();
  h.gBrowser.selectedBrowser={currentURI:{spec:"about:blank"}};
  h.gBrowser.tabContainer.events.TabSelect();
  assert.equal(h.timers.size,0);
});

test("a full profile round-trips and the last slot runs all twelve steps in order", async () => {
  const full = sample();
  full.slots = Array.from({length:32}, (_, i) => ({
    name:"Test " + (i + 1),
    options:{...full.slots[2].options},
    steps:Array.from({length:12}, (_, step) => ({
      action:"openTab", url:"https://example.org/" + (i + 1) + "/" + step
    }))
  }));
  const restored = engine.cleanState(JSON.parse(JSON.stringify(full)));
  const global = {};
  const b = {currentURI:{spec:"https://example.org/"},
    browsingContext:{currentWindowGlobal:global,originAttributes:{userContextId:4}}};
  const calls = [];
  const win = {gBrowser:{selectedBrowser:b}, openWebLinkIn(url, where, opts) {
    calls.push([url, where, opts.userContextId, opts.inBackground]);
  }};
  await engine.executeAction(restored.slots[31], win, b, global, restored.settings);
  assert.deepEqual(calls, Array.from({length:12}, (_, i) => [
    "https://example.org/32/" + i, "tab", 4, i !== 11
  ]));
});
