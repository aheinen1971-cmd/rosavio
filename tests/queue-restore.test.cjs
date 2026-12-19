const test=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../media/youtube-background.js'),'utf8');
test('restore only by consent, no private access, no destination from messages',()=>{
 const store=new Map(), sends=[];
 let emit, state;
 const localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const browser={windows:{onRemoved:{addListener(){}}},runtime:{connectNative:()=>({
    onMessage:{addListener(f){emit=f}},onDisconnect:{addListener(){}},disconnect(){},postMessage(m){sends.push(m)}
 })}};
 const boot=()=>vm.runInNewContext(src+';getYouTubeController',{localStorage,browser,URL});
 const get=boot(), a=get(1,false);
 a.subscribe(s=>state=s);
 a.chooseFolder(); assert.deepEqual(Object.keys(sends.at(-1)),['action']);
 emit({type:'folder',path:'/chosen'});assert.equal(state.folder,'/chosen');
 a.inspect('https://youtu.be/11111111111?private=x');
 emit({type:'info',title:'private',choices:[{selector:'best',height:2160,merged:true}]});emit({type:'idle'});
 a.download('best');a.add('https://youtu.be/22222222222');
 assert.equal(store.size,0);a.remember(true);
 const saved=[...store.values()][0];assert.equal(JSON.parse(saved).length,2);assert.doesNotMatch(saved,/chosen|private/);
 get(2,false).remember(false);assert.equal(store.size,1);
 const restart=boot(), priv=restart(3,true);priv.subscribe(s=>state=s);
 priv.remember(true,true);priv.remember(false);assert.ok(!state.restorable&&!state.remembered);assert.equal(store.size,1);
 const b=restart(4,false);b.subscribe(s=>state=s);assert.ok(state.restorable);
 b.remember(true,true);assert.equal(state.queue.length,2);assert.equal(sends.length,3);
 b.next();emit({type:'info',title:'test',choices:[{selector:'new',height:2160,merged:true}]});emit({type:'idle'});
 assert.equal(sends.at(-1).selector,'new');emit({type:'saved',path:'x'});
 assert.equal(JSON.parse([...store.values()][0]).length,1);
 b.remember(false);assert.equal(store.size,0);
});

test('HLS and direct downloads propagate optional save dialog',async()=>{
 const rows=[], calls=[];
 const node=()=>({append(){},prepend(){},remove(){},querySelector(){return {}},addEventListener(){}});
 const document={createElement:node,querySelector:()=>({...node(),content:{firstElementChild:{cloneNode:node}}})};
 const ctx=vm.createContext({document,URL,AbortController,mediaText:k=>k,rows,mediaErrorText:String,
  browser:{downloads:{download:async opts=>{calls.push(opts.saveAs);return 123;}}}});
 vm.runInContext(fs.readFileSync(require.resolve('../media/queue.js'),'utf8'),ctx);
 vm.runInContext('setupDownload=(...args)=>rows.push(args.at(-1));trackDirect=async()=>{};',ctx);
 for(const ask of [true,false]){
   ctx.addDownload('https://example.org/'+ask,'Fixture','',ask);
   ctx.queueDirect('https://example.org/direct'+ask,'video.mp4','Fixture','',ask);
 }
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(rows,[true,false]);assert.deepEqual(calls,[true,false]);
});
