// SPDX-License-Identifier: MPL-2.0
const assert=require("node:assert/strict");
module.exports=async function checkStartup(s,locale){
  await s.command("Marionette:SetContext",{value:"chrome"});
  const raw=await s.command("WebDriver:GetTimeouts",{});
  const timeouts=raw.value??raw;
  assert.ok(Object.hasOwn(timeouts,"script"));
  await s.command("WebDriver:SetTimeouts",{script:53000});
  let result;
  try {
    result=await s.script(`
    await gBrowserInit.delayedStartupPromise;
    const {SessionStore}=ChromeUtils.importESModule("moz-src:///browser/components/sessionstore/SessionStore.sys.mjs");
    await SessionStore.promiseAllWindowsRestored;
    await new Promise(resolve=>Services.tm.dispatchToMainThread(()=>resolve()));
    const days=Services.prefs.getDefaultBranch("").getIntPref("app.update.checkInstallTime.days");
    // Let pending first-window work finish before issuing a real new-tab command.
    await new Promise(resolve=>Services.tm.idleDispatchToMainThread(resolve,1000));
    const previous=gBrowser.selectedTab;
    BrowserCommands.openTab();
    const tab=gBrowser.selectedTab;
    if(tab===previous) throw Error("No new tab");
    try {
      // Observe the same tab through remoteness changes. Never reload a blank tab.
      const deadline=Date.now()+45000;
      let b;
      do {
        b=tab.linkedBrowser;
        if(!b || tab.closing || tab!==gBrowser.selectedTab) throw Error("New tab lost");
        if(Date.now()>=deadline) break;
        if(tab===gBrowser.selectedTab && b.currentURI?.spec==="about:newtab" && b.contentTitle?.trim() && !b.webProgress.isLoadingDocument)
          return {days,title:b.contentTitle,uri:b.currentURI.spec};
        await new Promise(resolve=>setTimeout(resolve,100));
      } while(Date.now()<deadline);
      throw Error("New tab failed: "+b.currentURI?.spec+" selected="+(tab===gBrowser.selectedTab)+" loading="+b.webProgress.isLoadingDocument);
    } finally {gBrowser.selectedTab=previous;gBrowser.removeTab(tab,{animate:false});}
    `);
  } finally {
    await s.command("WebDriver:SetTimeouts",{script:timeouts.script});
  }
  if(result?.error==="Error: New tab failed: about:blank selected=true loading=true"){
    const error=new Error(locale+" "+result.error);
    error.code="NEW_TAB_LOADING_BLANK";
    throw error;
  }
  assert.ok(result?.days===7 && result.uri==="about:newtab" && result.title.trim(),locale+" "+JSON.stringify(result));
  return result;
};
