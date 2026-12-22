import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import * as engine from "../scripts/rosavio-pages/RosavioActionEngine.sys.mjs";

const read = file => fs.readFileSync(new URL("../scripts/rosavio-pages/" + file, import.meta.url), "utf8");
const item = (...steps) => ({name:"Morgen", steps:steps.map(s => typeof s === "string" ? {action:s} : s)});
const web = (url = "https://example.org") => ({action:"openTab", url});
const empty = () => ({version:1, revision:0, slots:Array(8).fill(null)});

function fixture() {
  const calls = [];
  const page = {documentURI:{spec:"about:rosavio-actions"}};
  const source = {currentURI:{scheme:"https",spec:"https://example.org/"},isArticle:true};
  const win = {
    gBrowser:{selectedBrowser:source}, setTimeout:cb => cb(),
    openWebLinkIn:(...args) => calls.push(["web", ...args]),
    openTrustedLinkIn:(...args) => calls.push(["trusted", ...args]),
    FullZoom:{enlarge:b => calls.push(["+", b === source]), reduce:b => calls.push(["-", b === source])},
    RosavioTools:{execute:op => calls.push([op])}
  };
  source.documentGlobal = win;
  const context = source.browsingContext = {currentWindowGlobal:page,
    originAttributes:{userContextId:7},embedderElement:source};
  const disk = {state:null, writes:0, probes:0};
  const Parent = vm.runInNewContext(read("RosavioActionsParent.sys.mjs")
    .replace(/^import .*;$/gm,"").replace("export class","class") + "\nRosavioActionsParent", {
      ...engine, JSWindowActorParent:class {},
      PrivateBrowsingUtils:{isWindowPrivate:w => !!w.private},
      Services:{obs:{notifyObservers:(_, topic) => assert.equal(topic,"rosavio-actions-changed")}},
      PathUtils:{join:(...parts) => parts.join("/"),profileDir:"profile"},
      IOUtils:{
        exists:async () => { disk.probes++; return !!disk.state; }, stat:async () => ({size:JSON.stringify(disk.state).length}),
        readJSON:async () => structuredClone(disk.state),
        writeJSON:async (path, data, options) => {
          assert.equal(path,"profile/rosavio-actions.json");
          assert.equal(options.tmpPath, path+".tmp");
          assert.equal(options.backupFile, path+".bak");
          disk.state = structuredClone(data); disk.writes++;
        }
      }
    });
  const actor = new Parent();
  actor.manager = page;
  actor.browsingContext = context;
  const query = (op, data) => actor.receiveMessage({name:"Actions:"+op, data});
  return {calls,win,page,source,context,disk,Parent,query,
    run:action => engine.executeAction(action,win,source,page)};
}

test("only bounded, typed profile data is accepted", () => {
  const data = empty();
  data.slots[0] = item(web(), "notes");
  assert.equal(engine.cleanState(data).slots[0].steps[0].url, "https://example.org/");
  for (const bad of [{revision:-1},{version:2},{slots:Array(9).fill(null)},{path:"file"}]) {
    assert.throws(() => engine.cleanState({...data,...bad}));
  }
  for (const bad of [item(),item(...Array(7).fill("notes")),item("exec"),item("speak","home"),
    item("qr","reader"),item({...web(),script:"x"}),item({action:"home",url:"https://example.org"}),
    {...item("notes"), name:"\u202e"}, {...item("notes"), name:"  "}, {...item("notes"), name:"a".repeat(61)}]) {
    assert.throws(() => engine.cleanAction(bad));
  }
});

test("dangerous targets and credentials fail before the first side effect", async () => {
  const {run,calls} = fixture();
  for (const url of ["javascript:alert(1)", "data:text/html,test", "chrome://browser/", "about:config",
    "file:///tmp/test", "https://user:pass@example.org", "https://u@example.org",
    "https://a.org\nx", "https://a.org\\b", "https://a.org/"+"x".repeat(2048)]) {
    await assert.rejects(run(item("notes",web(url))));
  }
  assert.equal(calls.length,0);
});

test("web targets use web privileges, keep their container and focus only the final tab", async () => {
  const {run,calls} = fixture();
  await run(item(web(),"home","notes"));
  assert.deepEqual(calls, [
    ["web","https://example.org/","tab",{userContextId:7,inBackground:true}],
    ["trusted","about:rosavio-home","tab",{userContextId:7,inBackground:true}],
    ["trusted","about:rosavio-notes","tab",{userContextId:7,inBackground:false}]
  ]);
});

test("page operations preserve the original document and stop on tab change or navigation", async () => {
  const {run,win,context,calls} = fixture();
  await run(item(web(),"zoomIn","zoomOut","speak"));
  assert.equal(calls[0][3].inBackground,true);
  assert.deepEqual(calls.slice(1),[["+",true],["-",true],["speak"]]);
  win.FullZoom.enlarge = () => { context.currentWindowGlobal = {}; };
  await assert.rejects(run(item("zoomIn","speak")));
  assert.equal(calls.length,4);
  const second = fixture();
  second.win.gBrowser.selectedBrowser = {};
  await assert.rejects(second.run(item(web())));
  second.win.gBrowser.selectedBrowser = second.source;
  second.source.isArticle = false;
  await assert.rejects(second.run(item(web(),"reader")));
  second.source.currentURI.scheme = "about";
  await assert.rejects(second.run(item("qr")));
  assert.deepEqual(second.calls,[]);
});

test("IPC denies execution, private windows, embedded and stale documents", async () => {
  for (const change of [t => t.page.documentURI.spec="https://example.org", t => t.context.parent={},
    t => t.context.currentWindowGlobal={}, t => t.win.private=true]) {
    const t = fixture(); change(t);
    for(const op of ["Save","Read","Keyboard","Keys"]) await assert.rejects(t.query(op,empty()));
    assert.equal(t.disk.writes,0); assert.deepEqual(t.calls,[]);
  }
  const t = fixture();
  await assert.rejects(t.query("Run", item(web())));
  await assert.rejects(t.query("Save", {...empty(),run:true}));
  t.win.gBrowser.selectedBrowser = {};
  await assert.rejects(t.query("Save",empty()));
  t.win.private = true;
  await assert.rejects(t.Parent.run(t.win,0));
  assert.deepEqual(t.calls,[]);
});

test("concurrent saves reject stale edits, deletion persists, invalid disk data is not executed", async () => {
  const t = fixture();
  const data = await t.query("Read");
  data.slots[3] = item("notes");
  const [a,b] = await Promise.all([t.query("Save",data),t.query("Save",data)]);
  assert.equal(a.revision,1); assert.equal(b.conflict,true); assert.equal(t.disk.writes,1);
  assert.equal((await t.Parent.names(t.win))[3],"Morgen");
  await t.Parent.run(t.win,3);
  assert.equal(t.calls.length,1);
  a.slots[3] = null;
  await t.query("Save",a);
  await t.Parent.run(t.win,3);
  assert.equal(t.calls.length,1);
  t.disk.state.slots[3] = item("exec");
  await assert.rejects(t.Parent.run(t.win,3));
  assert.equal(t.calls.length,1);
});

test("all packaged languages have complete labels and the editor loads only local assets", () => {
  const words = vm.runInNewContext(read("rosavio-actions-l10n.js")+"\nrosavioActionWords");
  const locales = JSON.parse(read("rosavio-workspace-locales.json"));
  const html = read("rosavio-actions.html");
  assert.match(html,/connect-src 'none'/);
  assert.doesNotMatch(html,/on(?:click|load)=|https?:\/\/[^…]/);
  for (const [locale,dict] of Object.entries(locales)) {
    const translated = words(locale);
    assert.deepEqual(Object.keys(translated),Object.keys(words("de")));
    if (locale !== "en-US") assert.notEqual(translated,words("en-US"));
    for (const value of Object.values(translated)) assert.ok(value.trim());
    for (const [,key] of html.matchAll(/data-text="([^"]+)"/g)) assert.ok(dict[key],locale+" "+key);
    for (const [,key] of html.matchAll(/data-word="([^"]+)"/g)) assert.ok(translated[key]);
  }
});

test("only the first normal window reads labels, saving refreshes all windows", async () => {
  const {Parent,win,disk,query} = fixture();
  const other = {...win};
  assert.throws(() => Parent.names({...win,private:true}));
  assert.equal(disk.probes,0);
  await Promise.all([Parent.names(win), Parent.names(other)]);
  assert.equal(disk.probes,1);
  const state = empty();
  state.slots[2] = item(web());
  await query("Save",state);
  const probes = disk.probes;
  const labels = await Parent.names(other);
  assert.ok(Object.isFrozen(labels));
  assert.equal(labels[2],"Morgen");
  assert.ok(!JSON.stringify(labels).includes("example.org"));
  assert.equal(disk.probes,probes);
  disk.state.slots[2] = item("exec");
  await assert.rejects(Parent.run(win,2));
  assert.ok(disk.probes > probes);
});
