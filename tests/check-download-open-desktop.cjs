// Original package, real downloads and real desktop dispatch. No API replacements.
const fs=require('fs'),path=require('path'),http=require('http'),cp=require('child_process');
const start=require('../scripts/native-session.cjs');
const [binary,output,build]=process.argv.slice(2),root=path.resolve(output);
fs.mkdirSync(root,{recursive:true});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const report={passed:false,build,checks:[],originalPackage:true};
(async()=>{let s,server;try{
 s=await start(path.resolve(binary),path.join(root,'profile'),2983);
 async function js(code){const r=await s.script(code);if(r?.error)throw Error(r.error);return r;}
 let requestedAt=0;
 async function click(selector){const result=await s.command('WebDriver:FindElement',{using:'css selector',value:selector});const e=result.value||result;requestedAt=Date.now();await s.command('WebDriver:ElementClick',{id:e['element-6066-11e4-a52e-4f735466cecf']});}
 async function until(code,seconds=45){for(let i=0;i<seconds*2;i++){const r=await js(code);if(r)return r;await pause(500);}throw Error('Timeout: '+code);}
 const identity=await js(`return {buildID:Services.appinfo.appBuildID,flatpak:Services.env.get('FLATPAK_ID')};`);
 if(identity.buildID!==build)throw Error('Wrong candidate');report.identity=identity;
 const url=await until(`return WebExtensionPolicy.getByID('medien@rosavio.local')?.active?WebExtensionPolicy.getByID('medien@rosavio.local').getURL('sidebar.html'):null;`);
 // Optional permission granted only in this isolated QA profile, never personal settings.
 await js(`const {ExtensionPermissions}=ChromeUtils.importESModule('resource://gre/modules/ExtensionPermissions.sys.mjs');const ext=WebExtensionPolicy.getByID('medien@rosavio.local').extension;await ExtensionPermissions.add(ext.id,{permissions:[],origins:['http://127.0.0.1/*']},ext);return true;`);
 await s.command('Marionette:SetContext',{value:'content'});
 await s.command('WebDriver:Navigate',{url});
 const fixture=path.resolve(__dirname,'fixtures/video-finder/video.ts');
 const mp4=path.join(root,'neutral.mp4');
 cp.execFileSync('ffmpeg',['-v','error','-i',fixture,'-c','copy','-y',mp4]);
 server=http.createServer((req,res)=>{if(req.url==='/neutral.m3u8'){res.setHeader('Content-Type','application/vnd.apple.mpegurl');res.end('#EXTM3U\n#EXT-X-TARGETDURATION:2\n#EXTINF:1,\n/neutral.ts\n#EXT-X-ENDLIST\n');}else{res.setHeader('Content-Type',req.url.endsWith('.mp4')?'video/mp4':'video/mp2t');res.end(fs.readFileSync(req.url.endsWith('.mp4')?mp4:fixture));}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 async function observed(label,target,isFolder){
  if(!process.env.ROSAVIO_DESKTOP_RECEIPTS)throw Error('Independent desktop receipt required');
  for(let i=0;i<80;i++){
   const rows=fs.existsSync(process.env.ROSAVIO_DESKTOP_RECEIPTS)?fs.readFileSync(process.env.ROSAVIO_DESKTOP_RECEIPTS,'utf8').trim().split('\n').filter(Boolean).map(x=>JSON.parse(x)):[];
   const match=rows.find(x=>x.receivedAt>=requestedAt&&x.windowRealized&&x.folder===isFolder&&(isFolder?path.basename(x.path)===path.basename(path.dirname(target)):x.sha256===require('crypto').createHash('sha256').update(fs.readFileSync(target)).digest('hex')));
   if(match){report.checks.push({label,target,desktopReceipt:match,passed:true});return;}await pause(250);
  }throw Error('No desktop receipt for '+label);
 }
 for(const kind of ['direct','hls']){
  if(kind==='direct')await js(`renderRow({url:${JSON.stringify(origin+'/neutral.mp4')},name:'neutral.mp4',title:'Rosavio desktop direct'},document.querySelector('#list'));return true;`);
  else await js(`const bg=await browser.runtime.getBackgroundPage();const q=await bg.getQueue((await browser.windows.getCurrent()).id);q.addDownload(${JSON.stringify(origin+'/neutral.m3u8')},'Rosavio desktop HLS');return true;`);
  const selector=kind==='direct'?'#list li:last-child button':'main article:last-child .save';
  if(kind==='hls')await until(`const e=[...document.querySelectorAll('main .save')].find(e=>!e.hidden&&!e.disabled);if(e)e.id='desktop-hls-save';return !!e;`);
  await click(kind==='hls'?'#desktop-hls-save':selector);
  const result=await until(`const d=await browser.downloads.search({orderBy:['-startTime'],limit:1});return d[0]?.state==='complete'&&d[0].filename.includes(${JSON.stringify(kind==='direct'?'Rosavio desktop direct':'Rosavio desktop HLS')})?d[0]:null;`);
  await until(`return [...document.querySelectorAll('main button')].some(e=>e.textContent===mediaText('openVideo'));`);
  for(const [key,folder] of [['openVideo',false],['openFolder',true]]){
   await js(`document.querySelector('#desktop-current-action')?.removeAttribute('id');const a=[...document.querySelectorAll('main button')].filter(e=>e.textContent===mediaText(${JSON.stringify(key)}));a.at(-1).id='desktop-current-action';return true;`);
   await click('#desktop-current-action');
   await observed(kind+' '+key,result.filename,folder);
  }
 }
 await js(`const bg=await browser.runtime.getBackgroundPage();bg.getYouTubeController((await browser.windows.getCurrent()).id).inspect('https://www.youtube.com/watch?v=aqz-KE-bpKQ');return true;`);
 const currentState=`const bg=await browser.runtime.getBackgroundPage();const c=bg.getYouTubeController((await browser.windows.getCurrent()).id);let nativeState;c.subscribe(x=>nativeState=x)();`;
 const detected=await until(currentState+`if(nativeState.phase==='error')throw Error(nativeState.code);return nativeState.phase==='detected'&&!nativeState.busy?nativeState:null;`,180);
 const quality=detected.choices.find(x=>x.selector==='18');if(!quality)throw Error('Neutral combined test quality missing');
 await js(`const bg=await browser.runtime.getBackgroundPage();const c=bg.getYouTubeController((await browser.windows.getCurrent()).id);c.setFilenameTitle('Rosavio desktop native');c.download('18');return true;`);
 const saved=await until(currentState+`if(nativeState.phase==='error')throw Error(nativeState.code);return nativeState.phase==='saved'&&!nativeState.busy?nativeState:null;`,300);
 for(const [id,folder] of [['youtube-open',false],['youtube-folder',true]]){await click('#'+id);await observed('native '+id,saved.path,folder);}
 report.passed=true;report.completedAt=new Date().toISOString();
}catch(e){report.error=String(e);console.error(e);process.exitCode=1;if(s)try{report.ui=await s.script(`return document.body.innerText;`);}catch{}}finally{if(s)await s.close();server?.close();fs.writeFileSync(path.join(root,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));}})();
