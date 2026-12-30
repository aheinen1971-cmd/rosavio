const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const read=f=>fs.readFileSync(require.resolve('../'+f),'utf8');
const words=Object.fromEntries(read('beta/control/plus.txt').trim().split(/\r?\n/).map(line=>{const [key,...v]=line.split('|');return [key,v];}));
const library=read('beta/control/beta-plus.js').replace("null /*PLUS_WORDS*/",JSON.stringify(words))
 .replace("return {mount,studioText,", "return {mount,checkable,duplicateGroups,idle,live,sleep,apply,studioText,");
const window={addEventListener(){}},gBrowser={tabs:[],selectedTab:null};
let sleepMode=30;
let awake='';
const Services={prefs:{getIntPref:(k,d)=>k.endsWith('.sleep')?sleepMode:d,
 getStringPref:(k,d)=>k==='browser.rosavio.beta.plus.awake'?awake:d}};
const api=vm.runInNewContext(library,{window,gBrowser,Services,URL,setTimeout,clearTimeout});
const Child=vm.runInNewContext(read('beta/control/RosavioPlusChild.sys.mjs').replace('export class','class')+';RosavioPlusChild',{JSWindowActorChild:class{}});
const sort=vm.runInNewContext(read('media/beta-sort.js')+';sortedVideoPath',{window:{},URL});
function fixture(text){
 const actor=new Child();
 actor.document={location:{protocol:'https:'},readyState:'complete',body:{},hidden:true,hasFocus:()=>false,designMode:'off',querySelector:()=>null,
 createTreeWalker(){
 const rows=[['private',true],['invisible',false,false],[text,false,true]].map(([data,protectedField,visible])=>({data,nodeType:3,parentElement:{closest:()=>protectedField,checkVisibility:()=>visible}}));
 return {nextNode:()=>rows.shift()};
 }};
 return actor;
}
function makeTab(){
 const global={getActor:()=>({sendQuery:async()=>true})};
 return {lastAccessed:Date.now()-4000000,hasAttribute:()=>false,linkedBrowser:{isConnected:true,currentURI:{spec:'https://example.test/'},browsingContext:{currentWindowGlobal:global}}};
}
test('search and localization across all 20 locales',()=>{
 const locales=JSON.parse(read('scripts/requested-languages.json')).locales;
 assert.equal(locales.length,20);
 for(const locale of locales){
  assert.equal(words[locale].length,26);
  assert.ok(words[locale].every(x=>x.trim()));
  const term=words[locale][4], a=fixture('Start '+term+' 🌹');
  const search=value=>a.receiveMessage({name:'RosavioPlus:Find',data:{term:value,locale}});
  assert.equal(search(term).match,true);
  assert.doesNotMatch(search(term).excerpt,/private|invisible/);
  assert.equal(search('private').match,false);
  assert.equal(search('x'.repeat(161)),null);
  a.document.location.protocol='about:';
  assert.equal(search(term),null);
 }
});
test('idle guard protects edits, forms, foreground and audio',()=>{
 const actor=fixture('visible');
 const idle=()=>actor.receiveMessage({name:'RosavioPlus:Idle'});
 assert.equal(idle(),true);
 actor.document.querySelector=()=>({});assert.equal(idle(),false);
 actor.document.querySelector=()=>null;actor.handleEvent({type:'input',isTrusted:true});
 assert.equal(idle(),false);
 for(const key of ['selected','pinned','splitView','multiselected','closing','hidden']){
   const tab=makeTab();tab[key]=true;assert.ok(!api.idle(tab,Date.now(),30));
 }
 for(const key of ['pending','busy','sharing','muted','soundplaying','pictureinpicture','attention']){
   const tab=makeTab();tab.hasAttribute=k=>key===k;assert.ok(!api.idle(tab,Date.now(),30));
 }
 const tab=makeTab();
 assert.ok(!api.idle(tab,Date.now(),0));
 assert.ok(!api.idle(tab,Date.now(),120));
 assert.ok(api.idle(tab,Date.now(),30));
 tab.linkedBrowser.hasBeforeUnload=true;assert.ok(!api.idle(tab,Date.now(),30));
});
test('awake list protects exact hosts, including changes while checking',async()=>{
 const tab=makeTab();let discarded=0;
 gBrowser.tabs=[tab];gBrowser.discardBrowser=()=>discarded++;
 try{
  awake='other.test,example.test';
  await api.sleep();assert.equal(discarded,0);
  awake='sub.example.test';
  await api.sleep();assert.equal(discarded,1);
  tab.linkedBrowser.browsingContext.currentWindowGlobal.getActor=()=>({sendQuery:async()=>{awake='example.test';return true;}});
  await api.sleep();assert.equal(discarded,1);
 }finally{awake='';gBrowser.tabs=[];}
});
test('sleep rechecks after async navigation, only one discard, off is inert',async()=>{
 const tab=makeTab();gBrowser.tabs=[tab,makeTab()];let calls=0;
 gBrowser.discardBrowser=()=>calls++;
 await api.sleep();assert.equal(calls,1);
 sleepMode=0;await api.sleep();assert.equal(calls,1);sleepMode=30;
 gBrowser.tabs=[tab];
 tab.linkedBrowser.browsingContext.currentWindowGlobal.getActor=()=>({sendQuery:async()=>{tab.selected=true;return true;}});
 await api.sleep();assert.equal(calls,1);
 assert.equal(await api.restTab(tab),false);
 const candidate=makeTab();gBrowser.tabs=[candidate];
 assert.equal(await api.restTab(candidate),true);assert.equal(calls,2);
 candidate.pinned=true;assert.equal(await api.restTab(candidate),false);
});
test('bookmark duplicate matching preserves query/fragment; restricted check targets',()=>{
 const all=['https://example.org','https://example.org/','https://example.org/?id=4','https://example.org/#a','javascript:x'];
 const tree={children:[{children:all.map(uri=>({uri}))}]},before=JSON.stringify(tree);
 const rows=api.duplicateGroups(tree);
 assert.equal(rows[0][1].length,2);assert.equal(rows.length,3);assert.equal(JSON.stringify(tree),before);
 assert.equal(api.checkable(all[0]),true);
 for(const url of ['http://example.org','https://localhost/','https://127.0.0.1/','https://[::1]/','https://router.local/','https://a:b@example.org','https://example.org:9000/',all[2],all[3]])assert.ok(!api.checkable(url));
});
test('direct and HLS folders use safe names, local date, preserve manual selection',()=>{
 for(const [locale,strings] of Object.entries(words)){
  const name=strings[4]+'.mp4';
  assert.equal(sort(name,'https://Media.example.org/v?q=a',false,'site'),'Video Finder/media.example.org/'+name);
  assert.equal(sort(name,'',false,'date',new Date(2026,1,3)),'Video Finder/2026-02-03/'+name);
  assert.equal(sort(name,'https://media.example.org/',true,'site'),name);
  assert.equal(sort(name,'https://media.example.org/',false,'off'),name);
  for(const unsafe of ['file:///tmp','https://CON.example/','https://a:b@example.org','../foo'])assert.equal(sort(name,unsafe,false,'site'),name);
 }
 assert.equal(sort(undefined,'https://example.org',false,'site'),undefined);
});
test('private windows register no theme or timer',()=>{
 vm.runInNewContext(library,{window:{addEventListener:(k,fn)=>fn()},PrivateBrowsingUtils:{isWindowPrivate:()=>true}});
});

test("Page preview excludes forms, hidden text, frames, private inputs and internal pages",()=>{
 const a=fixture("Rosavio   42");
 a.browsingContext={parent:null};
 const capture=()=>a.receiveMessage({name:"RosavioPlus:Page"});
 assert.equal(capture(),null);
 a.document.hidden=false;
 assert.equal(capture(),"Rosavio 42");
 a.browsingContext.parent={};assert.equal(capture(),null);
 a.browsingContext.parent=null;a.document.designMode="on";assert.equal(capture(),null);
 a.document.designMode="off";a.document.location.protocol="about:";assert.equal(capture(),null);
 const b=fixture("a".repeat(3999)+"💙");
 b.browsingContext={parent:null};b.document.hidden=false;
 assert.equal(b.receiveMessage({name:"RosavioPlus:Page"}),"a".repeat(3999));
});
test("Every control label, gesture and confirmation is bundled in all 20 locales",()=>{
 const rows=read("beta/control/center.txt").trim().split(/\r?\n/).map(x=>x.split("|"));
 const langs=JSON.parse(read("scripts/requested-languages.json")).locales;
 assert.deepEqual(rows.map(x=>x[0]).sort(),langs.sort());
 for(const [lang,...items] of rows){
   assert.equal(items.length,52,lang);
   assert.ok(items.every(t=>t.trim()),lang);
   assert.equal(items[41].split("%").length,2,lang);
   assert.ok(items[26].includes("60")&&items[28].includes("HTTPS"),lang);
 }
 const markup=read("beta/control/options.html")+read("beta/control/placement.html");
 assert.deepEqual(Array.from(markup.matchAll(/data-center="(\d+)"/g),m=>Number(m[1])),Array.from({length:29},(_,i)=>i));
});

test('Beta menu, downloads and comparison labels in every locale',()=>{
 const rows=read('beta/control/extra.txt').trim().split(/\r?\n/).map(x=>x.split('|'));
 assert.deepEqual(rows.map(x=>x[0]).sort(),Object.keys(words).sort());
 for(const row of rows){assert.equal(row.length,11);assert(row.every(x=>x.trim()))}
});
test('Reading position stays bounded and does not report background tabs',()=>{
 const c=new Child(),w={scrollY:37,scrollMaxY:100};
 c.document={location:{protocol:'https:'},readyState:'complete',defaultView:w};
 const pos=()=>c.receiveMessage({name:'RosavioPlus:Position'});
 assert.equal(pos(),37);w.scrollY=101;assert.equal(pos(),100);
 w.scrollY=-1;assert.equal(pos(),0);c.document.hidden=true;assert.equal(pos(),null);
});
