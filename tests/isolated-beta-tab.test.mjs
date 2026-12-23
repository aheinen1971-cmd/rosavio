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
