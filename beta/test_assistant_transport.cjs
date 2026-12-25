// SPDX-License-Identifier: MPL-2.0
const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const code=fs.readFileSync(path.join(__dirname,"control","assistant.js"),"utf8");
const session={port:14001,token:"a".repeat(64)};
async function exercise(mode,lang){
  let calls=0;
  const signal=new AbortController();
  const context={Services:{dirsvc:{get:()=>({path:"local"})}},Ci:{},PathUtils:{join:path.join},
    IOUtils:{readJSON:async()=>mode==="changed"?{...session,port:14002}:session},
    setTimeout(cb){if(mode==="cancel")signal.abort();cb()},
    fetch:async(url,opt)=>{
      calls++;
      assert.equal(url,"http://127.0.0.1:14001/assist");
      assert.equal(opt.redirect,"error");
      assert.equal(opt.credentials,"omit");
      assert.equal(opt.body,lang);
      if(mode==="http")return {ok:false,status:503};
      if(mode==="abort")signal.abort();
      if(mode==="other")throw Error("other");
      if(mode==="down"||mode!=="warm"&&calls===1)throw TypeError("offline");
      return {ok:true};
    }};
  const fn=vm.runInNewContext(code.slice(code.indexOf("async function requestAnswer"),code.indexOf("const labels ="))+"\nrequestAnswer",context);
  const req=fn(session.port,session.token,signal.signal,lang);
  if(["changed","cancel","abort","other","down"].includes(mode))await assert.rejects(req);
  else assert.equal((await req).ok,mode!=="http");
  assert.equal(calls,["retry","down"].includes(mode)?2:1);
}
for(const lang of require("../scripts/requested-languages.json").locales)
 test(lang+" local service",async()=>{for(const m of ["retry","warm","down","changed","cancel","abort","http","other"])await exercise(m,lang)});

// A real first question must follow readiness, never an intermediate probe.
for (const lang of require("../scripts/requested-languages.json").locales)
  test(lang+" first request after loading",async()=>{
    let probes=0, sent=0;
    const signal=new AbortController().signal;
    const context={AbortController, Services:{dirsvc:{get:()=>({path:"local"})}},Ci:{},
      PathUtils:{join:path.join},IOUtils:{readJSON:async()=>session},
      setTimeout(fn,ms){if(ms===500)queueMicrotask(fn)},clearTimeout(){},
      fetch:async(url,opt)=>{
        if(!opt.headers){
          assert.equal(opt.body,"{}");
          return {status:++probes<26?503:403};
        }
        assert.equal(probes,26);
        assert.equal(JSON.parse(opt.body).lang,lang);
        sent++;
        return {ok:true};
      }};
    const api=vm.runInNewContext(code.slice(code.indexOf("async function localSession"),code.indexOf("const labels ="))+"\n({localSession,requestAnswer})",context);
    const {port,token}=await api.localSession(signal);
    assert.equal((await api.requestAnswer(port,token,signal,JSON.stringify({lang}))).ok,true);
    assert.equal(sent,1);
  });
