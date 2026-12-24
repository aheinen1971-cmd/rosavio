// MPL-2.0. Linux Beta adaptation of test-unix-update.cjs.
const fs=require('fs'),path=require('path'),http=require('http'),crypto=require('crypto');
const start=require('./native-session.cjs');
const [oldPackageArg,releaseArg,platform]=process.argv.slice(2);
if(platform!=='linux-x64')throw Error('Invalid platform');
const releaseDir=path.resolve(releaseArg),r=JSON.parse(fs.readFileSync(path.join(releaseDir,'release.json')));
if(r.platform!==platform||!r.signatureVerified||!r.tamperNegativeTestPassed)throw Error('Unsigned or wrong-platform update');
const mar=path.resolve('linux-out',r.file);
if(path.basename(r.file)!==r.file||fs.statSync(mar).size!==r.size||crypto.createHash('sha512').update(fs.readFileSync(mar)).digest('hex')!==r.hashValue)throw Error('MAR metadata mismatch');
const root=path.join(releaseDir,'local-update'),pkg=path.join(root,'rosaviobeta');
if(fs.existsSync(root))throw Error('Use a fresh isolated update directory');
fs.mkdirSync(root,{recursive:true});fs.cpSync(path.resolve(oldPackageArg),pkg,{recursive:true});
const resources=pkg;
const binary=path.join(pkg,'rosaviobeta');
const workspaceTest=process.env.ROSAVIO_CHECK_WORKSPACE==='1';
const browserPagesTest=process.env.ROSAVIO_CHECK_BROWSER_PAGES==='1';
const profile=path.join(root,'profile'),pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
// Seed a v1 eight-slot file only in the fresh, disposable upgrade profile.
fs.mkdirSync(profile, {recursive:true});
const legacy = {version:1, revision:7, slots:Array(8).fill(null)};
legacy.slots[7] = {name:"Rosavio QA",steps:[{action:"notes"}]};
const actionFile = path.join(profile,"rosavio-actions.json");
fs.writeFileSync(actionFile,JSON.stringify(legacy),{flag:"wx"});
const expectedURL='https://raw.githubusercontent.com/aheinen1971-cmd/rosavio/rosavio-linux-beta-feed/rosavio-beta-linux-x64.xml';
const launch=()=>start(binary,profile,2865);
let session,server;
(async()=>{try{
 server=http.createServer((req,res)=>{
   if(req.url==='/update.xml'){
     res.setHeader('Content-Type','text/xml');res.end(`<?xml version="1.0"?><updates><update type="minor" displayVersion="${r.appVersion}" appVersion="${r.appVersion}" platformVersion="${r.appVersion}" buildID="${r.buildID}"><patch type="complete" URL="http://127.0.0.1:8878/package.mar" hashFunction="SHA512" hashValue="${r.hashValue}" size="${r.size}"/></update></updates>`);
   }else if(req.url==='/package.mar'){res.setHeader('Content-Length',r.size);fs.createReadStream(mar).pipe(res);}
   else{res.writeHead(404);res.end();}
 });await new Promise(resolve=>server.listen(8878,'127.0.0.1',resolve));
 session=await launch();
 const before=await session.script('return {name:Services.appinfo.name,buildID:Services.appinfo.appBuildID,updateURL:Services.appinfo.updateURL,processDir:Services.dirsvc.get("CurProcD",Ci.nsIFile).path,updateRoot:Services.dirsvc.get("UpdRootD",Ci.nsIFile).path};');
 if(before.name!=='RosavioBeta'||before.buildID>=r.buildID||before.updateURL!==expectedURL)throw Error('Invalid baseline: '+JSON.stringify(before));
 const workspaceBefore=workspaceTest?await require('./check-workspace-state.cjs')(session,root,'seed'):null;
 const seed=await session.script(`const {PlacesUtils}=ChromeUtils.importESModule('resource://gre/modules/PlacesUtils.sys.mjs');Services.prefs.setBoolPref('remote.prefs.recommended',false);Services.prefs.setBoolPref('media.hardware-video-decoding.enabled',false);Services.prefs.setCharPref('browser.toolbars.bookmarks.visibility','always');await PlacesUtils.bookmarks.insert({parentGuid:PlacesUtils.bookmarks.toolbarGuid,title:'Rosavio update test',url:'https://example.com/rosavio'});const folder=await PlacesUtils.bookmarks.insert({parentGuid:PlacesUtils.bookmarks.toolbarGuid,title:'Preserved folder',type:PlacesUtils.bookmarks.TYPE_FOLDER});await PlacesUtils.bookmarks.insert({parentGuid:folder.guid,title:'Child bookmark',url:'https://example.org/rosavio'});Services.prefs.savePrefFile(null);return await PlacesUtils.promiseBookmarksTree(PlacesUtils.bookmarks.toolbarGuid);`);
 await session.close();session=null;
  fs.mkdirSync(path.join(resources,'distribution'),{recursive:true});
  fs.writeFileSync(path.join(resources,'distribution/policies.json'),JSON.stringify({policies:{AppUpdateURL:'http://127.0.0.1:8878/update.xml',AppAutoUpdate:true}}));
 session=await launch();
 const check=await session.script(`if(Services.prefs.getBoolPref('app.update.MARSignatureVerificationDisabled',false))throw Error('Signature verification disabled');const checker=Cc['@mozilla.org/updates/update-checker;1'].getService(Ci.nsIUpdateChecker);const url=await checker.wrappedJSObject.getUpdateURL(checker.BACKGROUND_CHECK);Services.ww.openWindow(null,'chrome://browser/content/aboutDialog.xhtml','RosavioUpdateTest','chrome,dialog=no',null);return {url};`);
 if(check.url!==('http://127.0.0.1:8878/update.xml'))throw Error('Local policy not applied');
 let status='';for(let i=0;i<300;i++){const file=path.join(before.updateRoot,'updates/0/update.status');if(fs.existsSync(file))status=fs.readFileSync(file,'utf8').trim();if(status.startsWith('failed'))throw Error(status);if(['pending','applied'].includes(status))break;await pause(1000);}
 if(!['pending','applied'].includes(status)){
  const diagnostic=await session.script(`const manager=Cc['@mozilla.org/updates/update-manager;1'].getService(Ci.nsIUpdateManager);const service=Cc['@mozilla.org/updates/update-service;1'].getService(Ci.nsIApplicationUpdateService);const windows=[];for(const w of Services.wm.getEnumerator(null)){const url=w.document?.documentURI;if(url?.includes('aboutDialog'))windows.push({url,text:w.document.documentElement.textContent?.slice(-10000)});}return {serviceState:service.state,canCheck:service.canCheckForUpdates,activeState:manager.activeUpdate?.state,readyState:manager.readyUpdate?.state,downloadingState:manager.downloadingUpdate?.state,windows};`);
  fs.writeFileSync(path.join(releaseDir,'update-timeout-diagnostic.json'),JSON.stringify({status,check,before,diagnostic},null,2));
  throw Error('Native download timed out: '+JSON.stringify({status,diagnostic}));
 }
 await session.close();session=null;await pause(1500);
 session=await launch();
 const after=await session.script(`await window.delayedStartupPromise;const {PlacesUtils}=ChromeUtils.importESModule('resource://gre/modules/PlacesUtils.sys.mjs');return {processDir:Services.dirsvc.get('CurProcD',Ci.nsIFile).path,toolbarUI:{hidden:document.getElementById('PersonalToolbar').hidden,collapsed:document.getElementById('PersonalToolbar').collapsed},name:Services.appinfo.name,version:Services.appinfo.version,buildID:Services.appinfo.appBuildID,locale:Services.locale.appLocaleAsBCP47,updateURL:Services.appinfo.updateURL,signatureDisabled:Services.prefs.getBoolPref('app.update.MARSignatureVerificationDisabled',false),video:Services.prefs.getBoolPref('media.hardware-video-decoding.enabled'),toolbar:Services.prefs.getCharPref('browser.toolbars.bookmarks.visibility'),bookmarks:await PlacesUtils.promiseBookmarksTree(PlacesUtils.bookmarks.toolbarGuid)};`);
 const stable=tree=>JSON.stringify(tree,(k,v)=>['dateAdded','lastModified'].includes(k)?undefined:v);
 if(after.name!=='RosavioBeta'||after.buildID!==r.buildID||after.version!==r.appVersion||after.locale!=='de'||after.updateURL!==expectedURL||after.signatureDisabled||after.video!==false||after.toolbar!=='always'||stable(seed)!==stable(after.bookmarks))throw Error('Updated identity/profile verification failed: '+JSON.stringify(after));
 const migrated = await session.script(`
   const {RosavioActionsParent: actions} = ChromeUtils.importESModule("resource:///actors/RosavioActionsParent.sys.mjs");
   const names = await actions.names(window);
   return names.length === 32 && names[7] === "Rosavio QA" && names.filter(Boolean).length === 1 &&
     !!document.getElementById("key_rosavioAction32");
 `);
 if(migrated!==true || fs.readFileSync(actionFile,"utf8")!==JSON.stringify(legacy))
   throw Error("Legacy actions lost or written before save");
 await require("../beta/check-ublock.cjs")(session,"de");
 let workspaceAfter=null;
 if(workspaceTest){workspaceAfter=await require('./check-workspace-state.cjs')(session,root,'verify');await require('./check-workspace.cjs')(session,path.join(releaseDir,'local-workspace-check'));}
 if(browserPagesTest)await require('./check-browser-pages.cjs')(session,path.join(releaseDir,'local-browser-pages-check'));
 await require("../beta/blocker-health.cjs").run(session);
 await session.close();session=null;
 fs.unlinkSync(path.join(resources,'distribution/policies.json'));
 fs.writeFileSync(path.join(releaseDir,'local-update-test.json'),JSON.stringify({passed:true,actionsPreserved:true,platform,before,after,status,workspaceAfterUpdatePassed:workspaceTest,browserPagesAfterUpdatePassed:browserPagesTest,workspaceBefore,workspaceAfter},null,2));
 console.log('Signed native Unix update, restart and bookmarks preserved. Linux Beta local update passed.');
}finally{if(session)await session.close();if(server)await new Promise(resolve=>server.close(resolve));}})().catch(e=>{console.error(e);process.exitCode=1});
