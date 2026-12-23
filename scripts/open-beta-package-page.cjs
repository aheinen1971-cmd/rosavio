// SPDX-License-Identifier: MPL-2.0
// The startup tab can replace its browsing context after delayedStartupPromise.
// Always bind the driver to a dedicated test tab, never the transient startup tab.
module.exports = async function openPackagePage(s,url) {
  if (url !== "about:rosavio-updates" &&
      !/^moz-extension:\/\/[a-f0-9-]{36}\/sidebar\.html$/.test(url)) throw Error("Unexpected package page");
  await s.command("Marionette:SetContext",{value:"chrome"});
  const handle=await s.script(`
    await gBrowserInit.delayedStartupPromise;
    const {NavigableManager}=ChromeUtils.importESModule("chrome://remote/content/shared/NavigableManager.sys.mjs");
    const tab=gBrowser.addTab("about:blank",{
      triggeringPrincipal:Services.scriptSecurityManager.createNullPrincipal({}),
      skipAnimation:true
    });
    gBrowser.selectedTab=tab;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const browser=tab.linkedBrowser;
    if (!browser || !browser.browsingContext || browser.browsingContext.isDiscarded ||
        gBrowser.selectedTab!==tab) throw Error("Dedicated test tab unavailable");
    return NavigableManager.getIdForBrowser(browser);`);
  if (typeof handle!=="string" || !handle) throw Error("Missing package tab: "+JSON.stringify(handle));
  await s.command("Marionette:SetContext",{value:"content"});
  await s.command("WebDriver:SwitchToWindow",{handle});
  await s.command("WebDriver:Navigate",{url});
  const actual=await s.script("return location.href;");
  if (actual!==url) throw Error("Unexpected package destination: "+JSON.stringify(actual));
  return handle;
};
