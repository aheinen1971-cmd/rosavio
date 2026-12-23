// SPDX-License-Identifier: MPL-2.0
// Local UI harness. Playwright and a test browser required. No network or real profiles.
const {chromium} = require("playwright");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const read = file => fs.readFileSync(file,"utf8");
const plain = file => read(file).replaceAll("export ","");
(async () => {
  const browser = await chromium.launch(process.env.TEST_CHROMIUM ? {executablePath:process.env.TEST_CHROMIUM} : {});
  try {
    for (const width of [360,1040]) {
      const page = await browser.newPage({viewport:{width,height:760}});
      page.setDefaultTimeout(3000);
      const failures = [];
      page.on("pageerror", e => failures.push(e.message));
      await page.route("**/*",route => route.abort());
      await page.setContent('<!doctype html><meta charset="utf-8"><body></body>');
      await page.addStyleTag({content:read("beta/control/rosavio-tools.css")});
      await page.addScriptTag({content:"(()=>{"+plain("beta/control/RosavioControl.sys.mjs")+
        plain("scripts/rosavio-pages/RosavioActionEngine.sys.mjs").replace("const Control = null;","")+
        "window.engineMock={Control,cleanAction,executeAction};})();"});
      await page.addScriptTag({content:"(()=>{"+plain("beta/control/RosavioTools.sys.mjs")+
        "window.make=createTools;})();"});
      await page.evaluate(() => {
        window.calls = [];
        const tab = (address,id=2) => ({
          label:address,hasAttribute:()=>false, linkedBrowser:{currentURI:{spec:address,scheme:"https"},
            browsingContext:{originAttributes:{userContextId:id},currentWindowGlobal:{
              getActor:()=>({sendQuery:async()=>"d".repeat(64)})}}}
        });
        const tabs = [tab("https://a.test/"),tab("https://b.test/"),tab("https://private.test/",8),tab("about:blank")];
        window.gBrowser = {tabs,selectedTab:tabs[0], selectedBrowser:tabs[0].linkedBrowser,
          tabContainer:new EventTarget(), discardBrowser(t) {calls.push("sleep:"+t.label); t.hasAttribute=k=>k==="pending";return true;}};
        window.openTrustedLinkIn = url=>calls.push(url);
        window.openWebLinkIn = (url,where,opt)=>calls.push(opt.userContextId+":"+url);
        window.PathUtils = {profileDir:"fake",join:(a,b)=>a+"/"+b};
        window.files = {};
        window.IOUtils = {exists:async f=>!!files[f],readJSON:async f=>files[f],stat:async()=>({size:100}),
          writeJSON:async(f,d)=>{files[f]=d;}};
        const toggles = {};
        const prefs = {addObserver(_,fn){this.observer=fn;},removeObserver(){},
          getBoolPref:(k,d)=>toggles[k]??d,setBoolPref(k,v){toggles[k]=v;this.observer();}};
        window.ui = make(window,true,{engine:engineMock,blocked:()=>false,prefs,prompt:{confirm:()=>true},
          actions:{layout:async()=>({slots:[{icon:"★",name:"Morgen",site:""},{name:"No",site:"https://other.test"}],revision:4}),
            run:async(_,i,sel,rev)=>calls.push("slot:"+i+":"+rev)}});
        ui.open();
      });
      const b = name => page.getByRole("button",{name,exact:true});
      const click = async name=>b(name).click();
      const reopen = async()=>page.evaluate(()=>ui.open());
      const shown = async s=>page.getByText(s,{exact:true}).first().waitFor();
      const fit = async()=>assert.ok(await page.locator("dialog").evaluate(d=>d.scrollWidth<=d.clientWidth+1));
      await shown("★  Morgen".replace("  "," "));
      await fit();
      await page.locator("input").fill("morgen");
      await click("★ Morgen");
      await reopen();
      await click("Rosenkorb");
      await click("Aktuelle Seite"); await click("+ Link");
      await shown("https://a.test/");
      await page.locator("textarea").fill("<b>nur Text</b>");
      await click("+ Text");
      await shown("<b>nur Text</b>");
      assert.equal(await page.locator("b").count(),0);
      await page.locator("textarea").fill("https://pic.test/x.png");
      await click("+ Bildlink");await shown("https://pic.test/x.png");
      await fit();
      await click("Arbeitsbereiche");
      await page.getByPlaceholder("Name").fill("Recherche");
      await click("Tabs speichern (2)");
      await click("Öffnen (2)");
      await reopen();
      await click("Tab-Schlafmodus");
      await click("Schlafen legen");
      await shown("Keine geeigneten Hintergrundtabs.");
      await click("Makro-Rekorder");
      await click("Aufnahme starten");
      await page.getByPlaceholder("Name").fill("Morgen");
      await click("Startseite"); await click("Notizen");
      await click("Aufnahme speichern");
      await click("Abspielen");
      await reopen();
      await click("Webseiten-Wächter");
      await click("Diesen Tab beobachten");
      await shown("Überwachung aktiv.");
      await click("Überwachung beenden");
      await click("Einstellungen");
      for (let i=0;i<6;i++) await b("An").first().click();
      assert.equal(await b("Aus").count(),6);
      assert.equal(await page.locator("nav button").count(),1);
      await click("Schließen");
      assert.deepEqual(await page.evaluate(()=>calls),["slot:0:4","2:https://a.test/","2:https://b.test/",
        "sleep:https://b.test/","about:rosavio-home","about:rosavio-notes"]);
      assert.deepEqual(failures,[]);
      console.log("UI passed at",width);
      await page.close();
    }
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
