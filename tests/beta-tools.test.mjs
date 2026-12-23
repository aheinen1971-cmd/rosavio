// SPDX-License-Identifier: MPL-2.0
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import * as engine from "../scripts/rosavio-pages/RosavioActionEngine.sys.mjs";
import { clean, web, canSleep, watcher, repository } from "../beta/control/RosavioTools.sys.mjs";

const fresh = () => ({version:1,rev:0,basket:[],spaces:[],macros:[]});
test("deny unsafe targets in collections, including damaged profiles", () => {
  for (const value of ["chrome://browser/","file:///tmp/x","javascript:alert(1)","https://u:p@a.test/",
    "data:image/svg+xml,test","https://a.test/\n","https://a.test/"+"a".repeat(2048)]) {
    assert.throws(() => web(value));
    assert.throws(() => clean({...fresh(),basket:[{kind:"image",value}]},engine));
    assert.throws(() => clean({...fresh(),spaces:[{name:"A",urls:[value]}]},engine));
  }
  assert.equal(web("https://example.org"),"https://example.org/");
  assert.throws(() => clean({...fresh(),spaces:[{name:"A",urls:Array(21).fill("https://a.org")}]},engine));
  assert.throws(() => clean({...fresh(),basket:Array(101).fill({kind:"text",value:"abc"})},engine));
});
test("recording rejects scripts, hidden parameters and advanced actions", () => {
  const withStep = step => clean({...fresh(),macros:[{name:"A",steps:[step]}]},engine);
  for (const action of ["timer","reader","search","js","eval","delete","qr"]) {
    assert.throws(() => withStep({action}));
  }
  assert.throws(() => withStep({action:"home",script:"foo"}));
  assert.equal(withStep({action:"notes"}).macros[0].name,"A");
});
test("serialized atomic writes reject stale revisions, closed views and oversized reads", async () => {
  let data;
  const io = {exists:async()=>!!data, readJSON:async()=>data, stat:async()=>({size:70}),
    writeJSON:async(file,value,opts)=>{assert.equal(opts.tmpPath,file+".tmp");
      assert.equal(opts.mode,"overwrite","IOUtils WriteMode is a string enum, not file permissions");
      data=value;}};
  const store = repository(io,"tools.json",engine);
  const old = await store.read();
  const results = await Promise.allSettled([store.save(old,()=>true),store.save(old,()=>true)]);
  assert.deepEqual(results.map(r=>r.status),["fulfilled","rejected"]);
  assert.equal(data.rev,1);
  await assert.rejects(store.save(data,()=>false));
  io.stat = async()=>({size:2000000});
  await assert.rejects(store.read());
});
test("sleep excludes selected, watched, busy, pending and media tabs", () => {
  const tab = {linkedBrowser:{},hasAttribute:()=>false};
  assert.ok(canSleep(tab,{},null));
  assert.ok(!canSleep(tab,tab,null));
  assert.ok(!canSleep(tab,{},tab));
  for (const key of ["selected","pinned","closing","multiselected","splitView"]) {
    assert.ok(!canSleep({...tab,[key]:true},{},null));
  }
  for (const name of ["busy","soundplaying","sharing","pending","pictureinpicture","muted"]) {
    assert.ok(!canSleep({...tab,hasAttribute:k=>k===name},{},null));
  }
});
function setup() {
  let tick, close, digest = "a".repeat(64), notifications = 0;
  const global = {getActor(name){assert.equal(name,"RosavioWatch");return {sendQuery:async()=>digest};}};
  const browser = {currentURI:{spec:"https://page.test/"},browsingContext:{currentWindowGlobal:global}};
  const tab = {linkedBrowser:browser,hasAttribute:()=>false};
  const win = {gBrowser:{selectedTab:tab,tabContainer:{
    addEventListener:(name,fn)=>{close=fn;},removeEventListener:()=>{close=null;}}},
    setTimeout(fn,ms){assert.equal(ms,60000); tick=fn;},clearTimeout(){tick=null;}};
  const watch = watcher(win,()=>true,()=>notifications++);
  return {watch,browser,tab,change:next=>{digest=next;},tick:()=>tick(),close:()=>close({target:tab}),
    notifications:()=>notifications,off:()=>!tick && !close && !watch.current};
}
test("a single opt-in watch reports only actual changes and stops on a new address", async () => {
  const h=setup();
  assert.ok(h.off());
  await h.watch.start(h.tab);
  await h.tick();
  h.change(null);
  await h.tick();
  assert.equal(h.notifications(),0);
  h.change("c".repeat(64));
  await h.tick();
  await h.tick();
  assert.equal(h.notifications(),1);
  h.browser.currentURI.spec = "https://page.test/other";
  await h.tick();
  assert.ok(h.off());
  h.browser.currentURI.spec = "http://page.test/";
  assert.throws(()=>h.watch.start(h.tab));
});
test("late replies cannot signal or restart a closed watch", async () => {
  const h=setup();
  await h.watch.start(h.tab);
  let done;
  h.change(new Promise(resolve=>{done=resolve;}));
  const pending=h.tick();
  h.close();
  done("d".repeat(64));
  await pending;
  assert.ok(h.off());
  assert.equal(h.notifications(),0);
});
test("private windows and synthetic commands never import tools", async () => {
  const code = readFileSync(new URL("../beta/control/rosavio-tools-loader.js",import.meta.url),"utf8");
  for (const priv of [true,false]) {
    let calls=0,load;
    const cmd={setAttribute(){},removeAttribute(){},addEventListener(_,fn){this.fn=fn;}};
    const button={...cmd};
    const context={window:{addEventListener(_,fn){load=fn;}},document:{getElementById:()=>cmd},
      Services:{locale:{appLocaleAsBCP47:"de"}},PrivateBrowsingUtils:{isWindowPrivate:()=>priv},
      ChromeUtils:{importESModule(){calls++;return {createTools:()=>({open(){}})};}},
      PanelUI:{ensureReady:async()=>{},mainView:{querySelector:()=>button}}};
    vm.runInNewContext(code,context);
    await load();
    cmd.fn({isTrusted:false,currentTarget:cmd,target:cmd});
    assert.equal(calls,0);
    cmd.fn({isTrusted:true,currentTarget:cmd,target:cmd});
    assert.equal(calls,priv?0:3);
  }
});
