// SPDX-License-Identifier: MPL-2.0
// Load the final target before attaching Marionette. A blank tab can discard
// its initial browsing context while switching to the destination process.
module.exports = async function openPackagePage(s,url) {
  if (!/^about:rosavio-(status|updates|privacy|addons|home|notes)$/.test(url) &&
      !/^moz-extension:\/\/[a-f0-9-]{36}\/sidebar\.html$/.test(url)) throw Error("Unexpected package page");
  await s.command("Marionette:SetContext",{value:"chrome"});
  // Keep each wait below Marionette's script deadline. Never load a second tab.
  const marker=require("node:crypto").randomUUID();
  const status=url==="about:rosavio-status";
  let handle;
  for(let pass=0;pass<(status?4:1);pass++){
    handle=await s.script(`
    await gBrowserInit.delayedStartupPromise;
    const {NavigableManager}=ChromeUtils.importESModule("chrome://remote/content/shared/NavigableManager.sys.mjs");
    const target=${JSON.stringify(url)};
    const marker=${JSON.stringify(marker)};
    const tab=${pass} ? gBrowser.selectedTab : gBrowser.addTab(target,{
      triggeringPrincipal:Services.scriptSecurityManager.getSystemPrincipal(),
      skipAnimation:true
    });
    if(!${pass}){
      tab.setAttribute("data-rv-package-test",marker);
      gBrowser.selectedTab=tab;
    }
    if(tab.getAttribute("data-rv-package-test")!==marker)throw Error("Dedicated tab changed");
    const until=Date.now()+${status?12000:15000};
    do {
      await new Promise(resolve=>setTimeout(resolve,75));
      const browser=tab.linkedBrowser;
      if (!browser || tab.closing || gBrowser.selectedTab!==tab) throw Error("Dedicated test tab unavailable");
      if (browser.currentURI.spec!==target || browser.webProgress.isLoadingDocument ||
          !browser.browsingContext || browser.browsingContext.isDiscarded ||
          !browser.browsingContext.currentWindowGlobal) continue;
      tab.removeAttribute("data-rv-package-test");
      return NavigableManager.getIdForBrowser(browser);
    } while(Date.now()<until);
    const b=tab.linkedBrowser;
    return {waiting:marker,atTarget:b.currentURI.spec===target,blank:b.currentURI.spec==="about:blank",
      loading:b.webProgress.isLoadingDocument,discarded:!!b.browsingContext?.isDiscarded,
      global:!!b.browsingContext?.currentWindowGlobal};`);
    if(handle?.waiting!==marker)break;
    const {waiting,...state}=handle;
    console.warn("Package tab pending",status?"status":"other",pass+1,state);
    if(!status||state.discarded||(!state.atTarget&&!state.blank)||pass===3)
      throw Error("Packaged page did not finish loading: "+JSON.stringify(state));
  }
  if (typeof handle!=="string" || !handle) throw Error("Missing package tab: "+JSON.stringify(handle));
  await s.command("Marionette:SetContext",{value:"content"});
  await s.command("WebDriver:SwitchToWindow",{handle});
  const actual=await s.script("return document.readyState==='complete' ? location.href : null;");
  if (actual!==url) throw Error("Unexpected package destination: "+JSON.stringify(actual));
  return handle;
};
