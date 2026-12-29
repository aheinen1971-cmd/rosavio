// SPDX-License-Identifier: MPL-2.0
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),vm=require("vm");
const read=file=>fs.readFileSync(require.resolve("../"+file),"utf8");
const actor=read("scripts/rosavio-pages/RosavioWorkspaceParent.sys.mjs").replace(/^import .*$/gm,"").replace("export class","class");
function profile(){
  let stored="{}",priv=false;
  const Parent=vm.runInNewContext(actor+"\nRosavioWorkspaceParent",{
    JSWindowActorParent:class{},PrivateBrowsingUtils:{isWindowPrivate:()=>priv},
    Services:{prefs:{getStringPref:()=>stored,setStringPref:(key,v)=>{assert.equal(key,"rosavio.beta.polar.home");stored=v}}}
  });
  const a=new Parent();
  a.manager={documentURI:{spec:"about:rosavio-home"}};
  a.browsingContext={currentWindowGlobal:a.manager,top:{embedderElement:{documentGlobal:{}}}};
  return {a,private:()=>priv=true,stored:()=>JSON.parse(stored),send:data=>a.receiveMessage({name:"RosavioWorkspace:Polar",data})};
}
test("Studio saves only bounded settings and merges independent choices",()=>{
  const p=profile();p.send({theme:1,motion:false,first:2,welcomed:true});
  p.send({theme:8,motion:0,first:-1,glow:55,url:"ignored",welcomed:"no"});
  p.send({glow:101});p.send({glow:0.1});
  assert.deepEqual(p.stored(),{theme:1,motion:false,first:2,welcomed:true,glow:55});
});
for(const mode of ["private","frame","notes","stale"])test("No studio persistence in "+mode,()=>{
  const p=profile();
  if(mode==="private")p.private();
  if(mode==="frame")p.a.browsingContext.parent={};
  if(mode==="notes")p.a.manager.documentURI.spec="about:rosavio-notes";
  if(mode==="stale")p.a.browsingContext.currentWindowGlobal={};
  p.send({first:2});assert.deepEqual(p.stored(),{});
});
test("Studio labels match the twenty Aurora locales",()=>{
 const text=read("beta/control/home-search.js"),labels=JSON.parse(text.split("const studioLabels = ")[1].split(";")[0]);
 const languages=read("beta/control/aurora.txt").trim().split(/\r?\n/);
 assert.equal(languages.length,20);
 for(const l of languages){
   const [lang,,,motion,...themes]=l.split("|"),row=labels[lang.split("-")[0]];
   assert.equal(row.length,9);assert.ok(row.every(s=>s.trim()));assert.deepEqual(row.slice(5),[motion,...themes]);
 }
});
