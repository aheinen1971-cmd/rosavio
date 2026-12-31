// SPDX-License-Identifier: MPL-2.0
const assert=require("node:assert/strict"),test=require("node:test");
const checked=require("./checked-session.cjs");
const blank={error:"Error: New tab failed: about:blank selected=true loading=true"};
const ok={days:7,uri:"about:newtab",title:"Ny flik"};
for(const [name,results,success] of [
 ["normal",[ok],true],["stalled then ready",[blank,ok],true],
 ["permanent stall",[blank,blank],false],["wrong policy",[{...ok,days:2}],false],
 ["wrong URI",[{...ok,uri:"about:blank"}],false],["lost tab",[{error:"Error: New tab lost"}],false],
 ["wrong title",[{...ok,title:" "}],false],["idle blank",[{error:blank.error.replace("loading=true","loading=false")}],false]
]){
 test(name,async()=>{
  const launches=[],closed=[];
  const job=checked("sv-SE","profile",async(dir,i)=>{
    launches.push(dir);
    return {command:async()=>({script:30000}),script:async()=>results[i]};
  },undefined,async(s,dir)=>closed.push(dir));
  if(success)assert.equal((await job).profile,launches.at(-1));
  else await assert.rejects(job);
  assert.deepEqual(launches,["profile","profile-startup-retry"].slice(0,results.length));
  assert.deepEqual(closed,launches.slice(0,launches.length-Number(success)));
 });
}
