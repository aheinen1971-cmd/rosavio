// SPDX-License-Identifier: MPL-2.0
// Only for disposable locale profiles. Let extension listeners finish before shutdown.
const assert=require("node:assert/strict");
async function drain(s){
 await s.command("Marionette:SetContext",{value:"chrome"});
 const ready=await s.script(`
 await gBrowserInit.delayedStartupPromise;
 const settle=async()=>{
   await new Promise(resolve=>Services.tm.idleDispatchToMainThread(resolve,1000));
   await new Promise(resolve=>setTimeout(resolve,2000));
   await new Promise(resolve=>Services.tm.idleDispatchToMainThread(resolve,1000));
 };
 await settle();
 const old=[...gBrowser.tabs];
 const tab=gBrowser.addTrustedTab("about:blank",{skipAnimation:true});
 gBrowser.selectedTab=tab;
 for(const t of old)gBrowser.removeTab(t,{animate:false});
 for(let i=0;i<100;i++){
   await new Promise(resolve=>setTimeout(resolve,50));
   if(gBrowser.tabs.length===1 && !gBrowser.selectedBrowser.webProgress.isLoadingDocument && !gBrowser._removingTabs?.length){
     await settle();
     return true;
   }
 }
 return false;`);
 assert.equal(ready,true);
};
module.exports=async function finishLocale(s,profile){
  try {await drain(s);} finally {await s.close();}
  assert.equal(s.proc.exitCode,0,"Stable did not exit normally");
  const log=require("node:fs").readFileSync(require("node:path").join(profile,"browser.log"),"utf8");
  assert.doesNotMatch(log,/JavaScript error:[^\n]*(?:AsyncShutdown\.sys\.mjs|uncaught exception: Object \{ message \}|Actor 'Conduits' destroyed)/,"Stable shutdown error");
};
