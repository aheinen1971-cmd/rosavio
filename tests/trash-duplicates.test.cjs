const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8');
const page=f=>read('scripts/rosavio-pages/'+f);
const words=JSON.parse(page('rosavio-workspace-locales.json'));
const trail=i=>({name:String(i),current:0,steps:[{url:'https://example.org/#:~:text=x',quote:'x',note:'ok'}]});
for(const [locale,dict] of Object.entries(words))test(locale+' trash, restore, swap, remove, video and tab labels',()=>{
 const t=vm.runInNewContext(page('rosavio-workspace-l10n.js')+';RosavioWorkspaceL10n').forLocale(locale).text;
 for(const k of ['In den Papierkorb','Papierkorb (letzte 5)','Wiederherstellen','Aus dem Papierkorb entfernen?','Doppelte Tabs','Zum nächsten doppelten Tab wechseln']){
   assert.ok(dict[k]);assert.equal(t(k),dict[k]);
 }
 const messages=JSON.parse(read('media/_locales/'+locale.replace('-','_')+'/messages.json'));
 for(const k of ['alreadySaved','repeatVideo','alreadyQueued'])assert.ok(messages[k].message);
 const bin={rows:[],replaceChildren(){this.rows=[]},append(x){this.rows.push(x)}};
 const data={notes:'keep',links:[]},src=page('rosavio-workspace.js');
 const ctx=vm.createContext({data,t,busy:false,changed(){},render(){ctx.renderTrash()},confirm:()=>true,
  $:id=>id==='trail-trash'?bin:{addEventListener(){}},
  document:{createElement:()=>({dataset:{},addEventListener(k,f){this[k]=f},append(...buttons){this.buttons=buttons}})}});
 vm.runInContext(src.slice(src.indexOf('function trailButton'),src.indexOf('function renderNavigation')),ctx);
 for(let i=0;i<6;i++){data.trail=trail(i);ctx.editStep(0,0)}
 assert.equal(data.trash.map(x=>x.name).join(),'5,4,3,2,1');
 data.trail=trail(9);ctx.confirm=()=>false;bin.rows[1].buttons[0].click();assert.equal(data.trail.name,'9');
 ctx.confirm=()=>true;bin.rows[1].buttons[0].click();assert.deepEqual(data.trail,trail(4));assert.equal(data.trash[0].name,'9');
 for(let i=0;i<5;i++)bin.rows[0].buttons[1].click();
 assert.equal(data.trash,undefined);assert.equal(data.notes,'keep');
});
test('tab navigation groups exact URLs by container without closing anything',async()=>{
 const tab=(spec,id='')=>({linkedBrowser:{currentURI:{spec}},getAttribute:()=>id});
 const a=tab('https://x.test/'),b=tab('https://x.test/'),c=tab('https://x.test/','2');
 const gBrowser={visibleTabs:[a,c,tab('about:blank'),tab('about:blank'),tab('https://x.test/#a'),b],selectedTab:c};
 const src=page('rosavio-tools-menu.js');
 const tools=vm.runInNewContext(src.slice(src.indexOf('var RosavioTools ='),src.indexOf("document.addEventListener('command'"))+';RosavioTools',{gBrowser});
 assert.equal(tools.duplicateTabs().length,2);
 for(const expected of [a,b,a]){await tools.execute('duplicates');assert.equal(gBrowser.selectedTab,expected)}
 b.closing=true;assert.equal(tools.duplicateTabs().length,0);
});
test('direct queue, failure isolation and bounded memory',()=>{
 const c=vm.createContext({});
 vm.runInContext(read('media/queue.js').split('let tail')[0],c);
 vm.runInContext("jobs.set('a',{})",c);assert.equal(c.downloadStatus('a'),'active');
 c.rememberVideo('b');assert.equal(c.downloadStatus('b'),'saved');assert.equal(c.downloadStatus('b?id=2'),'');
 for(let i=0;i<100;i++)c.rememberVideo(String(i));assert.equal(c.downloadStatus('b'),'');
});
test('YouTube only after successful save, same video, quality and window',()=>{
 let send;
 const browser={runtime:{connectNative:()=>({onMessage:{addListener:f=>send=f},onDisconnect:{addListener(){}},postMessage(){}})},windows:{onRemoved:{addListener(){}}}};
 const c=vm.createContext({URL,browser});vm.runInContext(read('media/youtube-background.js'),c);
 const ctl=c.getYouTubeController(1);
 ctl.inspect('https://youtu.be/01234567890');send({type:'info',choices:[{selector:'hd'}]});send({type:'idle'});
 assert.ok(ctl.download('hd'));send({type:'failed'});assert.equal(ctl.alreadySaved('hd'),false);
 send({type:'idle'});ctl.download('hd');send({type:'saved',path:'mock'});send({type:'idle'});
 assert.ok(ctl.alreadySaved('hd'));assert.equal(ctl.alreadySaved('4k'),false);
 ctl.inspect('https://www.youtube.com/watch?v=01234567890');assert.ok(ctl.alreadySaved('hd'));
 assert.equal(c.getYouTubeController(2).alreadySaved('hd'),false);
});
test('HLS duplicate requires a second click before assembly',async()=>{
 const nodes={},row={querySelector:s=>nodes[s]??={dataset:{},value:''}};
 const ctx=vm.createContext({AbortController,mediaText:k=>k,mediaPlan:()=>({}),readList:async()=>[],variantsOf:()=>[]});
 vm.runInContext(read('media/queue.js'),ctx);
 const url='https://example.test/a.m3u8';
 ctx.rememberVideo(JSON.stringify([url,'']));
 ctx.setupDownload(row,url,'test',url);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(nodes['.save'].disabled,false);
 await nodes['.save'].onclick();
 assert.equal(nodes['.status'].textContent,'alreadySaved');
 assert.equal(nodes['.save'].disabled,false);
 let calls=0;
 ctx.pauseControl=()=>({finish(){}});
 ctx.enqueue=async()=>{calls++};
 await nodes['.save'].onclick();
 assert.equal(calls,1);
});
test('trash survives reopening and rejects malformed entries',async()=>{
 const files=new Map();
 const ctx={URL,TextEncoder,JSWindowActorParent:class{},PathUtils:{join:(_,n)=>n},PrivateBrowsingUtils:{isWindowPrivate:()=>false},
 IOUtils:{exists:async f=>files.has(f),readJSON:async f=>structuredClone(files.get(f)),stat:async f=>({size:JSON.stringify(files.get(f)).length}),writeJSON:async(f,d)=>files.set(f,structuredClone(d))}};
 const Actor=vm.runInNewContext(page('RosavioWorkspaceParent.sys.mjs').replace(/^import .*;$/m,'').replace('export class','class')+'\nRosavioWorkspaceParent',ctx);
 const actor=new Actor();actor.manager={documentURI:{spec:'about:rosavio-notes'}};actor.browsingContext={top:{embedderElement:{documentGlobal:{}}}};
 const call=(workspace)=>actor.receiveMessage({name:'RosavioWorkspace:'+(workspace?'Save':'Read'),data:{workspace,includeHistory:true}});
 const base={notes:'private note',links:[]};
 const trail=i=>({name:String(i),current:0,steps:[{url:'https://example.org/#:~:text=x',quote:'x',note:'ok'}]});
 await call({...base,revision:0,trash:[trail(1)]});
 assert.equal((await call()).trash[0].steps[0].note,'ok');
 await assert.rejects(call({...base,revision:1,trash:Array(6).fill(trail(2))}));
 const bad=trail(3);bad.steps[0].url='javascript:alert(1)';
 await assert.rejects(call({...base,revision:1,trash:[bad]}));
 assert.equal((await call()).trash[0].name,'1');
 assert.equal((await call()).notes,base.notes);
});
