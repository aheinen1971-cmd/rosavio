const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
for(const locale of require('../scripts/requested-languages.json').locales)test('YouTube sidebar states in '+locale,async()=>{
 const messages=JSON.parse(fs.readFileSync(path.join(__dirname,'../media/_locales',locale.replaceAll('-','_'),'messages.json'),'utf8'));
 const nodes=new Map();
 const node=()=>({style:{},dataset:{},get options(){return this.children;},setAttribute(key,value){this[key]=value;},hidden:false,disabled:false,textContent:'',value:'',children:[],after(){},before(item){nodes.set("#estimate",item);},append(...children){this.children.push(...children);},addEventListener(){},removeEventListener(){},removeAttribute(k){delete this[k];},replaceChildren(...children){this.children=children;}});
 const document={documentElement:{},querySelectorAll:()=>[],querySelector(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);},createElement:node};
 let update,toolbarClick;let canReadURL=false;const calls=[];
 const controller={subscribe(fn){update=fn;fn({phase:'idle',busy:false,choices:[]});return()=>{};},inspect(url){calls.push(url);},download(){},cancel(){}};
 const events={addListener(){},removeListener(){}};
 const browser={browserAction:{onClicked:{addListener(fn){toolbarClick=fn;},removeListener(){}}},runtime:{async getBackgroundPage(){return {getYouTubeController:()=>controller,videoFinderYouTubeURL:value=> value ? 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' : null};}},windows:{async getCurrent(){return {id:1};}},tabs:{async query(){return [{url:canReadURL ? 'https://youtu.be/aqz-KE-bpKQ' : undefined}];},onActivated:events,onUpdated:events}};
 browser.i18n={getUILanguage:()=>locale,getMessage:key=>messages[key]?.message||''};
 const ctx=vm.createContext({browser,document,URL,window:{addEventListener(){}},mediaNumber:v=>new Intl.NumberFormat(locale).format(v),mediaText:(key,args={})=>{
  assert.ok(messages[key],key);return messages[key].message.replace(/\{(\w+)\}/g,(_,k)=>args[k]||'');
 }});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../media/l10n.js'),'utf8'),ctx);
 await vm.runInContext(fs.readFileSync(path.join(__dirname,'../media/youtube-sidebar.js'),'utf8'),ctx);
 assert.equal(nodes.get('#youtube').hidden,true);canReadURL=true;await toolbarClick();assert.equal(nodes.get('#youtube').hidden,false);
 assert.equal(calls.length,0);nodes.get('#youtube-detect').onclick();assert.equal(calls.length,1);
 for(const [phase,key] of Object.entries({inspecting:'youtubeInspecting',detected:'youtubeDetected',processing:'youtubeProcessing',cancelled:'youtubeCancelled',cleanup:'youtubeCleanup'})){
  update({phase,busy:phase==='inspecting',choices:[]});assert.equal(nodes.get('#youtube-status').textContent,messages[key].message);
 }
 update({phase:'saved',busy:false,choices:[],path:'<unsafe&name>.mkv'});
 assert.ok(nodes.get('#youtube-status').textContent.includes('<unsafe&name>.mkv'));
 update({phase:'error',busy:false,choices:[],code:'unknown'});
 assert.equal(nodes.get('#youtube-status').textContent,messages.youtubeFailed.message);
 for(const code of ['downloadDiskFull','downloadSaveDenied','downloadBlocked','downloadRateLimited','downloadIncomplete','downloadToolsMissing','downloadSecure']){
  update({phase:'error',busy:false,choices:[],code});assert.equal(nodes.get('#youtube-status').textContent,messages[code].message);assert.equal(nodes.get('#youtube-progress').hidden,true);
 }
 // A completed video track is not a completed file: audio restarts its own counter.
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../media/time.js'),'utf8'),ctx);
 update({phase:'downloading',busy:true,queue:['next'],choices:[{selector:'x',estimatedBytes:104857600}],selected:'x',receivedBytes:52428800,speed:1048576,projectedRate:1048576});
 assert.match(nodes.get('#estimate').textContent,/2:30/);
 assert.ok(nodes.get('#estimate').textContent.includes(new Intl.NumberFormat(locale).format(200)+' MiB'));
 update({phase:'downloading',busy:true,choices:[]});
 assert.equal(nodes.get('#estimate').textContent,'');
 for(const [track,key] of [['video','youtubeDownloadingVideo'],['audio','youtubeDownloadingAudio'],['combined','youtubeDownloadingCombined'],['unknown','youtubeDownloading']]){
  update({phase:'downloading',busy:true,choices:[],track,percent:37});
  assert.ok(nodes.get('#youtube-status').textContent.startsWith(messages[key].message));
  assert.equal(nodes.get('#youtube-progress').value,37);
  update({phase:'downloading',busy:true,choices:[],track,percent:37,speed:2100000,eta:75});
  assert.match(nodes.get('#youtube-status').textContent,/1:15/);
  update({phase:'downloading',busy:true,choices:[],track,percent:null,speed:750000,eta:75});
  assert.doesNotMatch(nodes.get('#youtube-status').textContent,/1:15|NaN|undefined/);
 }
 for(const [phase,key] of [['waiting','youtubeWaiting'],['retrying','youtubeRetrying'],['processing','youtubeProcessing'],['verifying','youtubeVerifying']]){
  update({phase,busy:true,choices:[],percent:100});
  assert.equal(nodes.get('#youtube-status').textContent,messages[key].message);
  assert.equal(nodes.get('#youtube-progress').value,undefined);
  assert.equal(nodes.get('#youtube-progress').hidden,false);
  assert.equal(nodes.get('#youtube-result').hidden,true);
  assert.equal(nodes.get('#youtube-save').disabled,true);
  assert.equal(nodes.get('#youtube-cancel').disabled,false);
 }
 update({phase:'saved',busy:false,choices:[],path:'movie.mkv',percent:100});
 assert.equal(nodes.get('#youtube-progress').hidden,true);
 assert.equal(nodes.get('#youtube-result').hidden,false);
});
function fixture(){
 const ports=[];let removed;
 const browser={windows:{onRemoved:{addListener(fn){removed=fn;}}},runtime:{connectNative(name){
  assert.equal(name,'org.rosavio.video_finder');
  const p={sent:[],onMessage:{addListener(fn){p.receive=fn;}},onDisconnect:{addListener(fn){p.disconnected=fn;}},
   postMessage(m){p.sent.push(m);},disconnect(){p.closed=true;p.disconnected();}};
  ports.push(p);return p;
 }}};
 const ctx=vm.createContext({browser,URL});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../media/youtube-background.js'),'utf8'),ctx);
 return {ctx,ports,remove:id=>removed(id)};
}
test('separate tracks, retry, processing and validation never imply saved output',()=>{
 const {ctx,ports}=fixture();const c=ctx.getYouTubeController(1);let state;c.subscribe(s=>state=s);
 c.inspect('https://youtu.be/aqz-KE-bpKQ');const receive=ports[0].receive;
 receive({type:'progress',phase:'downloading',track:'video',percent:99});assert.equal(state.track,'video');assert.equal(state.percent,99);
 receive({type:'progress',phase:'finished',track:'video',percent:100});assert.equal(state.phase,'waiting');assert.equal(state.percent,null);
 receive({type:'progress',phase:'downloading',track:'audio',percent:2});assert.equal(state.track,'audio');assert.equal(state.percent,2);
 receive({type:'retry'});assert.equal(state.phase,'retrying');assert.equal(state.percent,null);assert.equal(state.busy,true);
 receive({type:'progress',phase:'downloading',track:'audio',percent:4});assert.equal(state.phase,'downloading');assert.equal(state.percent,4);
 receive({type:'processing'});assert.equal(state.phase,'processing');assert.equal(state.percent,null);
 receive({type:'processing',stage:'verifying'});assert.equal(state.phase,'verifying');assert.equal(state.percent,null);
 receive({type:'error',code:'youtubeFailed'});receive({type:'idle'});assert.equal(state.phase,'error');assert.equal(state.path,'');
 c.inspect('https://youtu.be/aqz-KE-bpKQ');receive({type:'retry'});c.cancel();assert.equal(ports[0].sent.at(-1).action,'cancel');
 receive({type:'cancelled',cleaned:true});receive({type:'idle'});assert.equal(state.phase,'cancelled');assert.equal(state.busy,false);
});
test('only exact HTTPS YouTube video URLs; no credentials or foreign origins',()=>{
 const {ctx}=fixture();
 for(const url of ['http://youtube.com/watch?v=aqz-KE-bpKQ','https://youtube.com.evil/watch?v=aqz-KE-bpKQ','https://x@youtube.com/watch?v=aqz-KE-bpKQ','https://youtube.com/playlist?list=x'])assert.equal(ctx.videoFinderYouTubeURL(url),null);
 assert.equal(ctx.videoFinderYouTubeURL('https://youtu.be/aqz-KE-bpKQ'),'https://www.youtube.com/watch?v=aqz-KE-bpKQ');
});
test('no automatic native connection; explicit detection, quality allowlist and duplicate guard',()=>{
 const {ctx,ports}=fixture();const c=ctx.getYouTubeController(1);let state;c.subscribe(s=>state=s);
 assert.equal(ports.length,0);c.inspect('https://youtu.be/aqz-KE-bpKQ');assert.equal(ports.length,1);
 assert.equal(c.inspect('https://youtu.be/aqz-KE-bpKQ'),false);
 ports[0].receive({type:'info',title:'<script>not HTML</script>',choices:[{selector:'18',height:360,merged:false}]});
 ports[0].receive({type:'idle'});assert.equal(state.title,'<script>not HTML</script>');
 assert.equal(c.download('--exec'),false);assert.equal(c.download('18'),true);
 assert.equal(ports[0].sent.at(-1).selector,'18');assert.equal(c.download('18'),false);
 c.cancel();assert.equal(ports[0].sent.at(-1).action,'cancel');
});
test('sidebar reopening preserves job, window close disconnects only its own helper',()=>{
 const {ctx,ports,remove}=fixture();const a=ctx.getYouTubeController(1),b=ctx.getYouTubeController(2);
 a.inspect('https://youtu.be/aqz-KE-bpKQ');b.inspect('https://youtu.be/aqz-KE-bpKQ');
 assert.equal(ctx.getYouTubeController(1),a);let updates=0;const off=a.subscribe(()=>updates++);off();
 ports[0].receive({type:'progress',percent:15,phase:'downloading'});assert.equal(updates,1);
 remove(1);assert.ok(ports[0].closed);assert.ok(!ports[1].closed);
});
test('lost helper clears busy, late success is not replaced by cancel-request status',()=>{
 const {ctx,ports}=fixture();const c=ctx.getYouTubeController(1);let state;c.subscribe(s=>state=s);
 c.inspect('https://youtu.be/aqz-KE-bpKQ');ports[0].receive({type:'saved',path:'fixture'});c.cancel();assert.equal(state.phase,'saved');
 ports[0].error={message:'missing'};ports[0].disconnected();assert.equal(state.busy,false);assert.equal(state.code,'youtubeHelperUnavailable');
});

test('successful save restores detected title for the next quality without another scan',()=>{
 const {ctx,ports}=fixture();const c=ctx.getYouTubeController(1);let state;c.subscribe(s=>state=s);
 c.inspect('https://youtu.be/aqz-KE-bpKQ');
 const port=ports[0];
 port.receive({type:'info',title:'Original 🌹',choices:[{selector:'18',height:360,merged:false},{selector:'22',height:720,merged:false}]});
 port.receive({type:'idle'});c.setFilenameTitle('First copy');c.download('18');
 assert.equal(port.sent.at(-1).filenameTitle,'First copy');
 port.receive({type:'saved',path:'First copy.mp4'});port.receive({type:'idle'});
 assert.equal(state.filenameTitle,undefined);assert.equal(state.path,'First copy.mp4');
 c.download('22');assert.equal(port.sent.at(-1).filenameTitle,'Original 🌹');
});

test('editable title survives reopen, freezes during download and resets on new detection',()=>{
 const {ctx,ports}=fixture();const c=ctx.getYouTubeController(1);let state;c.subscribe(s=>state=s);
 c.inspect('https://youtu.be/aqz-KE-bpKQ');
 ports[0].receive({type:'info',title:'Original title',choices:[{selector:'18',height:360,merged:false}]});
 ports[0].receive({type:'idle'});
 c.setFilenameTitle('Mein Titel 🌹');
 assert.equal(state.filenameTitle,'Mein Titel 🌹');
 c.subscribe(s=>state=s)();assert.equal(state.filenameTitle,'Mein Titel 🌹');
 c.download('18');assert.equal(ports[0].sent.at(-1).filenameTitle,'Mein Titel 🌹');
 assert.equal(c.setFilenameTitle('late change'),false);
 ports[0].receive({type:'idle'});c.inspect('https://youtu.be/aqz-KE-bpKQ');
 assert.equal(state.filenameTitle,undefined);
 ports[0].receive({type:'info',title:'Next title',choices:[{selector:'18',height:360,merged:false}]});
 ports[0].receive({type:'idle'});c.setFilenameTitle('  ');c.download('18');
 assert.equal(ports[0].sent.at(-1).filenameTitle,'Next title');
});

test('specific failure survives helper disconnect and unknown failures remain generic',()=>{
 const {ctx,ports}=fixture();const c=ctx.getYouTubeController(1);let state;c.subscribe(s=>state=s);c.inspect('https://youtu.be/aqz-KE-bpKQ');
 ports[0].receive({type:'error',code:'downloadDiskFull'});ports[0].receive({type:'failed'});ports[0].disconnected();assert.equal(state.code,'downloadDiskFull');assert.equal(state.busy,false);
});
