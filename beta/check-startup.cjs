// SPDX-License-Identifier: MPL-2.0
const assert=require("node:assert/strict");
module.exports=async function checkStartup(s,locale){
  await s.command("Marionette:SetContext",{value:"chrome"});
  const result=await s.script(`
    await gBrowserInit.delayedStartupPromise;
    const days=Services.prefs.getDefaultBranch("").getIntPref("app.update.checkInstallTime.days");
    const previous=gBrowser.selectedTab;
    BrowserCommands.openTab();
    const tab=gBrowser.selectedTab;
    if(tab===previous) throw Error("No new tab");
    try {
      const b=tab.linkedBrowser;
      for(let i=0;i<120;i++){
        if(b.currentURI?.spec==="about:newtab" && b.contentTitle && !b.webProgress.isLoadingDocument)
          return {days,title:b.contentTitle,uri:b.currentURI.spec};
        await new Promise(resolve=>setTimeout(resolve,100));
      }
      throw Error("New tab failed: "+b.currentURI?.spec);
    } finally {gBrowser.selectedTab=previous;gBrowser.removeTab(tab,{animate:false});}
  `);
  assert.ok(result?.days===7 && result.uri==="about:newtab" && result.title.trim(),locale+" "+JSON.stringify(result));
  return result;
};
