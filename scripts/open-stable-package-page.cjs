// SPDX-License-Identifier: MPL-2.0
// Load the final target before attaching Marionette. A blank tab can discard
// its initial browsing context while switching to the destination process.
module.exports = async function openPackagePage(s,url) {
  if (url !== "about:rosavio-status" && url !== "about:rosavio-updates" &&
      !/^moz-extension:\/\/[a-f0-9-]{36}\/sidebar\.html$/.test(url)) throw Error("Unexpected package page");
  await s.command("Marionette:SetContext",{value:"chrome"});
  let handle;
  for (let attempt=1;attempt<=2;attempt++) {
    handle=await s.script(`
    await gBrowserInit.delayedStartupPromise;
    const {NavigableManager}=ChromeUtils.importESModule("chrome://remote/content/shared/NavigableManager.sys.mjs");
    const target=${JSON.stringify(url)};
    const tab=gBrowser.addTab(target,{
      triggeringPrincipal:Services.scriptSecurityManager.getSystemPrincipal(),
      skipAnimation:true
    });
    gBrowser.selectedTab=tab;
    let reason="not ready";
    for(let i=0;i<200;i++){
      await new Promise(resolve=>setTimeout(resolve,75));
      const browser=tab.linkedBrowser;
      if (!browser || tab.closing || gBrowser.selectedTab!==tab) throw Error("Dedicated test tab unavailable");
      const uri=browser.currentURI.spec;
      if (uri!==target && uri!=="about:blank") throw Error("Unexpected package redirect");
      const context=browser.browsingContext;
      if (uri!==target) reason="initial blank tab";
      else if (browser.webProgress.isLoadingDocument) reason="document loading";
      else if (!context || context.isDiscarded) reason="context unavailable";
      else if (!context.currentWindowGlobal) reason="window global unavailable";
      else return NavigableManager.getIdForBrowser(browser);
    }
    gBrowser.removeTab(tab,{animate:false});
    return {packageTimeout:true,reason};`);
    if (handle?.packageTimeout!==true) break;
    const message="Package tab timed out ("+attempt+"/2): "+handle.reason;
    if (attempt===2) throw Error(message);
    console.warn(message+"; retrying in a fresh test tab");
  }
  if (typeof handle!=="string" || !handle) throw Error("Missing package tab: "+JSON.stringify(handle));
  await s.command("Marionette:SetContext",{value:"content"});
  await s.command("WebDriver:SwitchToWindow",{handle});
  const actual=await s.script("return document.readyState==='complete' ? location.href : null;");
  if (actual!==url) throw Error("Unexpected package destination: "+JSON.stringify(actual));
  return handle;
};
