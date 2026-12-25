// SPDX-License-Identifier: MPL-2.0
const assert=require("node:assert/strict"), fs=require("node:fs"), path=require("node:path"), vm=require("node:vm");
const code=fs.readFileSync(path.join(__dirname,"control","assistant.js"),"utf8");
const launcher=code.slice(code.indexOf("async function localSession"),code.indexOf("const labels ="));
async function test({existing=false,stale=false,missing=false,abort=false,late=false,loading=0,cancel=false}={}){
  const session={port:14001,token:"0".repeat(64)};
  let reads=0,started=0,probes=0,binary="",args;
  const signal={aborted:abort};
  let now=0;
  const context={
    Date:{now:()=>now},
    AbortController, setTimeout(fn,ms){
      if(ms!==100 && ms!==500) return setTimeout(fn,ms);
      now+=ms;
      if(cancel && ms===500) signal.aborted=true;
      queueMicrotask(fn);
    },clearTimeout, Error,
    Services:{dirsvc:{get:()=>({path:"local"})},vc:{compare:(a,b)=>a.localeCompare(b,"en",{numeric:true})}},
    IOUtils:{
      readJSON:async()=>{if((late&&++reads<130)||(!existing&&!started))throw Error();return session;},
      getChildren:async()=>["1.109.0","1.110.0","1.111.0","9.99.0/evil","1.112.0"],
      exists:async p=>!missing&&!p.endsWith("1.112.0.ok")
    },
    PathUtils:{join:path.posix.join,filename:v=>v},
    Ci:{},Cc:{"@mozilla.org/file/local;1":{createInstance:()=>({initWithPath:p=>{binary=p}})},
    "@mozilla.org/process/util;1":{createInstance:()=>({isRunning:false,exitValue:0,init(){},runw(sync,argv,n){started++;args=argv;assert.equal(n,4);assert.equal(sync,false)}})}},
    fetch:async(url,opt)=>{
      assert.equal(url,"http://127.0.0.1:14001/assist");
      assert.equal(opt.body,"{}");assert.equal(opt.credentials,"omit");assert(!opt.headers);
      probes++;if(probes<=loading)return {status:503};return {status:stale&&!started?200:403}
    }
  };
  const fn=vm.runInNewContext(launcher+"\nlocalSession",context);
  if(abort||missing){await assert.rejects(fn({aborted:abort}));assert.equal(started,0);return}
  if(cancel||loading===Infinity){
    await assert.rejects(fn(signal));
    assert.equal(probes,cancel?1:361);
    assert.equal(started,0);
    return;
  }
  assert.equal(await fn(signal),session);
  if(loading)assert.equal(probes,loading+1);
  assert.equal(started,existing&&!stale?0:1);
  if(started){
    assert.equal(binary,"local/PDF Werkbank/GitHub/1.111.0/python/pythonw.exe");
    assert.deepEqual(Array.from(args.slice(0,3)),["-I","-B","-c"]);
    assert.match(args[3],/q\.idle\.start\(180000\)/);
    assert(!args[3].includes(session.token));
  }
}
(async()=>{
  for(const opts of [{},{loading:55},{existing:true,loading:55},{existing:true,loading:Infinity},
    {existing:true,loading:5,cancel:true},{late:true},{existing:true},{existing:true,stale:true},{abort:true},{missing:true}])await test(opts);
  console.log("PASS model loading, concurrent launch, timeout, cancellation, cold, delayed competing startup, warm, stale, abort and missing runtime");
})().catch(err=>{console.error(err);process.exitCode=1;});

