// SPDX-License-Identifier: MPL-2.0
// Load the final target before attaching Marionette. A blank tab can discard
// its initial browsing context while switching to the destination process.
module.exports = async function openPackagePage(s,url) {
  if (!/^about:rosavio-(status|updates|privacy|addons|home|notes)$/.test(url) &&
      !/^moz-extension:\/\/[a-f0-9-]{36}\/sidebar\.html$/.test(url)) throw Error("Unexpected package page");
  await s.command("Marionette:SetContext",{value:"chrome"});
  const handle=await s.script(`
    await gBrowserInit.delayedStartupPromise;
    const {NavigableManager}=ChromeUtils.importESModule("chrome://remote/content/shared/NavigableManager.sys.mjs");
    const target=${JSON.stringify(url)};
    const tab=gBrowser.addTab(target,{
      triggeringPrincipal:Services.scriptSecurityManager.getSystemPrincipal(),
      skipAnimation:true
    });
    gBrowser.selectedTab=tab;
    for(let i=0;i<200;i++){
      await new Promise(resolve=>setTimeout(resolve,75));
      const browser=tab.linkedBrowser;
      if (!browser || tab.closing || gBrowser.selectedTab!==tab) throw Error("Dedicated test tab unavailable");
      if (browser.currentURI.spec!==target || browser.webProgress.isLoadingDocument ||
          !browser.browsingContext || browser.browsingContext.isDiscarded ||
          !browser.browsingContext.currentWindowGlobal) continue;
      return NavigableManager.getIdForBrowser(browser);
    }
    throw Error("Packaged page did not finish loading");`);
  if (typeof handle!=="string" || !handle) throw Error("Missing package tab: "+JSON.stringify(handle));
  await s.command("Marionette:SetContext",{value:"content"});
  await s.command("WebDriver:SwitchToWindow",{handle});
  const actual=await s.script("return document.readyState==='complete' ? location.href : null;");
  if (actual!==url) throw Error("Unexpected package destination: "+JSON.stringify(actual));
  return handle;
};
