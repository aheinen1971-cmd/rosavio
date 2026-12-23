// SPDX-License-Identifier: MPL-2.0
// Hosted test of the candidate modules, not a package or update qualification.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const {pathToFileURL} = require("node:url");
const {performance} = require("node:perf_hooks");
const start = require("../../scripts/native-session.cjs");
const select = require("../../scripts/select-test-content.cjs");
const env = process.env;
const delay = ms => new Promise(resolve=>setTimeout(resolve,ms));
const binary = env.ROSAVIO_QA_EXE;
const base = "resource://rosavioqa/";
const dialog = "dialog.rosavio-tools[open]";
const html = 'document.querySelector("'+dialog+'")';
const page = "https://example.com/";
const win = process.platform === "win32";

async function sessionTest(profile, test) {
  const started = performance.now();
  const session = await start(binary,profile,2883,{testLanguage:"de"});
  const script = async code => {
    const result = await session.script(code);
    if (result?.error) throw Error(result.error+" in "+code.slice(0,160));
    return result;
  };
  async function wait(code, label) {
    for(let i=0;i<80;i++) {
      if(await script("return !!("+code+");")) return;
      await delay(100);
    }
    const state = await script('return document.querySelector("dialog.rosavio-tools")?.textContent?.slice(-250) || "closed";');
    throw Error("Timeout: "+label+" / "+state);
  }
  try {
    assert.deepEqual(await script(`
      await gBrowserInit.delayedStartupPromise;
      return [Services.appinfo.name, Services.appinfo.appBuildID,
        Services.prefs.getDefaultBranch("").getCharPref("app.update.channel")];
    `),["RosavioBeta",env.ROSAVIO_UI_EXPECTED_BUILD,win?"rosavio-beta":"rosavio-beta-linux"]);
    const ready = performance.now()-started;
    const url = pathToFileURL(path.join(path.dirname(binary),"rosavio-six-qa")+path.sep).href;
    await script(`
      const handler=Services.io.getProtocolHandler("resource").QueryInterface(Ci.nsIResProtocolHandler);
      handler.setSubstitution("rosavioqa",Services.io.newURI(${JSON.stringify(url)}));
      const root = "${base}";
      ChromeUtils.registerWindowActor("RosavioWatch",{
        parent:{esModuleURI:root+"RosavioWatchParent.sys.mjs"},
        child:{esModuleURI:root+"RosavioWatchChild.sys.mjs"},
        matches:["https://*/*"],allFrames:false,safeForUntrustedWebProcess:true
      });
    `);
    async function open() {
      const ms = await script(`
        const win = Services.wm.getMostRecentWindow("navigator:browser");
        if (win.document !== document) throw Error("Unexpected test window");
        const t=win.performance.now();
        if (!win.rosavioToolsQA) {
          const root="${base}";
          const {PrivateBrowsingUtils}=ChromeUtils.importESModule("resource://gre/modules/PrivateBrowsingUtils.sys.mjs");
          const {createTools}=ChromeUtils.importESModule(root+"RosavioTools.sys.mjs");
          const engine=ChromeUtils.importESModule(root+"RosavioActionEngine.sys.mjs");
          const actions=ChromeUtils.importESModule(root+"RosavioActionsParent.sys.mjs").RosavioActionsParent;
          win.windowUtils.loadSheetUsingURIString(root+"rosavio-tools.css",win.windowUtils.AUTHOR_SHEET);
          // Keep the browser's real prompts intact. Test double for our own fixed fixtures only.
          const prompt={
            confirm(w,title,s) {
              return w===win && title==="Rosavio · Werkzeuge" &&
                (s==="Notizen" || s==="https://example.com/" ||
                 s==="Diese Adressen lokal speichern?\\nhttps://example.com/" ||
                 s==="Tab entladen? Nicht gespeicherte Eingaben können verloren gehen.\\nhttps://example.com/");
            },
            alert(){throw Error("Tool command failed");}
          };
          win.rosavioToolsQA = createTools(win,true,{engine,actions,prefs:Services.prefs,prompt,
            blocked:()=>win.closed||PrivateBrowsingUtils.isWindowPrivate(win)});
        }
        win.rosavioToolsQA.open();
        const d=${html};
        if(!d || d.getBoundingClientRect().width<100) throw Error("Dialog missing");
        return win.performance.now()-t;
      `);
      await wait(html+'?.querySelectorAll("nav button").length===7',"six tools and settings");
      return ms;
    }
    async function click(label) {
      const find='Array.from('+html+'?.querySelectorAll("button") || []).find(n=>n.textContent==='+JSON.stringify(label)+')';
      await wait(find,label);
      await script('const b='+find+';b.id="qa-command";b.scrollIntoView({block:"center"});');
      const el = (await session.command("WebDriver:FindElement",{using:"css selector",value:dialog+" #qa-command"})).value;
      await session.command("WebDriver:ElementClick",{id:el["element-6066-11e4-a52e-4f735466cecf"]});
      await script('document.getElementById("qa-command")?.removeAttribute("id");');
    }
    async function fill(tag,value) {
      const input=html+'?.querySelector("'+tag+'")';
      await wait(input,tag);
      await script('const e='+input+'; e.value='+JSON.stringify(value)+';e.dispatchEvent(new window.Event("input"));');
    }
    await test({ready,open,click,fill,wait,session,script});
  } finally { await session.close(); }
}

async function exercise(dir) {
  await sessionTest(dir,async ({session,script,open,wait,click,fill})=>{
    await select(session);
    await session.command("WebDriver:Navigate",{url:page});
    assert.equal(await script("return document.location.href;"),page);
    await session.command("Marionette:SetContext",{value:"chrome"});
    // A first-run Beta can open a welcome tab. This profile was created
    // for this test alone. Start with exactly one known HTTPS address.
    await script(`
      if(gBrowser.selectedBrowser.currentURI.spec!=="https://example.com/") throw Error("Unexpected test tab");
      for(const tab of Array.from(gBrowser.tabs)) {
        if(tab!==gBrowser.selectedTab) gBrowser.removeTab(tab,{animate:false});
      }
    `);
    await wait("gBrowser.tabs.length===1 && !gBrowser.selectedTab.hasAttribute('busy')","one fixture tab");
    await open();
    await fill("input","Notizen");
    await wait(html+'?.querySelectorAll(".rt-command").length===1',"command search");
    console.log("PASS command search");
    await click("Rosenkorb");await fill("textarea","Beta QA");
    await click("+ Text");
    await wait(html+'?.textContent.includes("Beta QA")',"basket persistence");
    console.log("PASS basket");
    await click("Arbeitsbereiche");await fill("input","Testgruppe");
    await click("Tabs speichern (1)");
    await wait(html+'?.textContent.includes("Testgruppe")',"save workspace");
    const count=await script("return gBrowser.tabs.length;");
    await click("Öffnen (1)");
    await wait('gBrowser.tabs.length==='+ (count+1)+' && gBrowser.selectedBrowser.currentURI.spec==="https://example.com/" && !gBrowser.selectedTab.hasAttribute("busy")',"workspace restore");
    console.log("PASS workspaces");
    await open();
    await click("Tab-Schlafmodus");await click("Schlafen legen");
    await wait('Array.from(gBrowser.tabs).some(t=>t.hasAttribute("pending") && t.linkedBrowser.currentURI.spec==="https://example.com/")',"native tab unload");
    console.log("PASS sleep");
    await click("Makro-Rekorder");await click("Aufnahme starten");await fill("input","QA");
    await click("Notizen");await click("Aufnahme speichern");await click("Abspielen");
    await wait('gBrowser.selectedBrowser.currentURI.spec==="about:rosavio-notes"',"record and play");
    console.log("PASS recorder");
    await script('gBrowser.removeTab(gBrowser.selectedTab,{animate:false});');
    await wait('gBrowser.selectedBrowser.currentURI.spec==="https://example.com/" && !gBrowser.selectedTab.hasAttribute("busy")',"back to watch tab");
    const probe = await script(`
      const b=gBrowser.selectedBrowser;
      const global=b.browsingContext.currentWindowGlobal;
      try {
        const a=global.getActor("RosavioWatch");
        const digest=await a.sendQuery("Watch:Digest");
        return {size:digest?.length ?? 0,doc:global.documentURI.scheme, type:b.documentContentType};
      } catch (e) {
        return {problem:String(e), detail:String(e.stack).slice(0,320),
          registry:Services.io.newURI("resource://rosavioqa/RosavioWatchChild.sys.mjs").spec,
          console:Services.console.getMessageArray().map(m=>m.message).filter(m=>/RosavioWatch|rosavioqa/i.test(m)).slice(-4)};
      }
    `);
    console.log("Watch probe",JSON.stringify(probe));
    assert.equal(probe.size,64);
    await open();await click("Webseiten-Wächter");await click("Diesen Tab beobachten");
    await wait(html+'?.textContent.includes("Überwachung aktiv.")',"initial digest");
    await click("Schließen");
    await select(session);
    assert.equal(await script(`
      if(document.location.href!=="https://example.com/") return false;
      document.body.append(document.createTextNode("Rosavio QA local change"));
      return true;
    `),true);
    await session.command("Marionette:SetContext",{value:"chrome"});
    const changed = await script('return !!gBrowser.getNotificationBox(gBrowser.selectedBrowser).getNotificationWithValue("rosavio-watch");');
    assert.equal(changed,false);
    for(let n=0;n<36;n++){
      await delay(2000);
      if(await script('return !!gBrowser.getNotificationBox(gBrowser.selectedBrowser).getNotificationWithValue("rosavio-watch");')) break;
    }
    await open();await click("Webseiten-Wächter");
    await wait(html+'?.textContent.includes("Änderung erkannt.")',"page change detected");
    assert.equal(await script('return !!gBrowser.getNotificationBox(gBrowser.selectedBrowser).getNotificationWithValue("rosavio-watch");'),true);
    await click("Überwachung beenden");
    console.log("PASS page watch change, notification and stop");
    await click("Einstellungen");
    for(let i=0;i<6;i++) await click("An");
    await wait(html+'?.querySelectorAll("nav button").length===1',"six independent switches");
    await click("Schließen");
    console.log("PASS opt-out");
  });
  const state=JSON.parse(fs.readFileSync(path.join(dir,"rosavio-tools-0.json"),"utf8"));
  assert.equal(state.basket[0].value,"Beta QA");
  assert.deepEqual(state.macros[0].steps,[{action:"notes"}]);
  assert.deepEqual(state.spaces[0].urls,[page]);
  console.log("PASS saved data");
}

async function measure(dir) {
  const rows=[];
  for(let i=0;i<4;i++) {
    await sessionTest(path.join(dir,String(i)),async({script,ready,open})=>{
      const sample=async()=>script(`
        const mem=Cc["@mozilla.org/memory-reporter-manager;1"].getService(Ci.nsIMemoryReporterManager);
        const cpu=(await ChromeUtils.requestProcInfo()).cpuTime;
        const t=window.performance.now();
        await new Promise(resolve=>window.setTimeout(resolve,2000));
        const elapsed=window.performance.now()-t;
        return [mem.resident / 1048576, ((await ChromeUtils.requestProcInfo()).cpuTime-cpu)/1e6/elapsed*100];
      `);
      await delay(2500);
      const before=await sample();
      const elapsed=await open();
      await delay(1000);
      const after=await sample();
      const row=[ready,elapsed,...before,...after];
      assert.ok(row.every(n=>Number.isFinite(n)&&n>=0) && ready>0 && before[0]>0 && after[0]>0);
      console.log(i?"sample":"warmup",JSON.stringify(row));
      if(i) rows.push(row);
    });
  }
  const numbers=rows[0].map((_,k)=>rows.map(row=>row[k]).sort((a,b)=>a-b)[1].toFixed(1));
  const summary=[
    "### Rosavio Beta · "+process.platform+" · "+env.ROSAVIO_UI_EXPECTED_BUILD,
    "Median aus drei frischen Profilen nach Aufwärmlauf. Hauptprozess, CPU je 2 s in Prozent eines Kerns.",
    "Start inkl. Marionette, Testmodule erst danach geladen. Keine Messung eines neu kompilierten Pakets.",
    "", "| Start ms | Erstes Öffnen ms | MiB vorher | CPU vorher | MiB offen | CPU offen |",
    "|---:|---:|---:|---:|---:|---:|","| "+numbers.join(" | ")+" |",""
  ].join("\n");
  console.log(summary);
  fs.appendFileSync(env.GITHUB_STEP_SUMMARY,summary);
}
async function main(){
  assert.equal(env.GITHUB_REPOSITORY,"aheinen1971-cmd/rosavio");
  assert.equal(env.GITHUB_REF,"refs/heads/qa/rosavio-six-native");
  assert.equal(env.RUNNER_ENVIRONMENT,"github-hosted");
  assert.equal(env.ROSAVIO_UI_EXPECTED_BUILD,win?"20261223003654":"20261223012422");
  assert.equal(path.basename(binary),win?"rosaviobeta.exe":"rosaviobeta");
  const dir=fs.mkdtempSync(path.join(env.RUNNER_TEMP,"six-profile-"));
  try {
    if(process.argv[2]==="--measure") await measure(dir);
    else await exercise(dir);
  } finally {fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
