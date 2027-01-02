import test from 'node:test';
import assert from 'node:assert/strict';
import openPage from '../scripts/open-beta-package-page.cjs';
const target="about:rosavio-updates";
function mock(handle="own-tab",url=target){
 const calls=[];
 return {calls,command:async(n,args)=>{calls.push([n,args])},script:async code=>{
 if(code.includes('gBrowser.addTab')){assert.match(code,/gBrowser.addTab\(target,/);assert.match(code,/isLoadingDocument/);assert.match(code,/isDiscarded/);assert.match(code,/selectedTab!==tab/);return handle}
 return url;
 }};
}
test("navigate only in the dedicated tab",async()=>{
 const s=mock();assert.equal(await openPage(s,target),"own-tab");
 assert.ok(!s.calls.some(([n])=>n==="WebDriver:Navigate"));
 assert.deepEqual(s.calls.slice(-1),[["WebDriver:SwitchToWindow",{handle:"own-tab"}]]);
});
test("no fallback to startup or arbitrary tab",async()=>{
 for(const bad of [null,"",{error:"discarded"}]){
 const s=mock(bad);await assert.rejects(openPage(s,target),/Missing package tab/);assert.equal(s.calls.length,1);}
});
test("do not accept wrong page or external targets",async()=>{
 await assert.rejects(openPage(mock("tab","about:blank"),target),/Unexpected package destination/);
 await assert.rejects(openPage(mock(),"https://example.org/"),/Unexpected package page/);
});
test("a real discarded test window still fails",async()=>{
 const s=mock();s.command=async n=>{if(n==="WebDriver:SwitchToWindow")throw Error("Browsing context has been discarded")};
 await assert.rejects(openPage(s,target),/discarded/);
});

function delayed(delay,mode="normal"){
 const url="about:rosavio-status", attrs=new Map();
 let time=0,opened=0,waits=0;
 const tab={setAttribute:(k,v)=>attrs.set(k,v),getAttribute:k=>attrs.get(k),removeAttribute:k=>attrs.delete(k),
   linkedBrowser:{currentURI:{spec:mode==="wrong"?target:url},webProgress:{get isLoadingDocument(){return time<delay}},
     browsingContext:{isDiscarded:mode==="discard",currentWindowGlobal:{}}}};
 const gBrowser={addTab(){opened++;return tab}};
 const env={gBrowser,gBrowserInit:{delayedStartupPromise:Promise.resolve()},
   ChromeUtils:{importESModule:()=>({NavigableManager:{getIdForBrowser:()=>"own-tab"}})},
   Services:{scriptSecurityManager:{getSystemPrincipal:()=>({})}},
   Date:{now:()=>time},setTimeout(fn,ms){time+=ms;fn()}};
 return {url,get opened(){return opened},get time(){return time},command:async()=>{},
   script:async code=>{
     if(!code.includes("gBrowser.addTab"))return url;
     if(waits++ && mode==="switch")gBrowser.selectedTab={getAttribute:()=>null};
     const AsyncFunction=Object.getPrototypeOf(async()=>{}).constructor;
     try{return await new AsyncFunction(...Object.keys(env),code)(...Object.values(env))}
     catch(e){return {error:String(e)}}
   }};
}
test("a slow status page completes in its original tab",async()=>{
 const s=delayed(31000);
 assert.equal(await openPage(s,s.url),"own-tab");assert.equal(s.opened,1);
 assert.ok(s.time>=31000 && s.time<48000);
});
for(const mode of ["wrong","discard","switch","stalled"])test("status rejects "+mode,async()=>{
 const s=delayed(Infinity,mode);
 await assert.rejects(openPage(s,s.url),/Missing package tab|did not finish loading/);
 assert.equal(s.opened,1);assert.ok(s.time<=48000);
});
