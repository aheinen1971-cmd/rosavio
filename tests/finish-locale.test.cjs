// SPDX-License-Identifier: MPL-2.0
const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const finish=require("../scripts/finish-locale.cjs");
for(const [name,ready,exitCode,line,expected] of [
 ["normal exit",true,0,"",null],
 ["exit failed",true,1,"",/normally/],
 ["tab cleanup failed",false,0,"",/false/],
 ["rejection",true,0,"JavaScript error: , line 0: uncaught exception: Object { message }",/shutdown error/],
 ["messaging",true,0,"JavaScript error: Actor 'Conduits' destroyed before query",/shutdown error/],
 ["async shutdown",true,0,"JavaScript error: resource://gre/modules/AsyncShutdown.sys.mjs, line 588",/shutdown error/]
])test(name,async t=>{
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),"beta-close-"));
 const log=path.join(profile,"browser.log");
 t.after(()=>{fs.unlinkSync(log);fs.rmdirSync(profile)});
 let closed=0;
 const session={command:async()=>{},script:async()=>ready,proc:{exitCode},close:async()=>{closed++;fs.writeFileSync(log,line)}};
 if(expected)await assert.rejects(finish(session,profile),expected);
 else await finish(session,profile);
 assert.equal(closed,1);
});
