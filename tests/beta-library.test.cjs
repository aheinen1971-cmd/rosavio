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
  const url="https://www.youtube.com/watch?v=11111111111";
  a.rememberFrame(url,"data:image/jpeg;base64,AAAA");
  a.rememberFrame(url,"https://invalid.example/a.jpg");
  a.download("best");assert.equal(a.recentNames().length,0);
  emit({type:"saved",path:"C:\\sample\\Rose.mp4"});
  assert.equal(a.recentNames().join(),priv?"":"Rose.mp4");
  assert.equal(a.recentCard("Rose.mp4")?.src,priv?undefined:"data:image/jpeg;base64,AAAA");
  assert.equal(a.revisit("Rose.mp4","https://invalid.example"),false);
  if(!priv){
   for(let i=0;i<55;i++)emit({type:"saved",path:"/tmp/clip"+i+".mp4"});
   assert.equal(a.recentNames().length,50);assert.equal(a.recentNames()[0],"clip54.mp4");
   assert.equal(a.recentCard("Rose.mp4"),null);
   emit({type:"idle"});assert.notEqual(a.revisit("clip54.mp4",url),false);
  }
 }
});

require("./beta-amo.test.cjs");
const fsDesk=require('node:fs'),vmDesk=require('node:vm');
test('desk labels cover the twenty full locales and match the five tools',()=>{
 const pathDesk=require('node:path');
 const readDesk=f=>fsDesk.readFileSync(pathDesk.join(__dirname,'..',f),'utf8');
 const code=readDesk('beta/control/beta-library.js');
 const rows=JSON.parse(code.split('const translations = (')[1].split(');')[0]);
 const locales=JSON.parse(readDesk('scripts/requested-languages.json')).locales;
 assert.equal(locales.length,20);
 for(const l of locales){
  const words=rows[l.split('-')[0]].split('|');
  assert.equal(words.length,18);assert(words.every(x=>x.trim()));assert.equal(new Set(words.slice(0,5)).size,5);
 }
});
test('gestures ignore short, diagonal, stale, synthetic and modified drags and protect pinned tabs',()=>{
 const code=fsDesk.readFileSync(require('node:path').join(__dirname,'../beta/control/beta-library.js'),'utf8');
 const events=[],browser={currentURI:{spec:'https://example.org/'},browsingContext:{currentWindowGlobal:{}},canGoBack:true,canGoForward:true,goBack:()=>events.push('back'),goForward:()=>events.push('forward')};
 const tab={hasAttribute:()=>false};
 const ctx={config:"test.",gBrowser:{selectedBrowser:browser,selectedTab:tab,tabs:[tab,{}],removeTab:()=>events.push('close')},window:{},tools:[],Services:{prefs:{getBoolPref:()=>true},prompt:{confirm:()=>true}},document:{getElementById:()=>null},cleanURL:s=>new URL(s),BrowserCommands:{reload:()=>events.push('reload')}};
 vmDesk.runInNewContext(code.slice(code.indexOf('let origin=null'),code.indexOf('const resetDrag=')),ctx);
 function drag(x,y,extra={}){
  const e={button:2,isTrusted:true,target:browser,timeStamp:1,screenX:0,screenY:0};
  ctx.gesture({...e,type:'mousedown'});ctx.gesture({...e,type:'mouseup',screenX:x,screenY:y,...extra});
 }
 drag(-100,0,{isTrusted:false});drag(120,0,{altKey:true});drag(120,0,{timeStamp:4000});drag(60,0);drag(90,80);
 tab.pinned=true;drag(0,120);tab.pinned=false;assert.deepEqual(events,[]);
 drag(-120,0);drag(120,0);drag(0,-120);drag(0,120);
 assert.deepEqual(events,['back','forward','reload','close']);
});

test("assistant topic output is inert, unique, bounded and never selects unknown tabs",()=>{
 const topics=vm.runInNewContext(lib.slice(0,lib.indexOf('window.addEventListener("load"'))+"return readTopics;})();",{URL});
 const group=(ids,name='Garten')=>({name,ids}),parse=rows=>topics(JSON.stringify(rows),4);
 assert.deepEqual(JSON.parse(JSON.stringify(parse([group([1,4])]))),[group([0,3])]);
 for(const rows of [[group([2,2])],[group([1,2]),group([2,3])],[group([0,2])],[group([1,5])],[group([2.5,4])],[group([2,3],'<img>')],[group([1,2],'\u202e')],{},[group([2])]])assert.throws(()=>parse(rows));
});
test("all Beta tools have complete translations and parse in the assembled library",()=>{
 const rows=read('beta/control/atelier.txt').trim().split(/\r?\n/).map(x=>x.split('|'));
 assert.deepEqual(rows.map(x=>x[0]),JSON.parse(read('scripts/requested-languages.json')).locales);
 for(const row of rows){assert.equal(row.length,25);assert(row.every(x=>x.trim()));assert.equal(new Set(row.slice(2,10)).size,8)}
 const code=read('beta/control/atelier.js').replace("null /*ATELIER*/",JSON.stringify(Object.fromEntries(rows.map(([k,...v])=>[k,v]))));
 new vm.Script(lib.replace("/*ATELIER_CODE*/",code));
});
test("pause resumes only media that was playing and stayed connected",async()=>{
 const Actor=vm.runInNewContext(read('beta/control/RosavioPlusChild.sys.mjs').replace('export class','class')+';RosavioPlusChild',{JSWindowActorChild:class{}});
 const a=new Actor(),item=paused=>({paused,isConnected:true,pause(){this.paused=true},async play(){this.paused=false}});
 const items=[item(false),item(true),item(false)];
 a.document={location:{protocol:'https:'},readyState:'complete',querySelectorAll:()=>items};
 a.receiveMessage({name:'RosavioPlus:Break'});assert(items.every(i=>i.paused));
 items[2].isConnected=false;a.receiveMessage({name:'RosavioPlus:Resume'});
 assert.deepEqual(items.map(i=>i.paused),[false,true,true]);
});

test("offline grouping retains separate numeric IDs in every language and rejects untrusted extra numbers",async()=>{
 const code=read("beta/control/assistant.js");
 const verify=code.slice(code.indexOf("  function verifyAnswer"),code.indexOf("\n  }",code.indexOf("  function verifyAnswer"))+4);
 const topic=code.slice(code.indexOf("  window.rvLocalTopics"),code.indexOf("  const w = labels[lang]"));
 const languages=read("beta/control/atelier.txt").trim().split(/\r?\n/).map(x=>x.split('|'));
 for(const [lang,...words] of languages){
  let reply,received;
  const runner=(data)=>{received=data;return {text:reply,clipped:false}};
  const globals={lang,window:{},offline:runner,localSession:()=>({port:3000,token:"a".repeat(64)}),
    requestAnswer:(_port,_token,_signal,body)=>({ok:true,json:()=>runner(JSON.parse(body))})};
  vm.runInNewContext(verify+topic,globals);
  const titles=words.slice(1,5);
  reply=JSON.stringify([{name:words[0],ids:[1,3]}]);
  assert.equal(await globals.window.rvLocalTopics(titles,{}),reply);
  assert.equal(received.lang,lang);
  assert.deepEqual(JSON.parse(received.text).map(x=>x.title),titles);
  reply='[{"name":"X","ids":[1,99]}]';
  await assert.rejects(globals.window.rvLocalTopics(titles,{}));
  reply='invalid';await assert.rejects(globals.window.rvLocalTopics(titles,{}));
 }
});
test("Beta studio: preserve named groups and reject unrelated or duplicated addresses",()=>{
 const urls=["https://site.test/a","https://site.test/b"];
 const saved=groups=>api.validate(JSON.stringify([{at:123,urls,groups}]));
 assert.equal(saved([{name:"Orion",urls}])[0].groups[0].name,"Orion");
 assert.throws(()=>saved([{name:"X",urls:["https://else.test/"]}]));
 assert.throws(()=>saved([{name:"X",urls},{name:"Y",urls}]));
 assert.equal(api.eligible([tab("a",{group:{}})],true).length,1);
 assert.equal(api.eligible([tab("a",{group:{},pinned:true})],true).length,0);
});
test("Beta studio: edit a local topic and revalidate tabs before grouping in each language",async()=>{
 const source=read("beta/control/atelier.js");
 const code=source.slice(source.indexOf("function themes(box)"),source.indexOf("async function report(box)"));
 const lines=read("beta/control/studio28.txt").trim().split(/\r?\n/);assert.equal(lines.length,20);
 for(const line of lines){
  const [locale,...blueText]=line.split("|");assert.equal(blueText.length,9);assert.ok(blueText.every(x=>x.trim()));
  const nodes=[],tabs=[tab("a",{label:"one"}),tab("b",{label:"two"})],groups=[];
  const add=(tag,parent,value)=>{const el={tag,value,setAttribute(k,v){this[k]=v},remove(){},replaceChildren(){}};nodes.push(el);return el};
  const action=(parent,text,fn)=>{const el=add("button",parent,text);el.run=fn;return el};
  const themes=vm.runInNewContext(code+";themes",{blueText,action,add,rows:()=>api.eligible(tabs),valid:r=>!r.tab.closing,
   w:[],body:{},t:[],AbortController,MutationObserver:class{observe(){}disconnect(){}},setTimeout,clearTimeout,
   window:{rvLocalTopics:async()=>"[group]"},readTopics:()=>[{name:"topic",ids:[0,1]}],gBrowser:{addTabGroup:(tabs,opt)=>groups.push(opt.label)}});
  themes({isConnected:true});nodes.filter(x=>x.type==="checkbox").forEach(x=>x.checked=true);
  await nodes.find(x=>x.run).run();const field=nodes.find(x=>x.maxLength===60);
  assert.equal(field["aria-label"],blueText[5]);field.value="  "+locale+"  ";
  const create=nodes.filter(x=>x.run).at(-1);tabs[1].closing=true;assert.throws(()=>create.run());
  tabs[1].closing=false;create.run();assert.deepEqual(groups,[locale]);
 }
});
