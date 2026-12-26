// SPDX-License-Identifier: MPL-2.0
// One-time toolbar default only for a distribution install. Respect later choices.
(() => {
  const marker = "rosavio.stable.ublock.toolbarInitialized";
  const id = "uBlock0@raymondhill.net";
  const widget = "ublock0_raymondhill_net-browser-action";
  async function pinDefault() {
    if (PrivateBrowsingUtils.isWindowPrivate(window)) return;
    await gBrowserInit.delayedStartupPromise;
    if (Services.prefs.getBoolPref(marker, false)) return;
    const {AddonManager} = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
    const addon = await AddonManager.getAddonByID(id);
    if (!addon || !addon.isActive || addon.installTelemetryInfo?.source !== "distribution") return;
    for (let i=0; i<100 && !window.closed; ++i) {
      if (Services.prefs.getBoolPref(marker, false)) return;
      const area = CustomizableUI.getPlacementOfWidget(widget)?.area;
      if (area) {
        if (area === CustomizableUI.AREA_ADDONS)
          CustomizableUI.addWidgetToArea(widget, CustomizableUI.AREA_NAVBAR);
        Services.prefs.setBoolPref(marker, true);
        return;
      }
      await new Promise(resolve=>window.setTimeout(resolve,150));
    }
  }
  window.addEventListener("load",()=>pinDefault().catch(Cu.reportError),{once:true});
})();
