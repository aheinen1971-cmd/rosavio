// SPDX-License-Identifier: MPL-2.0
const test=require("node:test");
const assert=require("node:assert/strict");
const check=require("../scripts/check-startup.cjs");
const AsyncFunction=Object.getPrototypeOf(async()=>{}).constructor;
for(const [name,days,homeTitle,uri,error] of [
  ["normal startup",7,"Start","about:newtab",null],
  ["missing age threshold",undefined,"Start","about:newtab",/missing/],
  ["wrong age threshold",0,"Start","about:newtab",/days/],
  ["blank home",7,"","about:newtab",/Home failed/],
  ["blank new tab",7,"Start","about:blank",/New tab failed/]
])test(name,async()=>{
  const home={linkedBrowser:{currentURI:{spec:"about:home"},contentTitle:homeTitle}};
  const tab={linkedBrowser:{currentURI:{spec:uri},contentTitle:"Tab",webProgress:{isLoadingDocument:false}}};
  let removed=0;
  const gBrowser={selectedTab:home,removeTab(t){assert.equal(t,tab);removed++}};
  const session={command:async()=>{},script:async code=>new AsyncFunction(
    "gBrowserInit","Services","gBrowser","BrowserCommands","setTimeout",code)(
      {},{prefs:{getDefaultBranch:()=>({getIntPref(key){
        assert.equal(key,"app.update.checkInstallTime.days");
        if(days===undefined)throw Error("missing");
        return days;
      }})}},gBrowser,{openTab(){gBrowser.selectedTab=tab}},fn=>fn())};
  if(error)await assert.rejects(check(session,"de"),error);
  else assert.equal((await check(session,"de")).uri,uri);
  assert.equal(gBrowser.selectedTab,home);
  assert.equal(removed,days===undefined||!homeTitle?0:1);
});
