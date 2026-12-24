// SPDX-License-Identifier: MPL-2.0
// Disposable package-test profile only. Use uBO's own expiry decisions.
const assert=require("node:assert/strict");
const http=require("node:http");
const delay=require("node:timers/promises").setTimeout;
function validate(state) {
  assert.ok(state,"uBlock filter dashboard not loaded");
  assert.equal(state.auto,true,"uBlock automatic list updates disabled");
  for(const key of ["easylist","easyprivacy","ublock-filters","ublock-privacy","ublock-quick-fixes","ublock-badware","ublock-unbreak","urlhaus-1","plowe-0"])
    assert(state.lists.some(l=>l.key===key),"Missing active list: "+key);
  for(const l of state.lists) assert(l.cached&&!l.failed&&!l.obsolete,"Missing, failed or expired: "+l.key);
}
async function run(s){
 const seen=new Set();
 const server=http.createServer((req,res)=>{
   seen.add(req.url);
   res.setHeader("Cache-Control","no-store");
   if(req.url==="/"){
     res.setHeader("Content-Type","text/html");
     return res.end('<script src="/content/regular.js"></script><script src="/ad-scroll.js"></script><script src="/ad/ad_common.js"></script><script src="/ad_728.js"></script>');
   }
   res.setHeader("Content-Type","application/javascript");
   res.end('document.documentElement.dataset.loaded="yes"');
 });
 await new Promise((ok,no)=>server.once("error",no).listen(0,"127.0.0.1",ok));
 const context=value=>s.command("Marionette:SetContext",{value});
 const read=async script=>(await s.command("WebDriver:ExecuteScript",{script,args:[]})).value;
 try {
  await context("chrome");
  const opened=await s.script(`const policy=WebExtensionPolicy.getByID("uBlock0@raymondhill.net");
    gBrowser.selectedBrowser.loadURI(Services.io.newURI(policy.getURL("3p-filters.html")),{triggeringPrincipal:Services.scriptSecurityManager.getSystemPrincipal()});return true;`);
  assert.equal(opened,true,"Unable to open uBlock filter dashboard");
  await context("content");
  let state;
  for(let i=0;i<36;i++){
    await delay(1500);
    state=await read(`return location.pathname==="/3p-filters.html" ? {
      auto:document.querySelector("#autoUpdate")?.checked,
      lists:Array.from(document.querySelectorAll("#lists .checked[data-role=leaf]")).filter(x=>x.dataset.key!=="user-filters").map(x=>({
       key:x.dataset.key,cached:x.classList.contains("cached"),failed:x.classList.contains("failed"),obsolete:x.classList.contains("obsolete")
      }))}:null`);
    try{validate(state);break}catch(e){
      if(i===35)throw e;
      if(i===5||i===20)await read('document.querySelector("#buttonUpdate:not(.disabled):not(.active)")?.click();return true');
      if(i===14||i===29)await s.command("WebDriver:Refresh",{});
    }
  }
  console.log("uBO current according to dashboard",JSON.stringify(state));
  await s.command("WebDriver:Navigate",{url:"http://127.0.0.1:"+server.address().port+"/"});
  assert(seen.has("/content/regular.js")&&await read('return document.documentElement.dataset.loaded==="yes"'),"Ordinary script failed");
  const blocked=["/ad-scroll.js","/ad/ad_common.js","/ad_728.js"].filter(x=>!seen.has(x));
  console.log("uBO local test blocked",blocked);
  assert(blocked.length>=2,"Advertising controls reached local server");
 } finally {server.close();server.closeAllConnections();await context("chrome")}
}
module.exports={run,validate};

