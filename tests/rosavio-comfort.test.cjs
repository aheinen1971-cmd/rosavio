const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8');
const page=f=>read('scripts/rosavio-pages/'+f);
test('keep five previous trails, reject stale writes, isolate notes and survive damaged history',async()=>{
 const files=new Map();
 const ctx={URL,TextEncoder,JSWindowActorParent:class{},PathUtils:{join:(_,n)=>n},PrivateBrowsingUtils:{isWindowPrivate:()=>false},
 IOUtils:{exists:async f=>files.has(f),readJSON:async f=>structuredClone(files.get(f)),stat:async f=>({size:JSON.stringify(files.get(f)).length}),writeJSON:async(f,d)=>files.set(f,structuredClone(d))}};
 const Actor=vm.runInNewContext(page('RosavioWorkspaceParent.sys.mjs').replace(/^import .*;$/m,'').replace('export class','class')+'\nRosavioWorkspaceParent',ctx);
 const actor=new Actor();actor.manager={documentURI:{spec:'about:rosavio-notes'}};actor.browsingContext={top:{embedderElement:{documentGlobal:{}}}};
 const call=(workspace)=>actor.receiveMessage({name:'RosavioWorkspace:'+(workspace?'Save':'Read'),data:{workspace,includeHistory:true}});
 const base={notes:'private note',links:[]};
 const trail=i=>({name:String(i),current:0,steps:[{url:'https://example.org/#:~:text=x',quote:'x',note:'ok'}]});
 for(let i=0;i<8;i++)await call({...base,revision:i,trail:trail(i)});
 await assert.rejects(call({...base,revision:0}));
 const state=await call({...base,revision:8});
 assert.equal(state.history.map(x=>x.trail.name).join(),'7,6,5,4,3');
 assert(!JSON.stringify(state.history).includes('private note'));
 const restored=await call({...base,revision:9,trail:state.history[2].trail});
 assert.equal(restored.trail.name,'5');
 files.set('rosavio-workspace.json.trails',[{}]);
 assert.equal((await call()).historyError,true);
 await assert.rejects(call({...base,revision:10}));
 assert.equal((await call()).trail.name,'5');
});
const locales=JSON.parse(page('rosavio-workspace-locales.json'));
assert.equal(Object.keys(locales).length,20);
for(const lang of Object.keys(locales))test('offline voice, selection, queue and labels '+lang,async()=>{
 const dict=vm.runInNewContext(page('rosavio-workspace-l10n.js')+'\nRosavioWorkspaceL10n').forLocale(lang);
 const messages=JSON.parse(read('media/_locales/'+lang.replace('-','_')+'/messages.json'));
 for(const key of ['Automatische Sicherungen','Offline vorlesen','Vorlesen stoppen','Vorlesen nicht möglich. Lokale Stimme und Text prüfen.']){
  assert(locales[lang][key]);assert.equal(dict.text(key),locales[lang][key]);
 }
 const child=vm.runInNewContext(page('RosavioReadAloudChild.sys.mjs').replace('export class','class')+'\nRosavioReadAloudChild',{JSWindowActorChild:class{}});
 const a=new child();Object.assign(a,{browsingContext:{},document:{location:{protocol:'https:'},documentElement:{lang},querySelector:()=>({innerText:'article'})},contentWindow:{getSelection:()=> 'chosen'}});
 const actor={getActor:()=>({sendQuery:name=>a.receiveMessage({name})})};
 const browser={browsingContext:{currentWindowGlobal:actor}};
 let spoken,warning;
 const synth={getVoices:()=>[{lang,localService:false},{lang,localService:true}],speak:s=>spoken=s,cancel:()=>spoken=null};
 const context={window:{addEventListener(){},speechSynthesis:synth,SpeechSynthesisUtterance:class{constructor(t){this.text=t}}},document:{addEventListener(){}},gBrowser:{selectedBrowser:browser},Services:{prompt:{alert:(w,t,msg)=>warning=msg}},rosavioToolText:dict.text};
 const tools=vm.runInNewContext(page('rosavio-tools-menu.js').slice(page('rosavio-tools-menu.js').indexOf('var RosavioTools ='))+'\nRosavioTools',context);
 await tools.readAloud(browser);assert.equal(spoken.text,'chosen');assert(spoken.voice.localService);
 tools.stopReading();assert.equal(spoken,null);
 a.contentWindow.getSelection=()=>'';await tools.readAloud(browser);assert.equal(spoken.text,'article');spoken.onend();
 synth.getVoices=()=>[{lang,localService:false}];spoken=null;await tools.readAloud(browser);assert(!spoken);assert(warning);
 let btn;const q=vm.runInNewContext(read('media/queue.js')+'\n({enqueue,pauseControl})',{document:{createElement:()=>({remove(){}})},mediaText:k=>messages[k].message});
 const c=new AbortController(),order=[];
 const gate=q.pauseControl({append:b=>btn=b},c.signal);assert(btn.textContent);btn.onclick();assert.equal(btn.textContent,messages.resumeJob.message);
 const first=q.enqueue(c.signal,async()=>{await gate.wait();order.push(1)});
 const second=q.enqueue(c.signal,()=>order.push(2));
 await new Promise(setImmediate);assert.equal(order.length,0);btn.onclick();await Promise.all([first,second]);assert.deepEqual(order,[1,2]);
 btn.onclick();const stopped=gate.wait();c.abort();await assert.rejects(stopped);
});
