const {test}=require("node:test");
const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const code=fs.readFileSync(require.resolve("../beta/control/rosavio-control-host.js"),"utf8").split("window.RosavioControlHost =")[0];
const origin="https://addons.mozilla.org";
const beta="Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:162.0) Gecko/20100101 RosavioBeta/162.0.2";
function request(site=origin,userAgent=beta,type=6,same=true){
  let obs,close,result;
  const window={addEventListener(name,fn){assert.equal(name,"unload");close=fn}};
  const Services={obs:{addObserver(o,t){assert.equal(t,"http-on-modify-request");obs=o},
    removeObserver(o,t){assert.equal(obs,o);assert.equal(t,"http-on-modify-request");obs=null}}};
  vm.runInNewContext(code,{Services,window,Ci:{nsIContentPolicy:{TYPE_DOCUMENT:6}}});
  obs.observe({QueryInterface(){return this},URI:{prePath:site},
    loadInfo:{externalContentPolicyType:type,browsingContext:{topChromeWindow:same?window:null}},
    getRequestHeader(){return userAgent},setRequestHeader(...args){result=args}});
  close();assert.equal(obs,null);return result;
}
test("Beta AMO document uses the actual Gecko version",()=>{
 for(const rv of ["162.0","163.0"]){
 const ua=beta.replace("162.0)",rv+")");
 assert.deepEqual(request(origin,ua),["User-Agent",ua.replace("RosavioBeta/162.0.2","Firefox/"+rv),false]);
 }
});
test("No compatibility change outside the official catalogue",()=>{
 for(const site of ["http://addons.mozilla.org","https://addons.mozilla.org.example.org",origin+":444","https://www.mozilla.org"])assert.equal(request(site),undefined);
 assert.equal(request(origin,beta,3),undefined);
 assert.equal(request(origin,beta,6,false),undefined);
 for(const ua of ["Custom/1",beta.replace("RosavioBeta","Rosavio"),beta.replace("RosavioBeta","Firefox")])assert.equal(request(origin,ua),undefined);
});
