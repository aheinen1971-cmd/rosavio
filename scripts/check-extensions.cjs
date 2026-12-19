const fs=require('fs'),path=require('path'),start=require('./native-session.cjs');
const [binary,root]=process.argv.slice(2),pause=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{let session;try{
 session=await start(path.resolve(binary),path.resolve(root),2871);
 const media=await session.script(`const {AddonManager}=ChromeUtils.importESModule('resource://gre/modules/AddonManager.sys.mjs');let addon,policy;for(let i=0;i<100;i++){addon=await AddonManager.getAddonByID('medien@rosavio.local');policy=WebExtensionPolicy.getByID('medien@rosavio.local');if(addon?.isActive&&policy?.active)break;await new Promise(r=>setTimeout(r,100));}if(!addon?.isBuiltin||!addon.isActive||addon.version!=='2.2.0'||!policy?.active)throw Error('Built-in media sidebar 2.2.0 is missing or inactive');return {id:addon.id,version:addon.version,builtIn:addon.isBuiltin,active:addon.isActive};`);
 if(media?.error||!media?.active)throw Error('Media sidebar package verification failed: '+JSON.stringify(media));
 const nativeGuard=await session.script(`const {NativeManifests}=ChromeUtils.importESModule('resource://gre/modules/NativeManifests.sys.mjs');for(const extension of [{id:'foreign@example.org',isPrivileged:true,rootURI:{spec:'resource://builtin-addons/rosavio-media/'}},{id:'medien@rosavio.local',isPrivileged:false,rootURI:{spec:'resource://builtin-addons/rosavio-media/'}},{id:'medien@rosavio.local',isPrivileged:true,rootURI:{spec:'file:///foreign/'}}]){if(await NativeManifests.lookupManifest('stdio','org.rosavio.video_finder',{extension})!==null)throw Error('Reserved helper accepted foreign origin');}return {passed:true,url:'moz-extension://'+WebExtensionPolicy.getByID('medien@rosavio.local').mozExtensionHostname+'/sidebar.html'};`);
 if(!nativeGuard?.passed)throw Error('Video Finder native origin guard failed: '+JSON.stringify(nativeGuard));
 await session.command('Marionette:SetContext',{value:'content'});
 await session.command('WebDriver:Navigate',{url:nativeGuard.url});
 const filenameUI=await session.script(`const name=document.getElementById('youtube-filename');const label=document.querySelector('label[for=youtube-filename]');if(!name||name.type!=='text'||!label?.textContent.trim())throw Error('Editable video title UI missing');const bg=await browser.runtime.getBackgroundPage();const c=bg.getYouTubeController((await browser.windows.getCurrent()).id);if(typeof c.setFilenameTitle!=='function')throw Error('Filename controller missing');return {passed:true,label:label.textContent};`);
 if(!filenameUI?.passed)throw Error(JSON.stringify(filenameUI));
 const nativeBridge=await session.script(`const api=window.browser;return await new Promise((resolve,reject)=>{const port=api.runtime.connectNative('org.rosavio.video_finder');let ready=false;const timer=setTimeout(()=>{port.disconnect();reject(Error('Bundled helper handshake timed out'));},20000);port.onDisconnect.addListener(()=>{clearTimeout(timer);reject(Error(port.error?.message||'Helper disconnected before reply'));});port.onMessage.addListener(message=>{if(message.type==='ready'){ready=message.editableFilename===true;port.postMessage({action:'inspect',url:'https://example.org/rejected'});}if(message.code==='youtubeRequestRejected'){clearTimeout(timer);resolve({passed:ready,foreignURLRejected:true,editableFilename:ready});port.disconnect();}});});`);
 const savedActions=await session.script(`if(!document.getElementById('youtube-open')?.textContent.trim()||!document.getElementById('youtube-folder')?.textContent.trim())throw Error('Saved action buttons missing');if(!await browser.permissions.contains({permissions:['downloads.open']}))throw Error('Open permission missing');return await new Promise((resolve,reject)=>{const port=browser.runtime.connectNative('org.rosavio.video_finder');let capability=false;const timer=setTimeout(()=>{port.disconnect();reject(Error('Saved actions timeout'));},20000);port.onMessage.addListener(m=>{if(m.type==='ready'){capability=m.savedActions===true;port.postMessage({action:'openVideo',path:'untrusted.exe'});}else if(m.type==='openResult'){clearTimeout(timer);resolve({passed:capability&&m.ok===false,foreignPathRejected:m.ok===false});port.disconnect();}});});`);
 if(!savedActions?.passed)throw Error('Saved actions package check failed: '+JSON.stringify(savedActions));
 const comfort=await session.script(`return !!document.querySelector('#ask-folder') && ['rememberQueue','restoreQueue','clearQueue','youtubeFolder','askVideoFolder'].every(k=>!!browser.i18n.getMessage(k));`);
 if(!comfort)throw Error('Missing Video Finder location control or queue translations');
 const progressUI=await session.script(`const keys=['youtubeDownloadingVideo','youtubeDownloadingAudio','youtubeDownloadingCombined','youtubeWaiting','youtubeRetrying','youtubeVerifying'];if(keys.some(k=>!browser.i18n.getMessage(k)))throw Error('Progress translation missing');const sources={};for(const f of ['youtube-background.js','youtube-sidebar.js']){const r=await fetch(browser.runtime.getURL(f));if(!r.ok)throw Error('Progress source missing');sources[f]=await r.text();}const helper=await new Promise((resolve,reject)=>{const p=browser.runtime.connectNative('org.rosavio.video_finder');const t=setTimeout(()=>{p.disconnect();reject(Error('Progress handshake timeout'));},20000);p.onMessage.addListener(m=>{if(m.type==='ready'){clearTimeout(t);resolve(m.detailedProgress===true);p.disconnect();}});});return {helper,sources,labels:keys.map(k=>browser.i18n.getMessage(k))};`);
 if(!progressUI?.helper)throw Error('Detailed progress helper missing');
 for(const [file,source] of Object.entries(progressUI.sources))if(source.replace(/\r\n/g,'\n')!==fs.readFileSync(path.join(__dirname,'../media',file),'utf8').replace(/\r\n/g,'\n'))throw Error('Progress package source mismatch: '+file);
 delete progressUI.sources;progressUI.passed=true;
 const errorUI=await session.script(`const keys=['downloadDiskFull','downloadSaveDenied','downloadBlocked','downloadRateLimited','downloadIncomplete','downloadToolsMissing','downloadSecure'];if(keys.some(k=>!browser.i18n.getMessage(k)))throw Error('Error translation missing');const sources={};for(const f of ['youtube-background.js','youtube-sidebar.js','queue.js','l10n.js']){const r=await fetch(browser.runtime.getURL(f));if(!r.ok)throw Error('Error source missing');sources[f]=await r.text();}const helper=await new Promise((resolve,reject)=>{const p=browser.runtime.connectNative('org.rosavio.video_finder');const t=setTimeout(()=>{p.disconnect();reject(Error('Error handshake timeout'));},20000);p.onMessage.addListener(m=>{if(m.type==='ready'){clearTimeout(t);resolve(m.detailedErrors===true);p.disconnect();}});});return {helper,sources,labels:keys.map(k=>browser.i18n.getMessage(k))};`);
 if(!errorUI?.helper)throw Error('Detailed errors helper missing');
 for(const [file,source] of Object.entries(errorUI.sources))if(source.replace(/\r\n/g,'\n')!==fs.readFileSync(path.join(__dirname,'../media',file),'utf8').replace(/\r\n/g,'\n'))throw Error('Error package source mismatch: '+file);
 delete errorUI.sources;errorUI.passed=true;
 if(!nativeBridge?.passed){
  await session.command('Marionette:SetContext',{value:'chrome'});
  const diagnostics=await session.script(`return Services.console.getMessageArray().map(x=>x.message).filter(x=>/native app|native manifest|video.finder|PyInstaller|PYI-/i.test(x)).slice(-20);`);
  throw Error('Video Finder native messaging failed: '+JSON.stringify({nativeBridge,diagnostics}));
 }
 await session.command('Marionette:SetContext',{value:'chrome'});
 const menu=await session.script(`await PanelUI.ensureReady();return {present:!!PanelUI.mainView.querySelector('#appMenu-rosavio-extensions'),label:PanelUI.mainView.querySelector('#appMenu-rosavio-extensions')?.getAttribute('label')};`);
 if(!menu.present)throw Error('Rosavio catalogue menu is missing');
 await session.command('Marionette:SetContext',{value:'content'});
 await session.command('WebDriver:Navigate',{url:'about:rosavio-addons'});
 const initial=await session.script(`return {url:location.href,title:document.title,form:!!document.getElementById('search'),manager:document.getElementById('manage')?.getAttribute('href')};`);
 if(initial.url!=='about:rosavio-addons'||!initial.form||initial.manager!=='about:addons')throw Error('Native catalogue page is unavailable');
 await session.script(`document.getElementById('query').value='ublock';document.getElementById('search').requestSubmit();return true;`);
 let results;
 for(let i=0;i<45;i++){
  results=await session.script(`return {status:document.getElementById('status').textContent,links:[...document.querySelectorAll('#results a')].map(a=>a.href)};`);
  if(results.links.length)break;await pause(1000);
 }
 if(!results.links.length||results.links.some(u=>!u.startsWith('https://addons.mozilla.org/')))throw Error('Official extension search failed: '+JSON.stringify(results));
 await session.command('Marionette:SetContext',{value:'chrome'});
 const principal=await session.script(`return {system:gBrowser.selectedBrowser.contentPrincipal.isSystemPrincipal};`);
 if(principal.system)throw Error('Catalogue must not run with browser system privileges');
 fs.mkdirSync(root,{recursive:true});fs.writeFileSync(path.join(root,'report.json'),JSON.stringify({passed:true,media,nativeGuard,nativeBridge,filenameUI,savedActions,progressUI,errorUI,menu,initial,results,unprivileged:true,installationMethod:'official Mozilla page and normal browser permission prompt',installationPromptManuallyTested:false},null,2));
 console.log('Native Rosavio catalogue, official search and unprivileged content passed; installation prompt requires separate verification.');
}finally{if(session)await session.close();}})().catch(e=>{console.error(e);process.exitCode=1});

