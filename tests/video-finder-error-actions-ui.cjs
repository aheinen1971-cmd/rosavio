const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('C:/Users/armin/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'../media'),out=process.env.ROSAVIO_QA_OUT||path.resolve(__dirname,'evidence/error-actions-ui');
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
 const file=path.join(root,new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep)){res.writeHead(403);return res.end();}
 if(req.url==='/vf-test.mp4'){res.setHeader('Content-Type','video/mp4');return res.end(fs.readFileSync(path.join(__dirname,'fixtures/video-finder/video.mp4')));}
 if(req.url==='/blocked.m3u8'){res.writeHead(403);return res.end();}
 if(req.url==='/neutral.m3u8'){res.setHeader('Content-Type','application/vnd.apple.mpegurl');return res.end('#EXTM3U\n#EXTINF:1,\n/neutral.ts\n#EXT-X-ENDLIST');}
 if(req.url==='/neutral.ts')return res.end(fs.readFileSync(path.join(__dirname,'fixtures/video-finder/video.ts')));
 if(!fs.existsSync(file)){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css': 'application/javascript');res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;const report=[];
 try{
 browser=await chromium.launch({headless:true,channel:'msedge'});
 for(const locale of require('../scripts/requested-languages.json').locales){
  const messages=JSON.parse(fs.readFileSync(path.join(root,'_locales',locale.replaceAll('-','_'),'messages.json')));
  const context=await browser.newContext({viewport:{width:320,height:900}});
  const errors=[];const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(({locale,messages,source})=>{
   const ev=()=>({addListener(){},removeListener(){}});
   window.sent=[];window.saved=[];window.opened=[];window.resumed=[];
   window.browser={i18n:{getUILanguage:()=>locale,getMessage:k=>messages[k]?.message||''},
    windows:{getCurrent:async()=>({id:1}),onRemoved:ev()},browserAction:{onClicked:ev()},
    tabs:{query:async()=>[{id:1,url:'https://youtu.be/aqz-KE-bpKQ'}],onActivated:ev(),onUpdated:ev()},
    scripting:{executeScript:async()=>[]},permissions:{request:async()=>true,contains:async()=>true},
    downloads:{download:async v=>{window.saved.push(v);return window.saved.length;},search:async()=>[window.testFile||{state:'complete',filename:'C:/Downloads/Film 🌹.mp4'}],resume:async id=>{window.resumed.push(id);window.testFile={state:'complete',filename:'neutral.mp4'};},open:id=>{window.opened.push(['open',id]);return window.failOpen?Promise.reject(Error('missing')):Promise.resolve();},show:id=>window.opened.push(['folder',id]),onChanged:ev(),showDefaultFolder(){}},
    runtime:{getBackgroundPage:async()=>window,connectNative:()=>({onMessage:{addListener:f=>window.receive=f},onDisconnect:ev(),postMessage:m=>window.sent.push(m)})}};
   (0,eval)(source);
   let queued;
   window.getQueue=()=>queued ||= new Promise(resolve=>{
    const frame=document.createElement('iframe');frame.hidden=true;frame.src='queue.html';frame.onload=()=>resolve(frame.contentWindow);document.body.append(frame);
   });
  },{locale,messages,source:fs.readFileSync(path.join(root,'youtube-background.js'),'utf8')});
  await page.goto(`http://127.0.0.1:${server.address().port}/sidebar.html`);
  assert.deepEqual(await page.evaluate(async()=>{
    const q=await getQueue();
    const direct=n=>q.queueDirect('https://example.org/'+n,n+'.mp4',n,'https://example.org/');
    const first=direct('one');
    const pause=q.document.querySelector('main section button:last-child');
    pause.click();
    const second=direct('two');
    const third=direct('three');
    q.document.querySelector('main section:last-child button').click();
    await new Promise(r=>setTimeout(r,20));
    if(q.saved.length || pause.textContent!==q.browser.i18n.getMessage('resumeJob')) throw Error('Paused queue advanced');
    pause.click();
    await Promise.all([first,second,third]);
    const names=q.saved.map(x=>x.filename);
    q.saved.length=0;
    q.document.querySelector('main').replaceChildren();
    return names;
  }),['one.mp4','two.mp4']);
  assert.equal(await page.evaluate(()=>sent.length),0,'never retries or inspects automatically');
  await require('./beta-video-design.cjs')(page,locale,messages,out);
  await page.locator('#youtube-detect').click();
  await page.evaluate(()=>{receive({type:'info',title:'Neutral film',choices:[{selector:'18',height:360,merged:false}]});receive({type:'idle'});});
  await page.locator('#youtube-filename').fill('My edited title');
  await page.locator('#youtube-save').click();
  await page.evaluate(()=>{receive({type:'error',code:'youtubeNetwork'});receive({type:'idle'});});
  const retry=page.locator('#youtube .error-actions button');
  assert.equal(await retry.textContent(),messages.downloadRetry.message);
  assert.equal(await page.locator('#youtube .error-actions a').getAttribute('href'),'https://www.youtube.com/watch?v=aqz-KE-bpKQ');
  assert.equal(await page.locator('#youtube .error-actions a').textContent(),messages.downloadOpenPage.message);
  const before=await page.evaluate(()=>sent.length);
  await retry.click();assert.equal(await page.evaluate(()=>sent.length),before+1);
  assert.equal(await page.evaluate(()=>sent.at(-1).filenameTitle),'My edited title');
  assert.equal(await page.locator('#youtube .error-actions button').count(),0,'busy state removes retry');
  await page.evaluate(()=>{receive({type:'error',code:'youtubeQualityChanged'});receive({type:'idle'});});
  await retry.click();assert.equal(await page.evaluate(()=>sent.at(-1).action),'inspect');
  await page.evaluate(()=>{receive({type:'info',title:'New server title',choices:[{selector:'22',height:720,merged:false}]});receive({type:'idle'});});
  assert.equal(await page.locator('#youtube-filename').inputValue(),'My edited title');
  for(const code of ['youtubeLogin','downloadBlocked','downloadRateLimited','downloadSecure','downloadToolsMissing']){
   await page.evaluate(code=>{receive({type:'error',code});receive({type:'idle'});},code);
   assert.equal(await retry.count(),0,code);assert.equal(await page.locator('#youtube .error-actions a').count(),1);
   assert.equal(await page.locator('#youtube-status').textContent(),messages[code].message);
  }
  await page.evaluate(async()=>{const q=await getQueue();q.addDownload(location.origin+'/blocked.m3u8','Neutral blocked video','https://example.org/neutral');});
  await page.waitForFunction(()=>document.querySelector('main .error-actions a'));
  assert.ok(await page.locator('main .restart').isHidden());
  assert.equal(await page.locator('main .error-actions a').getAttribute('href'),'https://example.org/neutral');
  await page.evaluate(async()=>{const q=await getQueue();q.testFile={state:'interrupted',error:'NETWORK_DISCONNECTED',canResume:true,totalBytes:100,bytesReceived:35};await q.trackDirect(9,'Neutral direct video','https://example.org/direct');});
  const resume=page.locator('main .error-actions button');
  assert.equal(await resume.textContent(),messages.resumeJob.message);
  assert.equal(await page.locator('main section').last().locator('progress').evaluate(p=>p.position),0.35);
  await resume.evaluate(b=>{b.click();b.click();});
  await page.waitForFunction(async()=>JSON.stringify((await getQueue()).resumed)==='[9]');
  assert.equal(await page.locator('main .error-actions button').count(),0);
  await page.evaluate(async()=>{const q=await getQueue();q.testFile={state:'interrupted',error:'SERVER_FORBIDDEN',canResume:true};await q.trackDirect(10,'Blocked direct video','javascript:alert(1)');});
  assert.equal(await page.locator('main .error-actions button').count(),0);
  await page.evaluate(async()=>{const q=await getQueue();q.testFile={state:'interrupted',error:'NETWORK_TIMEOUT',canResume:true};await q.trackDirect(11,'Cancelled','https://example.org');q.testFile={state:'interrupted',error:'USER_CANCELED',canResume:false};});
  await resume.click();
  await page.waitForFunction(()=>!document.querySelector('main .error-actions button'));
  assert.deepEqual(await page.evaluate(async()=>(await getQueue()).resumed),[9]);
  assert.equal(await page.locator('a[href^="javascript:"]').count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.dir),['ar','he'].includes(locale)?'rtl':'ltr');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'320px overflow '+locale);
  assert.deepEqual(errors,[]);
  await page.screenshot({path:path.join(out,locale+'.png'),fullPage:true});
  report.push({locale,passed:true});await context.close();
 }
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2));
 console.log('PASS 20 DOM languages: contextual retry, edited filename, busy guard, no blocked/certificate/login retry, safe page links, HLS/direct actions, RTL/320px');
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
