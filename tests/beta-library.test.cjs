const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const read=file=>fs.readFileSync(require.resolve("../"+file),"utf8");
const lib=read("beta/control/beta-library.js");
const api=vm.runInNewContext(lib.slice(0,lib.indexOf('window.addEventListener("load"'))+"return {layout,groups,eligible,validate,labels,titleGroups,topics};})();",{URL});
const tab=(id,changes={})=>({linkedBrowser:{currentURI:{spec:"https://site.test/"+id}},hasAttribute:()=>false,getAttribute:()=>"0",...changes});
test("no cross-container grouping or changes to protected tabs",()=>{
 const protectedTabs=[{closing:true},{hidden:true},{pinned:true},{group:{}},{splitView:{}},{hasAttribute:()=>true}].map((props,i)=>tab(i,props));
 const isolated=tab("other",{getAttribute:()=>"2"});
 const first=tab(1),second=tab(2);
 const sets=api.groups([first,isolated,...protectedTabs,second]);
 assert.equal(sets.length,1);assert.equal(sets[0].length,2);
 assert.equal(sets[0][0].tab,first);assert.equal(sets[0][1].tab,second);
});
test("snapshot validation rejects unsafe URLs, bad dates and overflow",()=>{
 const pack=(url,n=1,at=1)=>JSON.stringify([{at,urls:Array(n).fill(url)}]);
 for(const url of ["https://user:pw@example.org/","data:text/html,test","file:///tmp/x","javascript:alert(0)","chrome://browser/","about:config",null,"https://a.org/"+"x".repeat(4096)])
   assert.throws(()=>api.validate(pack(url)));
 assert.throws(()=>api.validate(pack("https://a.org/",21)));
 assert.throws(()=>api.validate(pack("https://a.org/",1,-1)));
 assert.throws(()=>api.validate(JSON.stringify(Array(11).fill({at:1,urls:["https://a.org/"]}))));
 assert.equal(api.validate(pack("https://a.org/",20))[0].urls.length,20);
});
test("editor preserves recovery and rejects unexpected commands",()=>{
 for(const raw of ["null","oops","[3,3]","[3,4]","[99]"])assert.equal(api.layout(raw).join(),"0,2,3,7");
 assert.equal(api.layout("[]").length,0);assert.equal(api.layout("[3,2]").join(),"3,2");
});
test("private windows never register menus",()=>{
 const window={addEventListener:(type,fn)=>fn()};
 vm.runInNewContext(lib,{window,PrivateBrowsingUtils:{isWindowPrivate:()=>true}});
});
test("20 complete locale rows and no accidental English menu fallback",()=>{
 const locales=Object.keys(JSON.parse(read("scripts/rosavio-pages/rosavio-locales.json")));
 assert.equal(locales.length,20);
 for(const locale of locales){
  const words=api.labels[locale.split("-")[0]].split("|");
  assert.ok(api.topics[locale.split("-")[0]]);
  const sample=locale==='ja'?'旅行':locale==='ko'?'여행':locale==='ar'?'السفر':locale==='he'?'טיולים':'Rosavio';
  const site=(name,id)=>tab(0,{label:sample,linkedBrowser:{currentURI:{spec:'https://'+name+'.test/'}},getAttribute:()=>id});
  const suggestions=api.titleGroups([site('one','0'),site('two','0'),site('three','1')],locale);
  assert.equal(suggestions.length,1);assert.equal(suggestions[0].rows.length,2);
  assert.equal(words.length,13);assert.ok(words.every(w=>w.trim().length));
 }
});
test("video history contains only completed basenames, private sessions excluded",()=>{
 for(const priv of [true,false]){
  let emit;
  const browser={windows:{onRemoved:{addListener(){}}},runtime:{connectNative:()=>({
   onMessage:{addListener(fn){emit=fn}},onDisconnect:{addListener(){}},disconnect(){},postMessage(){}
  })}};
  const get=vm.runInNewContext(read("media/youtube-background.js")+";getYouTubeController",{browser,URL,localStorage:{getItem:()=>null}});
  const a=get(1,priv);
  a.inspect("https://youtu.be/11111111111");
  emit({type:"info",title:"Test",choices:[{selector:"best",height:2160,merged:true}]});emit({type:"idle"});
  a.download("best");assert.equal(a.recentNames().length,0);
  emit({type:"saved",path:"C:\\sample\\Rose.mp4"});
  assert.equal(a.recentNames().join(),priv?"":"Rose.mp4");
  if(!priv){
   for(let i=0;i<55;i++)emit({type:"saved",path:"/tmp/clip"+i+".mp4"});
   assert.equal(a.recentNames().length,50);assert.equal(a.recentNames()[0],"clip54.mp4");
  }
 }
});

require("./beta-amo.test.cjs");
