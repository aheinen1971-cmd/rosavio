// SPDX-License-Identifier: MPL-2.0
// Test the installed application, never substitute the source overlay.
const assert=require("node:assert/strict"), path=require("node:path"), fs=require("node:fs");
const openPage=require("../../scripts/open-stable-package-page.cjs");
module.exports=async function qualify(s,locale){
   await s.command("Marionette:SetContext",{value:"chrome"});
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
     throw Error("Missing packaged Stable menu or Video Finder");`);
   assert.equal(result?.locale,locale,JSON.stringify(result));
   assert.equal(result.name,"Rosavio");
   const modern=await s.script(`
     const sheet=Array.from(document.styleSheets).find(s=>s.href?.endsWith("/rosavio-control-bar.css"));
     const css=Array.from(sheet.cssRules,r=>r.cssText).join(" ");
     return [css.includes("#downloadsListBox > richlistitem:not([verdict])"),
       css.includes(".tab-background") && css.includes("rgb(127, 32, 72)"),
       css.includes(".downloadProgress::-moz-progress-bar")];`);
   assert.deepEqual(modern,[true,true,true],"Packaged tab and download styles "+locale);
   assert.match(result.title,/^Rosavio · .+/);
   const shield=await s.script(`
     document.getElementById("rosavio-beta-library-menu").doCommand();
     const dialog=document.getElementById("rosavio-beta-library");
     const buttons=()=>dialog.querySelectorAll("button");
     const deskLabels=[...dialog.querySelectorAll("#rosavio-desk button")].map(b=>b.textContent.trim());
     if(deskLabels.length!==5 || deskLabels.includes("") || new Set(deskLabels).size!==5)
       throw Error("Incomplete desk controls");
     const heading=buttons()[1].textContent;
     buttons()[1].click();
     if(!dialog.querySelector(".rv-protection") || !heading || dialog.querySelector("h2")?.textContent!==heading)throw Error("Protection overview");
     buttons()[3].click();
     const help=dialog.querySelector("p")?.textContent;
     const ok=dialog.lang===Services.locale.appLocaleAsBCP47 && help?.length>20 &&
       dialog.dir===(["ar","he"].includes(dialog.lang)?"rtl":"ltr");
     dialog.close();
     return ok ? deskLabels : false;
   `);
   assert.ok(Array.isArray(shield) && shield.length===5,JSON.stringify(shield));

   const studioRow=file=>fs.readFileSync(path.join(__dirname,file),"utf8").trim().split(/\r?\n/).find(row=>row.startsWith(locale+"|")).split("|").slice(1);
   const appearance=await s.script(`
     document.getElementById("rosavio-beta-library-menu").doCommand();
     const d=document.getElementById("rosavio-beta-library");
     try {
       const studio=[...d.querySelectorAll(".rv-plus button")].find(b=>b.textContent===`+JSON.stringify(studioRow("plus.txt")[4])+`);
       if(!studio)throw Error("Design studio missing");
       studio.click();
       const fields=[...d.querySelectorAll("#rv-appearance input")];
       return {labels:fields.map(el=>el.parentElement.textContent),flags:fields.map(el=>el.checked)};
     } finally { d.close(); }
   `);
   assert.deepEqual(appearance.labels,studioRow("appearance.txt"),locale);
   assert.deepEqual(appearance.flags.slice(0,5),[true,true,true,true,false],locale);
   const aiEntry=await s.script('return [Services.appinfo.OS,PanelUI.mainView.querySelector("#rosavio-ai-button")?.getAttribute("label") || ""];');
   const aiRows=fs.readFileSync(path.join(__dirname,aiEntry[0]==="WINNT"?"assistant.txt":"assistant-linux.txt"),"utf8").trim().split(/\r?\n/);
   const aiLabel=aiRows.find(row=>row.startsWith(locale+"|")).split("|")[1];
   assert.equal(aiEntry[1],aiLabel,"Offline assistant "+locale);
   {
     const labels=aiRows.find(row=>row.startsWith(locale+"|")).split("|").slice(1);
     await s.script('await PanelUI.show();await new Promise(r=>setTimeout(r,350));');
     const node=await s.command("WebDriver:FindElement",{using:"css selector",value:"#rosavio-ai-button"});
     await s.command("WebDriver:ElementClick",{id:Object.values(node.value||node)[0]});
     const dialog=await s.script(`
       for(let i=0;i<50;i++){
         const d=document.getElementById("rosavio-ai");
         if(d?.open){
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
   const menu=await s.script(`return ["menu_rosavioStatus","appMenu-rosavio-status"].map(id=>(document.getElementById(id)||PanelUI.mainView.querySelector("#"+id))?.getAttribute("label"));`);
   const statusTab=await openPage(s,"about:rosavio-status");
   const status=await s.script(`
     for(let i=0;i<100&&!document.body.dataset.ready;i++)await new Promise(r=>setTimeout(r,100));
     return [document.documentElement.lang,document.getElementById("heading").textContent,
       document.body.dataset.ready,document.querySelectorAll("#downloads article").length,
       !document.getElementById("filters").hidden];`);
   assert.equal(status[0].split("-")[0],locale.split("-")[0]);
   assert.deepEqual(menu,Array(2).fill("Rosavio · "+status[1]));
   assert.deepEqual(status.slice(2),["true",4,true]);
   assert.notEqual(await openPage(s,result.url),statusTab);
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

   if(locale==="de")await require("../blocker-health.cjs").run(s);
   console.log(locale,result.title,hint,"Status center, menus and uBlock Origin verified");
   await s.command("Marionette:SetContext",{value:"chrome"});
   return {passed:true,locale,platforms:4,blocker:true,assistant:aiLabel};
};
