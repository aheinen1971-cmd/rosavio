const check=require('./check-startup.cjs'),vm=require('node:vm'),assert=require('node:assert/strict');
async function run(ready){
 let now=0,opens=0,removed=0,timeout=30000;
 const blank={currentURI:{spec:'about:blank'},webProgress:{isLoadingDocument:true}};
 const tab={get linkedBrowser(){return now<ready?blank:{currentURI:{spec:'about:newtab'},contentTitle:'Ny fane',webProgress:{isLoadingDocument:false}}}};
 const gBrowser={selectedTab:{},removeTab(t){assert.equal(t,tab);removed++}};
 const s={async command(n,v){if(n.endsWith('GetTimeouts'))return {script:timeout};if(n.endsWith('SetTimeouts'))timeout=v.script},
 async script(code){return vm.runInNewContext('(async()=>{'+code+'})()',{gBrowser,gBrowserInit:{},ChromeUtils:{importESModule:()=>({SessionStore:{}})},Services:{tm:{idleDispatchToMainThread:f=>f(),dispatchToMainThread:f=>f()},prefs:{getDefaultBranch:()=>({getIntPref:()=>7})}},BrowserCommands:{openTab(){opens++;gBrowser.selectedTab=tab}},Date:{now:()=>now},setTimeout:f=>{now+=100;f()}})}};
 if(ready===Infinity)await assert.rejects(check(s,'nb-NO'),/New tab failed/);else assert.equal((await check(s,'nb-NO')).title,'Ny fane');
 assert.deepEqual([opens,removed,timeout],[1,1,30000]);
}
Promise.all([run(0),run(33000),run(Infinity)]).then(()=>console.log('PASS immediate, delayed and stuck tab'));
