// SPDX-License-Identifier: MPL-2.0
const assert=require("node:assert/strict");
const check=async s=>s.script(`
 const {AddonManager}=ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
 const id="ublock0_raymondhill_net-browser-action";
 for(let i=0;i<60;i++){
 const a=await AddonManager.getAddonByID("uBlock0@raymondhill.net");
 const el=document.getElementById(id);
 if((a?.isActive && el?.closest('#nav-bar') && el.getBoundingClientRect().width>0)||i===59)
 return {locale:Services.locale.appLocaleAsBCP47,version:a?.version,active:a?.isActive,signed:a?.signedState===AddonManager.SIGNEDSTATE_SIGNED,source:a?.installTelemetryInfo?.source,area:CustomizableUI.getPlacementOfWidget(id)?.area,pin:Services.prefs.getBoolPref("rosavio.stable.ublock.toolbarInitialized",false),visible:!!el?.getBoundingClientRect().width,policy:WebExtensionPolicy.getByID("uBlock0@raymondhill.net")?.active};
 await new Promise(r=>setTimeout(r,200));
 }`);
module.exports=async function verifyBlocker(session,locale) {
 const result=await check(session);
 assert.ok(result?.active && result.signed && result.visible && result.policy &&
   result.locale===locale && result.pin && result.area==="nav-bar",JSON.stringify(result));
 console.log("uBlock Origin",result.version,locale,"signed, active and pinned");
};
