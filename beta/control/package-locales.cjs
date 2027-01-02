// SPDX-License-Identifier: MPL-2.0
// Test the installed application, never substitute the source overlay.
const assert=require("node:assert/strict"), path=require("node:path"), fs=require("node:fs");
const start=require("../../scripts/native-session.cjs");
const {locales}=require("../../scripts/requested-languages.json");
const [binary,root]=process.argv.slice(2);
(async()=>{
 for(const file of ["install-linux-ai.py","rosavio-linux-ai.py","install-radeon-wsl.py"]){
   assert.ok(fs.statSync(path.join(path.dirname(path.resolve(binary)),file)).size>500,file);
 }
 assert.equal(new Set(locales).size,20);
 const headings=new Set(), hints=new Set();
 for(const [index,locale] of locales.entries()){
  let profile=path.resolve(root,locale);
  assert.ok(!fs.existsSync(profile));
  console.log('Starting isolated locale',locale);
  const launch=()=>start(path.resolve(binary),profile,process.platform==='linux'?0:37820+index,{testLanguage:locale,orderlyQuit:true});
  let s;
  try{s=await launch()}catch(err){
    if(process.platform!=='linux'||err.code!=='LOCALE_START_TIMEOUT')throw err;
    console.warn(err.message,'retrying once with a fresh profile');
    profile+='-retry';
    assert.ok(!fs.existsSync(profile));
    s=await launch();
  }
  try {
   await require("../check-startup.cjs")(s,locale);
   await require("./check-atelier.cjs")(s,locale);
   const expectedSite=fs.readFileSync(path.join(__dirname,"site.txt"),"utf8").split(/\r?\n/).find(row=>row.startsWith(locale+"|")).split("|");
   await s.command("Marionette:SetContext",{value:"chrome"});
   if(index===0) require("../test-arithmetic.cjs");
   const installedAssistant=await s.script(`return (await (await window.fetch("chrome://browser/content/rosavio-control-host.js")).text()).replace(/\\r\\n/g,"\\n");`);
   const parts=fs.readFileSync(path.join(__dirname,"assistant.js"),"utf8").replace(/\r\n/g,"\n").split("null /*ASSISTANT_WORDS*/");
   assert.equal(parts.length,2);
   for(const part of parts)assert.ok(part.trim() && installedAssistant.includes(part.trim()),"Installed arithmetic and number guard "+locale);
   const installedSite=await s.script(`
     const el=id=>document.getElementById("rv-site-"+id);
     const src=await (await window.fetch("chrome://browser/content/rosavio-control-host.js")).text();
     return [el("open")?.getAttribute("aria-label"),el("rail")?.hidden,!!el("panel"),
       ["rv-private-aurora","getContentBlockingLog","about:processes","getAllForBrowser","rv-site-tabs"].every(key=>src.includes(key))];
   `);
   assert.deepEqual(installedSite,[expectedSite[1],true,true,true]);
   console.log("Site tools package verified",locale);
   await require("../check-ublock.cjs")(s,locale);
   const about=await s.script(`
     const read=async ext=>(await window.fetch("chrome://browser/content/aboutDialog."+ext)).text();
     const [js,css,markup]=await Promise.all(["js","css","xhtml"].map(read));
     const rose=new window.Image();
     rose.src="chrome://browser/content/beta-bloom.webp";
     await rose.decode();
     return [Services.locale.appLocaleAsBCP47,rose.naturalWidth>0,
       css.includes(rose.src)&&css.includes("#rosavio-meter"),
       js.includes("rosavio-meter")&&js.includes("percent.textContent")&&js.includes("Rosavio Beta"),
       ["checkForUpdatesButton","downloadAndInstallButton","updateButton","updateDeck"].every(id=>markup.includes(id)),
       ["checkForUpdates()", "startDownload()", "buttonRestartAfterDownload()"].every(a=>js.includes(a))];
   `);
   assert.deepEqual(about,[locale,true,true,true,true,true],"About Beta resources and updater "+locale);
   const result=await s.script(`
     await document.l10n.ready;
     await PanelUI.ensureReady();
     for(let i=0;i<100;i++){
       const policy=WebExtensionPolicy.getByID("medien@rosavio.local");
       const entry=document.getElementById("rosavio-beta-library-menu");
       const shortcut=PanelUI.mainView.querySelector("#appMenu-rosavio-beta-library");
       if(policy?.active && entry && shortcut && typeof window.RosavioPlus?.mount==="function"){
         const title=entry.getAttribute("label");
         if(!title || title!==shortcut.getAttribute("label")) throw Error("Inconsistent shortcuts");
         const center=shortcut.nextSibling;
         if(center?.id!=="appMenu-rosavio-status" || !center.getAttribute("label") ||
            PanelUI.mainView.querySelectorAll("#appMenu-rosavio-status").length!==1)
           throw Error("Missing, duplicated or misplaced status center");
         const walker=document.createTreeWalker(PanelUI.mainView,NodeFilter.SHOW_TEXT);
         while(walker.nextNode()){
           if(["null","undefined"].includes(walker.currentNode.data.trim()))
             throw Error("Unexpected placeholder in application menu");
         }
         return {title,locale:Services.locale.appLocaleAsBCP47,name:Services.appinfo.name,
           url:"moz-extension://"+policy.mozExtensionHostname+"/sidebar.html"};
       }
       await new Promise(r=>setTimeout(r,100));
     }
     throw Error("Missing packaged Beta menu or Video Finder");`);
   assert.equal(result?.locale,locale,JSON.stringify(result));
   assert.equal(result.name,"RosavioBeta");
   const modern=await s.script(`
     const sheet=Array.from(document.styleSheets).find(s=>s.href?.endsWith("/rosavio-control-bar.css"));
     const css=Array.from(sheet.cssRules,r=>r.cssText).join(" ");
     return [css.includes("#downloadsListBox > richlistitem:not([verdict])"),
       css.includes(".tab-background") && css.includes("rgb(32, 93, 158)"),
       css.includes(".downloadProgress::-moz-progress-bar")];`);
   assert.deepEqual(modern,[true,true,true],"Packaged tab and download styles "+locale);
   assert.match(result.title,/^Rosavio Beta · .+/);
   const shield=await s.script(`
     document.getElementById("rosavio-beta-library-menu").doCommand();
     const dialog=document.getElementById("rosavio-beta-library");
     const command=dialog.querySelector("#rv-commands input");
     const center=window.rosavioCenterWords;
       const labels27=window.rvBetaLabels;
       if(labels27?.length!==10||labels27.some(v=>!v.trim())||
          PanelUI.mainView.querySelector('#rv-menu-tools input')?.placeholder!==center[42]||
          !PanelUI.mainView.querySelector('#rv-menu-tools details summary'))
         throw Error("Beta menu search or favorites missing");
     if(!command||command.placeholder!==center[42])throw Error("Missing command search");
     for(const i of [43,44,48,49,51]){
       command.value=center[i];
       command.dispatchEvent(new Event("input"));
       if(!Array.from(dialog.querySelectorAll("#rv-commands button")).some(b=>b.textContent===center[i]))
         throw Error("Missing command: "+i);
     }
     command.value="";command.dispatchEvent(new Event("input"));
     const buttons=()=>dialog.querySelectorAll("button");
     const deskLabels=[...dialog.querySelectorAll("#rosavio-desk button")].map(b=>b.textContent.trim());
     if(deskLabels.length!==5 || deskLabels.includes("") || new Set(deskLabels).size!==5)
       throw Error("Incomplete desk controls");
     const heading=buttons()[1].textContent;
     buttons()[1].click();
     if(!dialog.querySelector(".rv-protection") || !heading || dialog.querySelector("h2")?.textContent!==heading)throw Error("Protection overview");
     if(!dialog.querySelector(".rv-engine[data-active]") || !dialog.querySelector(".rv-filter-lists") || !heading.includes("Rosavio"))throw Error("Rosavio ad protection");
     dialog.querySelector(".rv-site-help").click();
     const help=dialog.querySelector("p")?.textContent;
     const ok=dialog.lang===Services.locale.appLocaleAsBCP47 && help?.length>20 &&
       dialog.dir===(["ar","he"].includes(dialog.lang)?"rtl":"ltr");
     dialog.close();
     return ok ? deskLabels : false;
   `);
   assert.ok(Array.isArray(shield) && shield.length===5,JSON.stringify(shield));
   headings.add(result.title);
   const studioRow=file=>fs.readFileSync(path.join(__dirname,file),"utf8").trim().split(/\r?\n/).find(row=>row.startsWith(locale+"|")).split("|").slice(1);
   const appearance=await s.script(`
     document.getElementById("rosavio-beta-library-menu").doCommand();
     const d=document.getElementById("rosavio-beta-library");
     try {
       const studio=[...d.querySelectorAll(".rv-plus button")].find(b=>b.textContent===`+JSON.stringify(studioRow("plus.txt")[4])+`);
       if(!studio)throw Error("Design studio missing");
       studio.click();
       const preview=d.querySelector("#rv-theme-preview");
       const color=d.querySelector("select");
       const pref="browser.rosavio.beta.plus.colour";
       const before=Services.prefs.getIntPref(pref,-1);
       const original=preview.style.backgroundColor;
       color.selectedIndex=(color.selectedIndex+1)%4;
       color.dispatchEvent(new Event("change"));
       if(original===preview.style.backgroundColor||Services.prefs.getIntPref(pref,-1)!==before)
         throw Error("Theme preview wrote a preference or failed to render");
       const fields=[...d.querySelectorAll("#rv-appearance input")];
       return {labels:fields.map(el=>el.parentElement.textContent),flags:fields.map(el=>el.checked)};
     } finally { d.close(); }
   `);
   assert.deepEqual(appearance.labels,studioRow("appearance.txt"),locale);
   assert.deepEqual(await s.script("return window.rosavioCenterWords;"),studioRow("center.txt"),locale);
   assert.deepEqual(appearance.flags.slice(0,5),[true,true,true,true,false],locale);
   const aiEntry=await s.script('return [Services.appinfo.OS,PanelUI.mainView.querySelector("#rosavio-ai-button")?.getAttribute("label") || ""];');
   const aiRows=fs.readFileSync(path.join(__dirname,"assistant.txt"),"utf8").trim().split(/\r?\n/);
   const aiLabel=aiRows.find(row=>row.startsWith(locale+"|")).split("|")[1];
   assert.equal(aiEntry[1],aiLabel,"Offline assistant "+locale);
   if(aiEntry[0]==="Linux"){
     const labels=aiRows.find(row=>row.startsWith(locale+"|")).split("|").slice(1);
     await s.script('await PanelUI.show();await new Promise(r=>setTimeout(r,350));');
     const node=await s.command("WebDriver:FindElement",{using:"css selector",value:"#rosavio-ai-button"});
     await s.command("WebDriver:ElementClick",{id:Object.values(node.value||node)[0]});
     const dialog=await s.script(`
       for(let i=0;i<50;i++){
         const d=document.getElementById("rosavio-ai");
         if(d?.open){
           if(!window.rvOrbitWords?.[5]||d.querySelector("#rv-compare-three")?.textContent!==window.rvOrbitWords[5]||
             Array.from(d.querySelectorAll("#rv-read-rate option"),o=>o.value).join(",")!=="0.75,1,1.25,1.5,2"||
             !d.querySelector("#rv-compare-source")?.hidden)throw Error("Missing Beta comparison or reading controls");
          if(d.querySelector("#rv-use-page")?.textContent!==window.rosavioCenterWords[46])
             throw Error("Missing page text preview");
           const proof=[d.dir,d.querySelector("h2").textContent,d.querySelector("textarea").placeholder,
             ...Array.from(d.querySelectorAll(".ai-modes label"),o=>o.textContent),d.querySelector("button").disabled];
           const copy=d.querySelector(".rv-copy");
           if(!copy?.hidden || !copy.textContent.trim())throw Error("Copy action must be hidden until an answer is available");
           const modes=d.querySelectorAll('.ai-modes input[type=radio]');
           if(modes.length!==3||!modes[0].checked||!d.querySelector(".ai-count").textContent)
             throw Error("Incomplete assistant controls");
           modes[2].click();
           if(d.querySelector('input:not([type=radio])').hidden)throw Error("Missing question");
           d.close();
           return proof;
         }
         await new Promise(r=>setTimeout(r,100));
       }
       throw Error("Missing packaged AI assistant");`);
     assert.deepEqual(dialog,[["ar","he"].includes(locale)?"rtl":"ltr",labels[0],labels[2],...labels.slice(3,6),true]);
   }
   const openPage=require("../../scripts/open-beta-package-page.cjs");
   const menu=await s.script(`return ["menu_rosavioStatus","appMenu-rosavio-status"].map(id=>(document.getElementById(id)||PanelUI.mainView.querySelector("#"+id))?.getAttribute("label"));`);
   await openPage(s,"about:rosavio-status");
   const status=await s.script(`
     for(let i=0;i<100&&!document.body.dataset.ready;i++)await new Promise(r=>setTimeout(r,100));
     const bloom=document.querySelector('.hero img');
     await bloom.decode();
     if (bloom.src!=='chrome://browser/content/beta-bloom.webp'||!bloom.naturalWidth||
         !bloom.getBoundingClientRect().width||Array.from(document.querySelectorAll('.phase-rose')).some(i=>i.src!==bloom.src))
       throw Error("Status center Beta rose missing or outdated");
     return [document.documentElement.lang,document.getElementById("heading").textContent,
       document.body.dataset.ready,document.querySelectorAll("#compareRows article").length,
       !document.getElementById("filters").hidden,
       (()=>{const probe=document.createElement("div");probe.className="phase-track";document.body.append(probe);const ok=getComputedStyle(probe).height==="9px";probe.remove();return ok})()];`);
   assert.equal(status[0].split("-")[0],locale.split("-")[0]);
   assert.deepEqual(menu,Array(2).fill("Rosavio Beta · "+status[1]));
   assert.deepEqual(status.slice(2),["true",6,true,true]);

   await s.command("Marionette:SetContext",{value:"content"});
   for(const page of ["privacy","addons","home","notes"]){
     await openPage(s,"about:rosavio-"+page);
     const verified=await s.script(`
       const url="chrome://browser/content/beta-bloom.webp";
       if(document.querySelector("header .rose"))return false;
       const header=document.querySelector("header .updates-bloom,header .catalog-bloom,header img.bloom");
       if(!header)return false;
       const trail=document.querySelector("#rose-path .trail-bloom");
       if(location.href==="about:rosavio-home"&&!trail)return false;
       if (location.href==="about:rosavio-home") {
         const host=document.getElementById("home-panel");
         for(let i=0;i<80 && !host?.dataset.polarReady;i++)await new Promise(r=>setTimeout(r,50));
         if(host?.dataset.polarReady!=="ready")return false;
         if(Date.now()>=new Date(2027,0,1).getTime()){
           const panel=document.getElementById("rv-studio");
           if(panel?.querySelectorAll("nav a").length!==3 ||
              panel.querySelectorAll("select").length!==2 ||
              panel.querySelectorAll("details p").length!==2)return false;
         }
       }
       for(const img of [header,trail].filter(Boolean)){
         await img.decode();
         if(img.src!==url || !img.naturalWidth || (img===header&&!img.getBoundingClientRect().width))return false;
       }
       return true;`);
     assert.equal(verified,true,"Beta rose "+page+" "+locale);
   }
   await openPage(s,"about:rosavio-updates");
   const roseOK=await s.script(`
     const img=document.querySelector('header .updates-bloom');
     await img.decode();
     const rect=img.getBoundingClientRect();
     return img.src==='chrome://browser/content/beta-bloom.webp' && img.naturalWidth>0 &&
       rect.width>0 && rect.height>0 && !document.querySelector('header .bloom').getClientRects().length;
   `);
   assert.equal(roseOK,true,"Blue updates rose "+locale);
   const betaLinks=await s.script(`
     for(let i=0;i<100 && document.documentElement.dataset.ready!=="true";i++)await new Promise(r=>setTimeout(r,100));
     return [...document.links].map(a=>a.href).filter(h=>h.includes("#beta-news")||h.includes("#rosavio-news"));`);
   assert.deepEqual(betaLinks,["https://aheinen1971-cmd.github.io/rosavio/beta/?lang="+locale+"#beta-news"]);
   const change=await s.script(`return [...document.querySelectorAll('#beta-news h2,#beta-news p')].map(e=>e.textContent);`);
   assert.deepEqual(change,require("./changes.json")[locale],"Beta release explanation "+locale);
   const proof=await s.script(`
     for(let i=0;i<100;i++){
       const panel=document.querySelector("#beta-comparison");
       if(panel && document.documentElement.dataset.ready==="true"){
         return [document.documentElement.lang,document.documentElement.dir,
           panel.querySelectorAll("h3").length,panel.querySelectorAll("bdi").length,
           panel.querySelectorAll("ul li").length,
           panel.textContent.includes("Rosavio Stable") && panel.textContent.includes("Rosavio Beta")];
       }
       await new Promise(r=>setTimeout(r,100));
     }
     throw Error("Missing packaged comparison");`);
   assert.deepEqual(proof,[locale,["ar","he"].includes(locale)?"rtl":"ltr",6,12,11,true]);
   const entries=await s.script('return [...document.querySelectorAll("#beta-comparison ul li")].slice(-6).map(node=>node.textContent);');
   assert.deepEqual(entries,["uBlock Origin",...shield]);
   await s.command("WebDriver:Navigate",{url:result.url});
   const hint=await s.script(`
     for(let i=0;i<100;i++){
       const field=document.querySelector('input[type="search"]');
       const sort=document.getElementById("beta-sort-mode");
       if(sort?.options.length===3 && sort.value==="off" && field?.placeholder && field.getAttribute("aria-label")===field.placeholder){
          const ids=["vf-frame","vf-presets","vf-format","vf-active","vf-percent","vf-waiting","youtube-title",
                     "youtube-quality","youtube-filename","youtube-save","youtube-cancel","youtube-open","youtube-folder"];
          for (const id of ids) if (!document.getElementById(id)) throw Error("Missing Video Finder control: "+id);
          const css=getComputedStyle(document.documentElement);
          if (!css.getPropertyValue("--accent").trim() || !document.querySelector("#youtube-save").textContent.trim()
              || document.querySelectorAll("output").length!==1) throw Error("Video Finder layout or counter");
          field.value="Rosavio QA"; field.dispatchEvent(new Event("input"));
          if(document.querySelector("output")?.textContent.trim()!=="0 / 0")throw Error("Filter did not run");
          return field.placeholder;
       }
       await new Promise(r=>setTimeout(r,100));
     }
     throw Error("Missing history filter");`);
   assert.equal(typeof hint,"string",JSON.stringify(hint));
   hints.add(hint);
   if(locale==="de")await require("../blocker-health.cjs").run(s);
   console.log(locale,result.title,hint,"Status center, menus and uBlock Origin verified");
  } finally {
    await require("../finish-locale.cjs")(s,profile);
  }
 }
 assert.equal(headings.size,20);
 assert.equal(hints.size,20);
})().catch(err=>{console.error(err);process.exitCode=1;});
