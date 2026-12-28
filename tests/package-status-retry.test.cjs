// SPDX-License-Identifier: MPL-2.0
const test=require("node:test"), assert=require("node:assert/strict");
const openPage=require("../scripts/open-stable-package-page.cjs");
const url="about:rosavio-status";
function session(...states){
  const closed=[], tabs=[];
  const gBrowser={
    addTab(target){
      const state=states.shift();
      const tab={linkedBrowser:{currentURI:{spec:state==="blank"?"about:blank":state==="redirect"?"about:other":target},
        webProgress:{isLoadingDocument:state==="loading"},
        browsingContext:{isDiscarded:state==="discarded",currentWindowGlobal:state!=="missing"}}};
      tabs.push(tab);
      return tab;
    },
    removeTab(tab){ closed.push(tab); }
  };
  const env={gBrowser,gBrowserInit:{},ChromeUtils:{importESModule:()=>({NavigableManager:{getIdForBrowser:()=>"tab"}})},
    Services:{scriptSecurityManager:{getSystemPrincipal:()=>({})}},setTimeout:queueMicrotask,
    document:{readyState:"complete"},location:{href:url}};
  return {tabs,closed,env,command:async()=>{},script:code=>new Function(...Object.keys(env),"return (async()=>{"+code+"})()")(...Object.values(env))};
}
for(const state of ["blank","loading","discarded","missing"])test(state+" recovers once",async()=>{
  const s=session(state,"ok");
  assert.equal(await openPage(s,url),"tab");
  assert.equal(s.tabs.length,2);
  assert.deepEqual(s.closed,[s.tabs[0]]);
});
test("stop after two stalls",async()=>{
  const s=session("blank","loading");
  await assert.rejects(openPage(s,url),/2\/2.*document loading/);
  assert.equal(s.closed.length,2);
});
test("reject redirects immediately",async()=>{
  const s=session("redirect");
  await assert.rejects(openPage(s,url),/redirect/);
  assert.equal(s.tabs.length,1);
});
test("require complete destination",async()=>{
  const s=session("ok");
  s.env.document.readyState="loading";
  await assert.rejects(openPage(s,url),/destination/);
});
test("reject unrelated targets before opening",async()=>{
  const s=session();
  await assert.rejects(openPage(s,"about:config"),/Unexpected/);
  assert.equal(s.tabs.length,0);
});
