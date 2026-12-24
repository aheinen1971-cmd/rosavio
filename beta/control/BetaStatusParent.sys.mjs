// SPDX-License-Identifier: MPL-2.0
export class BetaStatusParent extends JSWindowActorParent {
 async receiveMessage({name}){
  const bc=this.browsingContext;
  if(bc.parent||bc.currentWindowGlobal!==this.manager||
    this.manager.documentPrincipal.URI?.spec!=="about:rosavio-status"||
    this.manager.documentURI.spec!=="about:rosavio-status")return null;
  const id="uBlock0@raymondhill.net";
  const {AddonManager}=ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
  const addon=await AddonManager.getAddonByID(id),policy=WebExtensionPolicy.getByID(id);
  const active=!!(addon?.isActive&&policy?.active&&addon.signedState===AddonManager.SIGNEDSTATE_SIGNED);
  if(name==="State")return {version:Services.appinfo.version,build:Services.appinfo.appBuildID,
   platform:Services.appinfo.OS==="WINNT"?"windows":"linux",locale:Services.locale.appLocaleAsBCP47,
   ubo:addon?.version,active};
  if(name==="Filters"&&active&&bc.currentWindowGlobal===this.manager){
   const win=bc.embedderElement.ownerDocument.defaultView;
   if(win.gBrowser.selectedBrowser===bc.embedderElement)
    win.openTrustedLinkIn(policy.getURL("dashboard.html#3p-filters.html"),"tab");
  }
  return null;
 }
}
